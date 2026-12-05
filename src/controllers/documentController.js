const Visitor = require("../models/visitor");
const { removeUploadedFile } = require("../services/uploadService");

const { extractTextFromImage } = require("../services/documentOCRService");

const { extractDocumentDetails } = require("../services/aiDocumentService");

const analyzeDocument = async (req, res) => {
  let keepUploadedFile = false;

  try {
    const { visitorId } = req.body;

    if (!req.file) {
      return res.status(400).json({
        success: false,
        message: "Document image is required",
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

    const ocrText = await extractTextFromImage(req.file.path);

    const documentDetails = await extractDocumentDetails(ocrText);

    visitor.fullName = documentDetails.fullName || visitor.fullName;

    visitor.idProofNumber = documentDetails.idNumber || visitor.idProofNumber;

    visitor.idProofType = documentDetails.documentType || visitor.idProofType;

    visitor.idProofImage = req.file.path;

    await visitor.save();
    keepUploadedFile = true;

    res.status(200).json({
      success: true,
      message: "Document analyzed and visitor updated successfully",
      visitor,
    });
  } catch (error) {
    console.error("Failed to analyze document:", error.message);
    res.status(500).json({
      success: false,
      message: "Failed to analyze document",
    });
  } finally {
    if (!keepUploadedFile) {
      await removeUploadedFile(req.file?.path);
    }
  }
};

module.exports = {
  analyzeDocument,
};
