const path = require("node:path");
const crypto = require("node:crypto");
const fs = require("node:fs/promises");
const sharp = require("sharp");
const OrganizationDocument = require("../models/organizationDocument");
const Visitor = require("../models/visitor");
const VisitorVerification = require("../models/visitorVerification");
const objectStorage = require("../services/privateObjectStorage");
const uploadDirectory = require("../config/uploads");

const MAX_FILE_SIZE = 10 * 1024 * 1024;
const allowedTypes = new Set([
  "application/pdf",
  "image/jpeg",
  "image/png",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
]);
const allowedExtensions = {
  "application/pdf": [".pdf"],
  "image/jpeg": [".jpg", ".jpeg"],
  "image/png": [".png"],
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document": [".docx"],
};

const cleanFileName = (value) =>
  path
    .basename(String(value || "").replace(/\\/g, "/"))
    .replace(/[\u0000-\u001f\u007f]/g, "")
    .trim()
    .slice(0, 200);

const hasValidFileSignature = (file) => {
  const bytes = file.buffer;
  switch (file.mimetype) {
    case "application/pdf":
      return bytes.subarray(0, 5).toString() === "%PDF-";
    case "image/jpeg":
      return bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
    case "image/png":
      return bytes.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]));
    case "application/vnd.openxmlformats-officedocument.wordprocessingml.document":
      return bytes[0] === 0x50 && bytes[1] === 0x4b;
    default:
      return false;
  }
};

const syncExistingVisitorDocuments = async (organizationId, uploadedBy) => {
  const visitors = await Visitor.find({
    organizationId,
    faceEmbedding: { $exists: true, $ne: [] },
    photo: { $type: "string", $ne: "" },
    $or: [{ faceDocumentId: null }, { faceDocumentId: { $exists: false } }],
  })
    .select("_id photo")
    .limit(100)
    .lean();
  const faceDirectory = path.resolve(uploadDirectory, "faces");

  for (const visitor of visitors) {
    const sourcePath = path.resolve(visitor.photo);
    if (!sourcePath.startsWith(`${faceDirectory}${path.sep}`)) continue;

    const keySuffix = crypto.createHash("sha256").update(sourcePath).digest("hex");
    const storageKey = `${organizationId}/visitors/${visitor._id}/face-enrollment/legacy-${keySuffix}`;
    if (await OrganizationDocument.exists({ storageKey })) continue;

    let uploaded = false;
    try {
      const buffer = await fs.readFile(sourcePath);
      const metadata = await sharp(buffer).metadata();
      const extension = metadata.format === "png" ? ".png" : metadata.format === "jpeg" ? ".jpg" : "";
      const contentType = metadata.format === "png" ? "image/png" : metadata.format === "jpeg" ? "image/jpeg" : "";
      if (!extension || !contentType) continue;
      await objectStorage.uploadPrivateObject(storageKey, buffer, contentType);
      uploaded = true;
      const document = await OrganizationDocument.create({
        organizationId,
        uploadedBy,
        name: `visitor-face-${new Date().toISOString().slice(0, 10)}${extension}`,
        storageKey,
        contentType,
        size: buffer.length,
      });
      await Visitor.updateOne({ _id: visitor._id, organizationId }, { $set: { faceDocumentId: document._id } });
    } catch (error) {
      if (uploaded) {
        await objectStorage.deletePrivateObject(storageKey).catch(() => {});
      }
      console.error("Could not add an existing face image to the document library:", error.message);
    }
  }

  const verifications = await VisitorVerification.find({
    organizationId,
    libraryMigratedAt: null,
  })
    .select("_id visitorId verifiedBy documentName documentContentType documentSize documentStorageKey createdAt")
    .sort({ createdAt: 1 })
    .limit(100);

  for (const verification of verifications) {
    try {
      let idDocument = await OrganizationDocument.findOne({ storageKey: verification.documentStorageKey });
      if (!idDocument) {
        idDocument = await OrganizationDocument.create({
          organizationId,
          uploadedBy: verification.verifiedBy || uploadedBy,
          name: verification.documentName,
          storageKey: verification.documentStorageKey,
          contentType: verification.documentContentType,
          size: verification.documentSize,
          createdAt: verification.createdAt,
        });
      }
      const visitor = await Visitor.findOne({ _id: verification.visitorId, organizationId })
        .select("faceDocumentId")
        .lean();
      await VisitorVerification.updateOne(
        { _id: verification._id, organizationId },
        {
          $set: {
            idDocumentId: idDocument._id,
            ...(visitor?.faceDocumentId ? { faceDocumentId: visitor.faceDocumentId } : {}),
            libraryMigratedAt: new Date(),
          },
        },
      );
    } catch (error) {
      console.error("Could not add an existing ID proof to the document library:", error.message);
    }
  }
};

const respondWithError = (res, error, message) => {
  if (error instanceof objectStorage.StorageConfigurationError) {
    return res.status(503).json({
      success: false,
      message: `Document storage is not configured: ${error.message}`,
    });
  }

  console.error(`${message}:`, error.message);
  return res.status(500).json({ success: false, message });
};

const listDocuments = async (req, res) => {
  try {
    await syncExistingVisitorDocuments(req.user.organizationId, req.user.userId);
    const documents = await OrganizationDocument.find({
      organizationId: req.user.organizationId,
    })
      .select("name contentType size createdAt")
      .sort({ createdAt: -1 })
      .limit(100)
      .lean();

    return res.status(200).json({ success: true, documents });
  } catch (error) {
    return respondWithError(res, error, "Failed to list organization documents");
  }
};

