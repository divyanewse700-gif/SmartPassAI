const Organization = require("../models/organization");

const getCurrentOrganization = async (req, res) => {
    try {
        const organization = await Organization.findById(req.user.organizationId)
            .select("name type")
            .lean();

        if (!organization) {
            return res.status(404).json({
                success: false,
                message: "Organization not found",
            });
        }

        return res.status(200).json({ success: true, organization });
    } catch (error) {
        console.error("Failed to get current organization:", error.message);
        return res.status(500).json({
            success: false,
            message: "Failed to get organization",
        });
    }
};

const createOrganization = async (req, res) => {
    try {
        const { name, type, address, contact } = req.body;

        const organization = await Organization.create({
            name,
            type,
            address,
            contact
        });

        res.status(201).json({
            success: true,
            message: "Organization created successfully",
            organization
        });

    } catch (error) {
        res.status(500).json({
            success: false,
            message: "Failed to create organization",
            error: error.message
        });
    }
};

module.exports = {
    createOrganization,
    getCurrentOrganization,
};