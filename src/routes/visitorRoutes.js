const express = require("express");

const router = express.Router();

const {
  getVisitors,
  createVisitor,
  registerVisitorFace,
} = require("../controllers/visitorController");

const authMiddleware = require("../middleware/authMiddleware");
const roleMiddleware = require("../middleware/roleMiddleware");
const validateImageUpload = require("../middleware/validateImageUpload");
const path = require("node:path");
const uploadDirectory = require("../config/uploads");

router.post(
  "/",
  authMiddleware,
  roleMiddleware("ADMIN", "STAFF", "HOST"),
  createVisitor,
);

router.get(
  "/",
  authMiddleware,
  roleMiddleware("ADMIN", "STAFF", "HOST"),
  getVisitors,
);

const multer = require("multer");

const upload = multer({
  dest: path.join(uploadDirectory, "faces"),
  limits: {
    fileSize: 5 * 1024 * 1024,
  },
  fileFilter: (req, file, cb) => {
    const allowedTypes = ["image/jpeg", "image/png", "image/jpg"];

    if (allowedTypes.includes(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error("Only JPG and PNG images are allowed"));
    }
  },
});

router.post(
  "/register-face",
  authMiddleware,
  roleMiddleware("ADMIN", "STAFF", "HOST"),
  upload.single("face"),
  validateImageUpload,
  registerVisitorFace,
);

module.exports = router;