const uploadDocument = async (req, res) => {
  if (!req.file || !allowedTypes.has(req.file.mimetype) || !hasValidFileSignature(req.file)) {
    return res.status(400).json({
      success: false,
      message: "Upload a valid PDF, JPG, PNG, or DOCX file",
    });
  }

  const name = cleanFileName(req.file.originalname);
  if (!name) {
    return res.status(400).json({
      success: false,
      message: "The uploaded file must have a valid file name",
    });
  }
  if (!allowedExtensions[req.file.mimetype].includes(path.extname(name).toLowerCase())) {
    return res.status(400).json({
      success: false,
      message: "The file extension must match its actual file type",
    });
  }

  const document = new OrganizationDocument({
    organizationId: req.user.organizationId,
    uploadedBy: req.user.userId,
    name,
    storageKey: `${req.user.organizationId}/documents/${crypto.randomUUID()}`,
    contentType: req.file.mimetype,
    size: req.file.size,
  });

  let objectUploaded = false;
  try {
    await objectStorage.uploadPrivateObject(
      document.storageKey,
      req.file.buffer,
      req.file.mimetype,
    );
    objectUploaded = true;
    await document.save();
    return res.status(201).json({
      success: true,
      message: "Document uploaded successfully",
      document: {
        _id: document._id,
        name: document.name,
        contentType: document.contentType,
        size: document.size,
        createdAt: document.createdAt,
      },
    });
  } catch (error) {
    if (objectUploaded) {
      try {
        await objectStorage.deletePrivateObject(document.storageKey);
      } catch (cleanupError) {
        console.error("Failed to remove an unregistered S3 document:", cleanupError.message);
      }
    }
    return respondWithError(res, error, "Failed to upload document");
  }
};

const getDocumentDownloadUrl = async (req, res) => {
  try {
    const document = await OrganizationDocument.findOne({
      _id: req.params.documentId,
      organizationId: req.user.organizationId,
    }).select("name storageKey");

    if (!document) {
      return res.status(404).json({
        success: false,
        message: "Document not found",
      });
    }

    if (objectStorage.usesLocalStorage()) {
      return res
        .set("Cache-Control", "no-store")
        .status(200)
        .json({
          success: true,
          local: true,
          name: document.name,
          url: `/documents/${encodeURIComponent(req.params.documentId)}/content`,
        });
    }

    const url = await objectStorage.createPrivateDownloadUrl(
      document.storageKey,
      document.name,
    );
    return res
      .set("Cache-Control", "no-store")
      .status(200)
      .json({ success: true, url });
  } catch (error) {
    return respondWithError(res, error, "Failed to prepare document download");
  }
};

const getDocumentPreviewUrl = async (req, res) => {
  try {
    const document = await OrganizationDocument.findOne({
      _id: req.params.documentId,
      organizationId: req.user.organizationId,
    }).select("name storageKey contentType");

    if (!document) {
      return res.status(404).json({ success: false, message: "Document not found" });
    }

    if (objectStorage.usesLocalStorage()) {
      return res
        .set("Cache-Control", "no-store")
        .status(200)
        .json({
          success: true,
          local: true,
          name: document.name,
          contentType: document.contentType,
          url: `/documents/${encodeURIComponent(req.params.documentId)}/content?preview=true`,
        });
    }

    const url = await objectStorage.createPrivatePreviewUrl(
      document.storageKey,
      document.name,
      document.contentType,
    );
    return res
      .set("Cache-Control", "no-store")
      .status(200)
      .json({ success: true, url, contentType: document.contentType });
  } catch (error) {
    return respondWithError(res, error, "Failed to prepare document preview");
  }
};

const downloadDocumentContent = async (req, res) => {
  try {
    if (!objectStorage.usesLocalStorage()) {
      return res.status(404).json({
        success: false,
        message: "Local document content is unavailable",
      });
    }

    const document = await OrganizationDocument.findOne({
      _id: req.params.documentId,
      organizationId: req.user.organizationId,
    }).select("name storageKey contentType");

    if (!document) {
      return res.status(404).json({
        success: false,
        message: "Document not found",
      });
    }

    const content = await objectStorage.readPrivateObject(document.storageKey);
    const response = res
      .set("Cache-Control", "no-store")
      .type(document.contentType);
    if (req.query.preview === "true") {
      const safeName = document.name.replace(/[\r\n"\\]/g, "_");
      response.set("Content-Disposition", `inline; filename="${safeName}"`);
    } else {
      response.attachment(document.name);
    }
    return response.send(content);
  } catch (error) {
    return respondWithError(res, error, "Failed to download organization document");
  }
};

const deleteDocument = async (req, res) => {
  try {
    const document = await OrganizationDocument.findOne({
      _id: req.params.documentId,
      organizationId: req.user.organizationId,
    });

    if (!document) {
      return res.status(404).json({
        success: false,
        message: "Document not found",
      });
    }

    await objectStorage.deletePrivateObject(document.storageKey);
    await document.deleteOne();
    return res.status(200).json({
      success: true,
      message: "Document deleted successfully",
    });
  } catch (error) {
    return respondWithError(res, error, "Failed to delete document");
  }
};

module.exports = {
  MAX_FILE_SIZE,
  allowedTypes,
  listDocuments,
  uploadDocument,
  getDocumentDownloadUrl,
  getDocumentPreviewUrl,
  downloadDocumentContent,
  deleteDocument,
};
