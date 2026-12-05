const crypto = require("node:crypto");
const path = require("node:path");
const sharp = require("sharp");
const Pass = require("../models/pass");
const CheckIn = require("../models/checkIn");
const Visit = require("../models/visit");
const Visitor = require("../models/visitor");
const VisitorVerification = require("../models/visitorVerification");
const OrganizationDocument = require("../models/organizationDocument");
const objectStorage = require("../services/privateObjectStorage");
const {
  compareFaceEmbeddings,
  generateFaceEmbedding,
} = require("../services/faceVerificationService");

const documentTypes = new Set([
  "application/pdf",
  "image/jpeg",
  "image/png",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
]);
const documentExtensions = {
  "application/pdf": [".pdf"],
  "image/jpeg": [".jpg", ".jpeg"],
  "image/png": [".png"],
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document": [".docx"],
};

const cleanFileName = (value) =>
  path.basename(String(value || "").replace(/\\/g, "/"))
    .replace(/[\u0000-\u001f\u007f]/g, "")
    .trim()
    .slice(0, 200);

const validDocumentSignature = (file) => {
  switch (file.mimetype) {
    case "application/pdf":
      return file.buffer.subarray(0, 5).toString() === "%PDF-";
    case "image/jpeg":
      return file.buffer[0] === 0xff && file.buffer[1] === 0xd8 && file.buffer[2] === 0xff;
    case "image/png":
      return file.buffer.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]));
    case "application/vnd.openxmlformats-officedocument.wordprocessingml.document":
      return file.buffer[0] === 0x50 && file.buffer[1] === 0x4b;
    default:
      return false;
  }
};

