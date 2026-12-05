const express = require("express");

const router = express.Router();

const {
    createOrganization,
    getCurrentOrganization,
} = require("../controllers/organizationController");

const authMiddleware = require("../middleware/authMiddleware");
const roleMiddleware = require("../middleware/roleMiddleware");

router.get("/current", authMiddleware, getCurrentOrganization);
router.post("/", authMiddleware, roleMiddleware("ADMIN"), createOrganization);

module.exports = router;
