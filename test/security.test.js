const assert = require("node:assert/strict");
const fs = require("node:fs/promises");
const os = require("node:os");
const path = require("node:path");
const test = require("node:test");
const sharp = require("sharp");

const User = require("../src/models/user");
const Visitor = require("../src/models/visitor");
const Visit = require("../src/models/visit");
const Queue = require("../src/models/queue");
const CheckIn = require("../src/models/checkIn");
const Pass = require("../src/models/pass");
const OrganizationDocument = require("../src/models/organizationDocument");
const objectStorage = require("../src/services/privateObjectStorage");
const QRCode = require("qrcode");
const { createVisitor, getVisitors, registerVisitorFace } = require("../src/controllers/visitorController");
const { createVisit, getVisits } = require("../src/controllers/visitController");
const {
  listDocuments,
  uploadDocument,
  getDocumentDownloadUrl,
} = require("../src/controllers/organizationDocumentController");
const { updateVisitStatus } = require("../src/controllers/visitStatusController");
const { createQueueEntry } = require("../src/controllers/queueController");
const { checkInVisitor } = require("../src/controllers/checkInController");
const { checkOutVisitor } = require("../src/controllers/checkOutController");
const { createPass } = require("../src/controllers/passController");
const { verifyPass } = require("../src/controllers/passVerificationController");
const { createUser, getUsers } = require("../src/controllers/userController");
const validateImageUpload = require("../src/middleware/validateImageUpload");

const makeResponse = () => ({
  statusCode: 200,
  status(statusCode) {
    this.statusCode = statusCode;
    return this;
  },
  set(name, value) {
    this.headers ||= {};
    this.headers[name] = value;
    return this;
  },
  json(body) {
    this.body = body;
    return this;
  },
});

test("visitor creation uses the authenticated organization", async (t) => {
  let created;
  t.mock.method(Visitor, "create", async (data) => {
    created = data;
    return data;
  });

  const res = makeResponse();
  await createVisitor(
    {
      user: { organizationId: "organization-a" },
      body: { organizationId: "organization-b", fullName: "Visitor" },
    },
    res,
  );

  assert.equal(res.statusCode, 201);
  assert.equal(created.organizationId, "organization-a");
});

test("visitor search is limited to the caller's organization and excludes identity documents", async (t) => {
  let filter;
  let projection;
  let limit;
  const query = {
    select(fields) {
      projection = fields;
      return this;
    },
    sort() {
      return this;
    },
    limit(count) {
      limit = count;
      return this;
    },
    lean: async () => [{ _id: "visitor-a", fullName: "Ada Visitor" }],
  };
  t.mock.method(Visitor, "find", (searchFilter) => {
    filter = searchFilter;
    return query;
  });

  const res = makeResponse();
  await getVisitors(
    {
      user: { organizationId: "organization-a" },
      query: { search: "Ada" },
    },
    res,
  );

  assert.equal(res.statusCode, 200);
  assert.equal(filter.organizationId, "organization-a");
  assert.equal(filter.fullName.$regex, "Ada");
  assert.equal(filter.fullName.$options, "i");
  assert.equal(projection.includes("idProofNumber"), false);
  assert.equal(projection.includes("faceEmbedding"), false);
  assert.equal(limit, 50);
});

test("host directory searches return only hosts from the caller's organization", async (t) => {
  let filter;
  let projection;
  const query = {
    select(fields) {
      projection = fields;
      return this;
    },
    sort() {
      return this;
    },
    limit() {
      return this;
    },
    lean: async () => [{ _id: "host-a", name: "Ada Host", role: "HOST" }],
  };
  t.mock.method(User, "find", (searchFilter) => {
    filter = searchFilter;
    return query;
  });

  const res = makeResponse();
  await getUsers(
    {
      user: { organizationId: "organization-a", role: "STAFF" },
      query: { search: "Ada" },
    },
    res,
  );

  assert.equal(res.statusCode, 200);
  assert.equal(filter.organizationId, "organization-a");
  assert.equal(filter.role, "HOST");
  assert.equal(filter.$or[0].name.$regex, "Ada");
  assert.equal(projection.includes("password"), false);
});