const verifyPassWithFaceAndDocument = async (req, res) => {
  const uploadedObjectKeys = [];
  const libraryDocuments = [];
  let claimedPassId;
  let checkIn;
  let verification;
  let visitor;
  let previousIdProofImage;
  let visit;
  let previousCheckInTime;

  try {
    const body = req.body || {};
    const passCode = typeof body.passCode === "string"
      ? body.passCode.trim().toUpperCase()
      : "";
    const faceImage = req.files?.face?.[0];
    const idDocument = req.files?.idDocument?.[0];

    if (!passCode || !faceImage || !idDocument) {
      return res.status(400).json({
        success: false,
        message: "Pass code, face image, and visitor ID document are required",
      });
    }

    if (body.consentConfirmed !== "true") {
      return res.status(400).json({
        success: false,
        message: "Visitor consent confirmation is required before face and document verification",
      });
    }

    if (faceImage.size > 5 * 1024 * 1024) {
      return res.status(413).json({ success: false, message: "Face image exceeds the 5 MB limit" });
    }
    if (!documentTypes.has(idDocument.mimetype) || !validDocumentSignature(idDocument)) {
      return res.status(400).json({
        success: false,
        message: "Upload a valid PDF, JPG, PNG, or DOCX visitor ID document",
      });
    }

    const documentName = cleanFileName(idDocument.originalname);
    if (
      !documentName ||
      !documentExtensions[idDocument.mimetype].includes(path.extname(documentName).toLowerCase())
    ) {
      return res.status(400).json({
        success: false,
        message: "The document extension must match its actual file type",
      });
    }

    let faceMetadata;
    try {
      faceMetadata = await sharp(faceImage.buffer).metadata();
    } catch {
      return res.status(400).json({
        success: false,
        message: "Upload a readable JPG or PNG face image",
      });
    }
    if (
      !["jpeg", "png"].includes(faceMetadata.format) ||
      !["image/jpeg", "image/png"].includes(faceImage.mimetype) ||
      !faceMetadata.width ||
      !faceMetadata.height
    ) {
      return res.status(400).json({
        success: false,
        message: "Upload a valid JPG or PNG face image",
      });
    }

    const pass = await Pass.findOne({
      passCode,
      organizationId: req.user.organizationId,
    });
    if (!pass) {
      return res.status(404).json({ success: false, message: "Invalid pass" });
    }
    if (pass.status !== "ACTIVE") {
      return res.status(400).json({ success: false, message: `Pass is ${pass.status.toLowerCase()}` });
    }

    visit = await Visit.findOne({
      _id: pass.visitId,
      organizationId: req.user.organizationId,
      status: "APPROVED",
    });
    if (!visit) {
      return res.status(404).json({
        success: false,
        message: "Approved visit associated with this pass was not found",
      });
    }
    if (String(visit.visitorId) !== String(pass.visitorId)) {
      return res.status(400).json({
        success: false,
        message: "Pass visitor does not match its approved visit",
      });
    }

    const currentTime = new Date();
    if (currentTime < pass.validFrom) {
      return res.status(400).json({ success: false, message: "Pass is not valid yet" });
    }
    if (currentTime > pass.validUntil) {
      pass.status = "EXPIRED";
      await pass.save();
      return res.status(400).json({ success: false, message: "Pass has expired" });
    }

    visitor = await Visitor.findOne({
      _id: pass.visitorId,
      organizationId: req.user.organizationId,
    });
    if (!visitor) {
      return res.status(404).json({ success: false, message: "Visitor record was not found" });
    }
    if (!visitor.faceEmbedding?.length) {
      return res.status(400).json({
        success: false,
        message: "This visitor has no enrolled face. Enroll a consented face before verification.",
      });
    }

    const newEmbedding = await generateFaceEmbedding(faceImage.buffer);
    const faceResult = compareFaceEmbeddings(visitor.faceEmbedding, newEmbedding);
    if (!faceResult.matched) {
      return res.status(403).json({
        success: false,
        message: "Face did not match the enrolled visitor. No document was saved and the pass remains active.",
      });
    }

    const existingCheckIn = await CheckIn.findOne({
      visitId: pass.visitId,
      organizationId: req.user.organizationId,
      status: "CHECKED_IN",
    });
    if (existingCheckIn) {
      return res.status(400).json({ success: false, message: "Visitor is already checked in" });
    }

    const faceExtension = faceMetadata.format === "png" ? ".png" : ".jpg";
    const faceDocumentName = `visitor-face-${new Date().toISOString().slice(0, 10)}${faceExtension}`;
    const faceDocumentKey = `${req.user.organizationId}/visitors/${visitor._id}/face-verifications/${crypto.randomUUID()}`;
    const documentKey = `${req.user.organizationId}/visitors/${visitor._id}/id-documents/${crypto.randomUUID()}`;
    await objectStorage.uploadPrivateObject(faceDocumentKey, faceImage.buffer, faceImage.mimetype);
    uploadedObjectKeys.push(faceDocumentKey);
    await objectStorage.uploadPrivateObject(documentKey, idDocument.buffer, idDocument.mimetype);
    uploadedObjectKeys.push(documentKey);

    const claimedPass = await Pass.findOneAndUpdate(
      { _id: pass._id, organizationId: req.user.organizationId, status: "ACTIVE" },
      { $set: { status: "USED" } },
      { new: true },
    );
    if (!claimedPass) {
      await Promise.all(uploadedObjectKeys.map((key) => objectStorage.deletePrivateObject(key)));
      uploadedObjectKeys.length = 0;
      return res.status(409).json({ success: false, message: "Pass was already verified by another request" });
    }
    claimedPassId = claimedPass._id;

    checkIn = await CheckIn.create({
      organizationId: pass.organizationId,
      visitId: pass.visitId,
      visitorId: pass.visitorId,
      checkedInBy: req.user.userId,
    });

    previousIdProofImage = visitor.idProofImage;
    visitor.idProofImage = documentKey;
    await visitor.save();

    previousCheckInTime = visit.checkInTime;
    visit.checkInTime = checkIn.checkInTime;
    await visit.save();

    const faceDocument = await OrganizationDocument.create({
      organizationId: pass.organizationId,
      uploadedBy: req.user.userId,
      name: faceDocumentName,
      storageKey: faceDocumentKey,
      contentType: faceImage.mimetype,
      size: faceImage.size,
    });
    libraryDocuments.push(faceDocument);

    const savedIdDocument = await OrganizationDocument.create({
      organizationId: pass.organizationId,
      uploadedBy: req.user.userId,
      name: documentName,
      storageKey: documentKey,
      contentType: idDocument.mimetype,
      size: idDocument.size,
    });
    libraryDocuments.push(savedIdDocument);

    verification = await VisitorVerification.create({
      organizationId: pass.organizationId,
      visitorId: pass.visitorId,
      visitId: pass.visitId,
      passId: pass._id,
      checkInId: checkIn._id,
      verifiedBy: req.user.userId,
      faceMatched: true,
      faceDistance: faceResult.distance,
      faceDocumentId: faceDocument._id,
      idDocumentId: savedIdDocument._id,
      consentConfirmedAt: currentTime,
      faceDocumentStorageKey: faceDocumentKey,
      faceDocumentName,
      faceDocumentContentType: faceImage.mimetype,
      faceDocumentSize: faceImage.size,
      libraryMigratedAt: currentTime,
      documentName,
      documentContentType: idDocument.mimetype,
      documentSize: idDocument.size,
      documentStorageKey: documentKey,
    });

    return res.status(200).json({
      success: true,
      message: "Pass verified, face matched, face and ID files saved to the document library, and visitor checked in",
      pass: claimedPass,
      checkIn,
      verification: {
        _id: verification._id,
        faceMatched: verification.faceMatched,
        documentName: verification.documentName,
        documentSize: verification.documentSize,
        faceDocumentId: verification.faceDocumentId,
        idDocumentId: verification.idDocumentId,
        verifiedAt: verification.createdAt,
      },
    });
  } catch (error) {
    const rollback = [];
    if (verification) rollback.push(verification.deleteOne());
    for (const document of libraryDocuments) rollback.push(document.deleteOne());
    if (visit && previousCheckInTime !== undefined) {
      visit.checkInTime = previousCheckInTime;
      rollback.push(visit.save());
    }
    if (visitor && previousIdProofImage !== undefined) {
      visitor.idProofImage = previousIdProofImage;
      rollback.push(visitor.save());
    }
    if (checkIn) rollback.push(checkIn.deleteOne());
    if (claimedPassId) rollback.push(Pass.updateOne({ _id: claimedPassId }, { $set: { status: "ACTIVE" } }));
    const rollbackResults = await Promise.allSettled(rollback);
    for (const result of rollbackResults) {
      if (result.status === "rejected") {
        console.error("Pass verification rollback failed:", result.reason.message);
      }
    }
    const cleanupResults = await Promise.allSettled(
      uploadedObjectKeys.map((key) => objectStorage.deletePrivateObject(key)),
    );
    for (const result of cleanupResults) {
      if (result.status === "rejected") {
        console.error("Failed to remove an unregistered visitor document:", result.reason.message);
      }
    }
    console.error("Failed face and pass verification:", error.message);
    return res.status(500).json({
      success: false,
      message: "Could not complete face, pass, and document verification",
    });
  }
};

