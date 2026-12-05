const express = require("express");

const router = express.Router();

const {
  loginUser,
  registerOrganizationAdmin,
} = require("../controllers/authController");
const { rateLimit } = require("express-rate-limit");

const authRateLimit = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    message: "Too many authentication attempts. Try again later.",
  },
});

router.post("/login", authRateLimit, loginUser);
router.post("/register", authRateLimit, registerOrganizationAdmin);

module.exports = router;