test("visit host search includes only host, staff, and administrator accounts", async (t) => {
  let filter;
  const query = {
    select() {
      return this;
    },
    sort() {
      return this;
    },
    limit() {
      return this;
    },
    lean: async () => [],
  };
  t.mock.method(User, "find", (searchFilter) => {
    filter = searchFilter;
    return query;
  });

  const res = makeResponse();
  await getUsers(
    {
      user: { organizationId: "organization-a", role: "ADMIN" },
      query: { role: "VISIT_HOST", search: "divya@example.com" },
    },
    res,
  );

  assert.equal(res.statusCode, 200);
  assert.equal(filter.organizationId, "organization-a");
  assert.deepEqual(filter.role, { $in: ["ADMIN", "STAFF", "HOST"] });
  assert.equal(filter.$or[1].email.$regex, "divya@example\\.com");
});

test("non-administrators cannot search the organization directory for privileged roles", async (t) => {
  const findUsers = t.mock.method(User, "find", async () => {
    throw new Error("Directory query should not run");
  });

  test("non-administrators may search eligible visit hosts but not all staff", async (t) => {
    let filter;
    const query = {
      select() {
        return this;
      },
      sort() {
        return this;
      },
      limit() {
        return this;
      },
      lean: async () => [],
    };
    t.mock.method(User, "find", (searchFilter) => {
      filter = searchFilter;
      return query;
    });

    const res = makeResponse();
    await getUsers(
      {
        user: { organizationId: "organization-a", role: "STAFF" },
        query: { role: "VISIT_HOST" },
      },
      res,
    );

    assert.equal(res.statusCode, 200);
    assert.deepEqual(filter.role, { $in: ["ADMIN", "STAFF", "HOST"] });
  });

  const res = makeResponse();
  await getUsers(
    {
      user: { organizationId: "organization-a", role: "STAFF" },
      query: { role: "ADMIN" },
    },
    res,
  );

  assert.equal(res.statusCode, 403);
  assert.equal(findUsers.mock.callCount(), 0);
});

test("security visit lists contain only approved visits in their organization", async (t) => {
  let filter;
  let limit;
  const query = {
    populate() {
      return this;
    },
    sort() {
      return this;
    },
    limit(count) {
      limit = count;
      return this;
    },
    then(resolve) {
      return Promise.resolve([]).then(resolve);
    },
  };
  t.mock.method(Visit, "find", (searchFilter) => {
    filter = searchFilter;
    return query;
  });

  const res = makeResponse();
  await getVisits(
    {
      user: { organizationId: "organization-a", role: "SECURITY" },
    },
    res,
  );

  assert.equal(res.statusCode, 200);
  assert.deepEqual(filter, {
    organizationId: "organization-a",
    status: "APPROVED",
  });
  assert.equal(limit, 100);
});

test("visit creation verifies the selected visitor and host belong to the caller's organization", async (t) => {
  const checks = [];
  let created;
  t.mock.method(Visitor, "exists", async (filter) => {
    checks.push(filter);
    return true;
  });
  t.mock.method(User, "exists", async (filter) => {
    checks.push(filter);
    return true;
  });
  t.mock.method(Visit, "create", async (data) => {
    created = data;
    return data;
  });

  const res = makeResponse();
  await createVisit(
    {
      user: { organizationId: "organization-a", role: "STAFF" },
      body: {
        organizationId: "organization-b",
        visitorId: "visitor-a",
        hostId: "host-a",
        purpose: "Meeting",
        visitDate: "2026-09-20T09:00:00.000Z",
      },
    },
    res,
  );

  assert.equal(res.statusCode, 201);
  assert.deepEqual(checks, [
    {
      _id: "host-a",
      organizationId: "organization-a",
      role: { $in: ["ADMIN", "STAFF", "HOST"] },
    },
    { _id: "visitor-a", organizationId: "organization-a" },
  ]);
  assert.equal(created.organizationId, "organization-a");
});

test("visit creation rejects a visitor from another organization", async (t) => {
  t.mock.method(Visitor, "exists", async () => false);
  t.mock.method(User, "exists", async () => true);
  const createVisitRecord = t.mock.method(Visit, "create", async () => {
    throw new Error("A cross-organization visit must not be created");
  });

  const res = makeResponse();
  await createVisit(
    {
      user: { organizationId: "organization-a" },
      body: {
        visitorId: "visitor-b",
        hostId: "host-a",
        purpose: "Meeting",
        visitDate: "2026-09-20T09:00:00.000Z",
      },
    },
    res,
  );

  assert.equal(res.statusCode, 404);
  assert.equal(createVisitRecord.mock.callCount(), 0);
});