const verifyPass = async (req, res) => {
  try {
    const { passCode } = req.body;

    if (!passCode) {
      return res.status(400).json({
        success: false,
        message: "Pass code is required",
      });
    }

    const pass = await Pass.findOne({
      passCode,
      organizationId: req.user.organizationId,
    });

    if (!pass) {
      return res.status(404).json({
        success: false,
        message: "Invalid pass",
      });
    }

    const visit = await Visit.findOne({
      _id: pass.visitId,
      organizationId: req.user.organizationId,
    });

    if (!visit) {
      return res.status(404).json({
        success: false,
        message: "Visit associated with this pass not found",
      });
    }

    if (pass.status === "CANCELLED") {
      return res.status(400).json({
        success: false,
        message: "Pass has been cancelled",
      });
    }

    if (pass.status === "USED") {
      return res.status(400).json({
        success: false,
        message: "Pass has already been used",
      });
    }

    const currentTime = new Date();

    if (currentTime < pass.validFrom) {
      return res.status(400).json({
        success: false,
        message: "Pass is not valid yet",
      });
    }

    if (currentTime > pass.validUntil) {
      pass.status = "EXPIRED";
      await pass.save();

      return res.status(400).json({
        success: false,
        message: "Pass has expired",
      });
    }

    const existingCheckIn = await CheckIn.findOne({
      visitId: pass.visitId,
      organizationId: req.user.organizationId,
    });

    if (existingCheckIn) {
      return res.status(400).json({
        success: false,
        message: "Visitor is already checked in",
      });
    }

    const checkIn = await CheckIn.create({
      organizationId: pass.organizationId,
      visitId: pass.visitId,
      visitorId: pass.visitorId,
      checkedInBy: req.user.userId,
    });

    visit.checkInTime = checkIn.checkInTime;
    await visit.save();

    pass.status = "USED";
    await pass.save();

    res.status(200).json({
      success: true,
      message: "Pass verified and visitor checked in successfully",
      pass,
      checkIn,
    });
  } catch (error) {
    console.error("Failed to verify pass:", error.message);
    return res.status(500).json({
      success: false,
      message: "An error occurred while verifying the pass",
    });
  }
};

module.exports = {
  verifyPass,
  verifyPassWithFaceAndDocument,
};
