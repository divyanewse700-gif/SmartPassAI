const express = require("express");
const multer = require("multer");
const {
  MAX_FILE_SIZE,
  allowedTypes,
  listDocuments,
  uploadDocument,
  getDocumentDownloadUrl,
  getDocumentPreviewUrl,
  downloadDocumentContent,
  deleteDocument,
} = require("../controllers/organizationDocumentController");
const authMiddleware = require("../middleware/authMiddleware");
const roleMiddleware = require("../middleware/roleMiddleware");

const router = express.Router();
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_FILE_SIZE },
  fileFilter: (req, file, callback) => {
    if (allowedTypes.has(file.mimetype)) {
      return callback(null, true);
    }
    return callback(new Error("Only PDF, JPG, PNG, or DOCX files are allowed"));
  },
});

router.get(
  "/",
  authMiddleware,
  roleMiddleware("ADMIN", "STAFF"),
  listDocuments,
);
router.post(
  "/",
  authMiddleware,
  roleMiddleware("ADMIN", "STAFF"),
  upload.single("document"),
  uploadDocument,
);
router.get(
  "/:documentId/content",
  authMiddleware,
  roleMiddleware("ADMIN", "STAFF"),
  downloadDocumentContent,
);
router.get(
  "/:documentId/preview",
  authMiddleware,
  roleMiddleware("ADMIN", "STAFF"),
  getDocumentPreviewUrl,
);
router.get(
  "/:documentId/download",
  authMiddleware,
  roleMiddleware("ADMIN", "STAFF"),
  getDocumentDownloadUrl,
);
router.delete(
  "/:documentId",
  authMiddleware,
  roleMiddleware("ADMIN"),
  deleteDocument,
);

module.exports = router;