test("host visit creation uses the signed-in host and creates the visitor from entered details", async (t) => {
  let hostFilter;
  let visitorData;
  let visitData;
  t.mock.method(User, "exists", async (filter) => {
    hostFilter = filter;
    return true;
  });
  t.mock.method(Visitor, "create", async (data) => {
    visitorData = data;
    return { ...data, _id: "visitor-created" };
  });
  t.mock.method(Visit, "create", async (data) => {
    visitData = data;
    return data;
  });

  const res = makeResponse();
  await createVisit(
    {
      user: {
        organizationId: "organization-a",
        userId: "signed-in-host",
        role: "HOST",
      },
      body: {
        hostId: "attacker-selected-host",
        visitor: { fullName: "Ada Guest", phone: "5550100", email: "ADA@EXAMPLE.COM" },
        purpose: "Meeting",
        visitDate: "2026-09-20T09:00:00.000Z",
      },
    },
    res,
  );

  assert.equal(res.statusCode, 201);
  assert.deepEqual(hostFilter, {
    _id: "signed-in-host",
    organizationId: "organization-a",
    role: { $in: ["ADMIN", "STAFF", "HOST"] },
  });
  assert.deepEqual(visitorData, {
    organizationId: "organization-a",
    fullName: "Ada Guest",
    phone: "5550100",
    email: "ada@example.com",
  });
  assert.equal(visitData.hostId, "signed-in-host");
  assert.equal(visitData.visitorId, "visitor-created");
});

test("visit creation rejects incomplete guest details before creating records", async (t) => {
  t.mock.method(User, "exists", async () => true);
  const createVisitor = t.mock.method(Visitor, "create", async () => {
    throw new Error("Visitor should not be created");
  });
  const createVisitRecord = t.mock.method(Visit, "create", async () => {
    throw new Error("Visit should not be created");
  });

  const res = makeResponse();
  await createVisit(
    {
      user: { organizationId: "organization-a", userId: "host-a", role: "HOST" },
      body: {
        visitor: { fullName: "Ada Guest" },
        purpose: "Meeting",
        visitDate: "2026-09-20T09:00:00.000Z",
      },
    },
    res,
  );

  assert.equal(res.statusCode, 400);
  assert.equal(createVisitor.mock.callCount(), 0);
  assert.equal(createVisitRecord.mock.callCount(), 0);
});

test("organization document listings are scoped to the caller's organization", async (t) => {
  let filter;
  const query = {
    select(fields) {
      assert.equal(fields.includes("storageKey"), false);
      return this;
    },
    sort() {
      return this;
    },
    limit(count) {
      assert.equal(count, 100);
      return this;
    },
    lean: async () => [{ _id: "document-a", name: "policy.pdf" }],
  };
  t.mock.method(OrganizationDocument, "find", (searchFilter) => {
    filter = searchFilter;
    return query;
  });

  const res = makeResponse();
  await listDocuments(
    { user: { organizationId: "organization-a" } },
    res,
  );

  assert.equal(res.statusCode, 200);
  assert.deepEqual(filter, { organizationId: "organization-a" });
  assert.equal(res.body.documents[0].name, "policy.pdf");
});

