const express = require("express");

const router = express.Router();

const { createUser, getUsers } = require("../controllers/userController");

const authMiddleware = require("../middleware/authMiddleware");
const roleMiddleware = require("../middleware/roleMiddleware");

router.get("/", authMiddleware, roleMiddleware("ADMIN", "STAFF", "HOST"), getUsers);
router.post("/", authMiddleware, roleMiddleware("ADMIN"), createUser);

module.exports = router;
