const express = require("express");

const router = express.Router();

const { listPasses, createPass } = require("../controllers/passController");

const authMiddleware = require("../middleware/authMiddleware");
const roleMiddleware = require("../middleware/roleMiddleware");

router.get("/", authMiddleware, roleMiddleware("ADMIN", "STAFF", "SECURITY"), listPasses);
router.post("/", authMiddleware, roleMiddleware("ADMIN", "STAFF"), createPass);

module.exports = router;
