const crypto = require("node:crypto");
const fs = require("node:fs/promises");
const path = require("node:path");
const Visitor = require("../models/visitor");
const OrganizationDocument = require("../models/organizationDocument");
const { removeUploadedFile } = require("../services/uploadService");
const objectStorage = require("../services/privateObjectStorage");
const {
  generateFaceEmbedding,
} = require("../services/faceVerificationService");

const getVisitors = async (req, res) => {
  const search = typeof req.query.search === "string" ? req.query.search.trim() : "";

  if (search.length > 100) {
    return res.status(400).json({
      success: false,
      message: "Search text must be 100 characters or fewer",
    });
  }

  try {
    const filter = {
      organizationId: req.user.organizationId,
    };

    if (search) {
      const escapedSearch = search.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      filter.fullName = { $regex: escapedSearch, $options: "i" };
    }

    const visitors = await Visitor.find(filter)
      .select("_id fullName phone email idProofType createdAt")
      .sort({ fullName: 1, _id: 1 })
      .limit(50)
      .lean();

    return res.status(200).json({ success: true, visitors });
  } catch (error) {
    console.error("Failed to get visitors:", error.message);
    return res.status(500).json({
      success: false,
      message: "Failed to get visitors",
    });
  }
};

const createVisitor = async (req, res) => {
  try {
    const {
      fullName,
      phone,
      email,
      photo,
      idProofType,
      idProofNumber,
      idProofImage,
    } = req.body;

    const visitor = await Visitor.create({
      organizationId: req.user.organizationId,
      fullName,
      phone,
      email,
      photo,
      idProofType,
      idProofNumber,
      idProofImage,
    });

    res.status(201).json({
      success: true,
      message: "Visitor registered successfully",
      visitor,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: "Failed to register visitor",
      error: error.message,
    });
  }
};

const registerVisitorFace = async (req, res) => {
  let keepUploadedFile = false;
  let storageKey;
  let libraryDocument;

  try {
    const { visitorId } = req.body;

    if (!req.file) {
      return res.status(400).json({
        success: false,
        message: "Face image is required",
      });
    }

    if (!visitorId) {
      return res.status(400).json({
        success: false,
        message: "Visitor ID is required",
      });
    }

    const visitor = await Visitor.findOne({
      _id: visitorId,
      organizationId: req.user.organizationId,
    });

    if (!visitor) {
      return res.status(404).json({
        success: false,
        message: "Visitor not found",
      });
    }

    if (req.body?.consentConfirmed !== "true") {
      return res.status(400).json({
        success: false,
        message: "Visitor consent confirmation is required before face enrollment",
      });
    }

    const embedding = await generateFaceEmbedding(req.file.path);
    const image = await fs.readFile(req.file.path);
    const extension = req.file.mimetype === "image/png" ? ".png" : ".jpg";
    storageKey = `${req.user.organizationId}/visitors/${visitor._id}/face-enrollment/${crypto.randomUUID()}`;
    await objectStorage.uploadPrivateObject(storageKey, image, req.file.mimetype);
    libraryDocument = await OrganizationDocument.create({
      organizationId: req.user.organizationId,
      uploadedBy: req.user.userId,
      name: `visitor-face-${new Date().toISOString().slice(0, 10)}${extension}`,
      storageKey,
      contentType: req.file.mimetype,
      size: image.length,
    });

    visitor.faceEmbedding = embedding;
    visitor.photo = req.file.path;
    visitor.faceDocumentId = libraryDocument._id;

    await visitor.save();
    keepUploadedFile = true;

    res.status(200).json({
      success: true,
      message: "Visitor face registered and saved to the organization document library",
      visitorId: visitor._id,
      document: {
        _id: libraryDocument._id,
        name: libraryDocument.name,
        contentType: libraryDocument.contentType,
        size: libraryDocument.size,
        createdAt: libraryDocument.createdAt,
      },
    });
  } catch (error) {
    if (libraryDocument) {
      try {
        await libraryDocument.deleteOne();
      } catch (cleanupError) {
        console.error("Failed to remove an unregistered face document:", cleanupError.message);
      }
    }
    if (storageKey) {
      try {
        await objectStorage.deletePrivateObject(storageKey);
      } catch (cleanupError) {
        console.error("Failed to remove an unregistered face image:", cleanupError.message);
      }
    }
    console.error("Failed to register visitor face:", error.message);
    res.status(500).json({
      success: false,
      message: "Failed to register visitor face",
    });
  } finally {
    if (!keepUploadedFile) {
      await removeUploadedFile(req.file?.path);
    }
  }
};

module.exports = {
  getVisitors,
  createVisitor,
  registerVisitorFace,
};
