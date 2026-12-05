const express = require("express");
const multer = require("multer");

const router = express.Router();

const {
  verifyPass,
  verifyPassWithFaceAndDocument,
} = require("../controllers/passVerificationController");

const authMiddleware = require("../middleware/authMiddleware");
const roleMiddleware = require("../middleware/roleMiddleware");
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024, files: 2 },
  fileFilter: (req, file, callback) => {
    const faceTypes = new Set(["image/jpeg", "image/png"]);
    const documentTypes = new Set([
      "application/pdf",
      "image/jpeg",
      "image/png",
      "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    ]);
    const allowed = file.fieldname === "face"
      ? faceTypes.has(file.mimetype)
      : file.fieldname === "idDocument" && documentTypes.has(file.mimetype);
    if (allowed) return callback(null, true);
    return callback(new Error("Upload a JPG/PNG face image and a PDF, JPG, PNG, or DOCX ID document"));
  },
});

router.post(
  "/complete",
  authMiddleware,
  roleMiddleware("ADMIN", "SECURITY"),
  upload.fields([
    { name: "face", maxCount: 1 },
    { name: "idDocument", maxCount: 1 },
  ]),
  verifyPassWithFaceAndDocument,
);
router.post(
  "/",
  authMiddleware,
  roleMiddleware("ADMIN", "SECURITY"),
  verifyPass,
);

module.exports = router;