test("organization document uploads store private objects under the authenticated organization", async (t) => {
  let uploaded;
  t.mock.method(objectStorage, "uploadPrivateObject", async (...args) => {
    uploaded = args;
  });
  t.mock.method(OrganizationDocument.prototype, "save", async function save() {
    this.createdAt = new Date("2026-09-20T09:00:00.000Z");
    return this;
  });

  const fileBuffer = Buffer.from("%PDF-1.7\ncontent");
  const res = makeResponse();
  await uploadDocument(
    {
      user: {
        organizationId: "aaaaaaaaaaaaaaaaaaaaaaaa",
        userId: "bbbbbbbbbbbbbbbbbbbbbbbb",
      },
      file: {
        originalname: "policy.pdf",
        mimetype: "application/pdf",
        size: fileBuffer.length,
        buffer: fileBuffer,
      },
    },
    res,
  );

  assert.equal(res.statusCode, 201);
  assert.match(uploaded[0], /^aaaaaaaaaaaaaaaaaaaaaaaa\/documents\//);
  assert.equal(uploaded[1], fileBuffer);
  assert.equal(uploaded[2], "application/pdf");
  assert.equal(res.body.document.name, "policy.pdf");
});

test("organization document uploads clearly report missing S3 configuration", async (t) => {
  t.mock.method(objectStorage, "uploadPrivateObject", async () => {
    throw new objectStorage.StorageConfigurationError("S3_BUCKET is not configured");
  });
  const res = makeResponse();
  await uploadDocument(
    {
      user: {
        organizationId: "aaaaaaaaaaaaaaaaaaaaaaaa",
        userId: "bbbbbbbbbbbbbbbbbbbbbbbb",
      },
      file: {
        originalname: "policy.pdf",
        mimetype: "application/pdf",
        size: 9,
        buffer: Buffer.from("%PDF-1.7"),
      },
    },
    res,
  );

  assert.equal(res.statusCode, 503);
  assert.match(res.body.message, /S3_BUCKET is not configured/);
});

test("organization document downloads are scoped to the caller's organization", async (t) => {
  let filter;
  const createUrl = t.mock.method(
    objectStorage,
    "createPrivateDownloadUrl",
    async () => "https://private.example/download",
  );
  t.mock.method(OrganizationDocument, "findOne", (query) => {
    filter = query;
    return {
      select: async () => ({
        name: "policy.pdf",
        storageKey: "organization-a/documents/file",
      }),
    };
  });

  const res = makeResponse();
  await getDocumentDownloadUrl(
    {
      user: { organizationId: "organization-a" },
      params: { documentId: "document-a" },
    },
    res,
  );

  assert.equal(res.statusCode, 200);
  assert.deepEqual(filter, {
    _id: "document-a",
    organizationId: "organization-a",
  });
  assert.deepEqual(res.body, { success: true, url: "https://private.example/download" });
  assert.equal(createUrl.mock.calls[0].arguments[0], "organization-a/documents/file");
});

test("visit status updates cannot access another organization's visit", async (t) => {
  let filter;
  t.mock.method(Visit, "findOne", async (query) => {
    filter = query;
    return null;
  });

  const res = makeResponse();
  await updateVisitStatus(
    {
      user: { organizationId: "organization-a", role: "ADMIN" },
      params: { visitId: "visit-b" },
      body: { status: "APPROVED" },
    },
    res,
  );

  assert.equal(res.statusCode, 404);
  assert.deepEqual(filter, {
    _id: "visit-b",
    organizationId: "organization-a",
  });
});

test("check-in uses the authenticated organization and visitor from the visit", async (t) => {
  let created;
  t.mock.method(Visit, "findOne", async () => ({
    _id: "visit-a",
    visitorId: "visitor-a",
    status: "APPROVED",
    save: async () => {},
  }));
  t.mock.method(CheckIn, "findOne", async () => null);
  t.mock.method(CheckIn, "create", async (data) => {
    created = data;
    return { ...data, checkInTime: new Date() };
  });

  const res = makeResponse();
  await checkInVisitor(
    {
      user: {
        organizationId: "organization-a",
        userId: "security-a",
      },
      body: {
        organizationId: "organization-b",
        visitId: "visit-a",
        visitorId: "visitor-b",
      },
    },
    res,
  );

  assert.equal(res.statusCode, 201);
  assert.equal(created.organizationId, "organization-a");
  assert.equal(created.visitorId, "visitor-a");
});

test("queue creation only uses an approved visit in the authenticated organization", async (t) => {
  let created;
  t.mock.method(Visit, "findOne", async () => ({
    _id: "visit-a",
    visitorId: "visitor-a",
    status: "APPROVED",
  }));
  t.mock.method(Queue, "findOne", (filter) => {
    if (filter.visitId) {
      return Promise.resolve(null);
    }
    return { sort: async () => null };
  });
  t.mock.method(Queue, "create", async (data) => {
    created = data;
    return data;
  });

  const res = makeResponse();
  await createQueueEntry(
    {
      user: { organizationId: "organization-a" },
      body: {
        organizationId: "organization-b",
        visitId: "visit-a",
        visitorId: "visitor-a",
        serviceType: "Reception",
      },
    },
    res,
  );

  assert.equal(res.statusCode, 201);
  assert.equal(created.organizationId, "organization-a");
});

test("checkout cannot access another organization's check-in", async (t) => {
  let filter;
  t.mock.method(CheckIn, "findOne", async (query) => {
    filter = query;
    return null;
  });

  const res = makeResponse();
  await checkOutVisitor(
    {
      user: { organizationId: "organization-a" },
      params: { checkInId: "checkin-b" },
    },
    res,
  );

  assert.equal(res.statusCode, 404);
  assert.deepEqual(filter, {
    _id: "checkin-b",
    organizationId: "organization-a",
  });
});

test("pass creation derives organization and visitor from the approved visit", async (t) => {
  let created;
  t.mock.method(Visit, "findOne", async () => ({
    _id: "visit-a",
    visitorId: "visitor-a",
    status: "APPROVED",
  }));
  t.mock.method(Pass, "findOne", async () => null);
  t.mock.method(Pass, "create", async (data) => {
    created = data;
    return data;
  });
  t.mock.method(QRCode, "toDataURL", async () => "data:image/png;base64,test");

  const res = makeResponse();
  await createPass(
    {
      user: { organizationId: "organization-a" },
      body: {
        organizationId: "organization-b",
        visitId: "visit-a",
        visitorId: "visitor-b",
        validFrom: "2026-11-04T10:00:00.000Z",
        validUntil: "2026-11-04T11:00:00.000Z",
      },
    },
    res,
  );

  assert.equal(res.statusCode, 201);
  assert.equal(created.organizationId, "organization-a");
  assert.equal(created.visitorId, "visitor-a");
});

test("pass verification only searches within the authenticated organization", async (t) => {
  let filter;
  t.mock.method(Pass, "findOne", async (query) => {
    filter = query;
    return null;
  });

  const res = makeResponse();
  await verifyPass(
    {
      user: { organizationId: "organization-a" },
      body: { passCode: "SP-EXAMPLE" },
    },
    res,
  );

  assert.equal(res.statusCode, 404);
  assert.deepEqual(filter, {
    passCode: "SP-EXAMPLE",
    organizationId: "organization-a",
  });
});

test("image validation rejects content that does not match the claimed MIME type", async (t) => {
  const directory = await fs.mkdtemp(path.join(os.tmpdir(), "smartpass-test-"));
  t.after(() => fs.rm(directory, { recursive: true, force: true }));

  const filePath = path.join(directory, "image");
  await sharp({
    create: {
      width: 1,
      height: 1,
      channels: 3,
      background: { r: 0, g: 0, b: 0 },
    },
  })
    .png()
    .toFile(filePath);

  const req = {
    body: { visitorId: "visitor-a" },
    file: { path: filePath, mimetype: "image/jpeg" },
  };
  const res = makeResponse();
  let calledNext = false;
  await validateImageUpload(req, res, () => {
    calledNext = true;
  });

  assert.equal(res.statusCode, 400);
  assert.equal(calledNext, false);
  await assert.rejects(fs.access(filePath));
});

test("image validation accepts a real PNG with its matching MIME type", async (t) => {
  const directory = await fs.mkdtemp(path.join(os.tmpdir(), "smartpass-test-"));
  t.after(() => fs.rm(directory, { recursive: true, force: true }));

  const filePath = path.join(directory, "image");
  await sharp({
    create: {
      width: 1,
      height: 1,
      channels: 3,
      background: { r: 0, g: 0, b: 0 },
    },
  })
    .png()
    .toFile(filePath);

  const req = {
    body: { visitorId: "visitor-a" },
    file: { path: filePath, mimetype: "image/png" },
  };
  const res = makeResponse();
  let calledNext = false;
  await validateImageUpload(req, res, () => {
    calledNext = true;
  });

  assert.equal(calledNext, true);
  assert.equal(res.statusCode, 200);
  await fs.access(filePath);
});

test("face enrollment only looks up visitors inside the authenticated organization", async (t) => {
  let filter;
  t.mock.method(Visitor, "findOne", async (query) => {
    filter = query;
    return null;
  });

  const res = makeResponse();
  await registerVisitorFace(
    {
      user: { organizationId: "organization-a" },
      body: { visitorId: "visitor-b" },
      file: { path: path.join(os.tmpdir(), "not-created") },
    },
    res,
  );

  assert.equal(res.statusCode, 404);
  assert.deepEqual(filter, {
    _id: "visitor-b",
    organizationId: "organization-a",
  });
});

test("team accounts cannot be promoted to organization administrator", async () => {
  const res = makeResponse();
  await createUser(
    {
      user: { organizationId: "organization-a" },
      body: {
        name: "Team member",
        email: "member@example.com",
        phone: "555-0100",
        password: "long-enough-password",
        role: "ADMIN",
      },
    },
    res,
  );

  assert.equal(res.statusCode, 400);
});
