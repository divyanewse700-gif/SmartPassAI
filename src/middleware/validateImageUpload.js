const sharp = require("sharp");
const { removeUploadedFile } = require("../services/uploadService");

const validateImageUpload = async (req, res, next) => {
  if (!req.file) {
    return next();
  }

  if (!req.body?.visitorId) {
    await removeUploadedFile(req.file.path);
    return res.status(400).json({
      success: false,
      message: "Visitor ID is required",
    });
  }

  try {
    const { format } = await sharp(req.file.path).metadata();
    const acceptedMimeTypes =
      format === "jpeg"
        ? ["image/jpeg", "image/jpg"]
        : format === "png"
          ? ["image/png"]
          : [];

    if (!acceptedMimeTypes.includes(req.file.mimetype)) {
      await removeUploadedFile(req.file.path);
      return res.status(400).json({
        success: false,
        message: "Only valid JPG and PNG images are allowed",
      });
    }

    return next();
  } catch (error) {
    await removeUploadedFile(req.file.path);
    return res.status(400).json({
      success: false,
      message: "Uploaded file is not a valid JPG or PNG image",
    });
  }
};

module.exports = validateImageUpload;
