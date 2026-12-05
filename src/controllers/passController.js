const Pass = require("../models/pass");
const Visit = require("../models/visit");
const QRCode = require("qrcode");
const crypto = require("crypto");

const listPasses = async (req, res) => {
  try {
    const passes = await Pass.find({ organizationId: req.user.organizationId })
      .populate({ path: "visitorId", select: "fullName" })
      .populate({ path: "visitId", select: "purpose visitDate status" })
      .sort({ createdAt: -1 })
      .limit(100)
      .lean();

    return res.status(200).json({ success: true, passes });
  } catch (error) {
    console.error("Failed to list passes:", error.message);
    return res.status(500).json({
      success: false,
      message: "Failed to load passes",
    });
  }
};

const createPass = async (req, res) => {
  try {
    const { visitId, validFrom, validUntil } = req.body;
    const organizationId = req.user.organizationId;

    const visit = await Visit.findOne({ _id: visitId, organizationId });

    if (!visit) {
      return res.status(404).json({
        success: false,
        message: "Visit not found",
      });
    }

    if (visit.status !== "APPROVED") {
      return res.status(400).json({
        success: false,
        message: "Pass can only be generated for an approved visit",
      });
    }

    const existingPass = await Pass.findOne({ visitId, organizationId });

    if (existingPass) {
      return res.status(400).json({
        success: false,
        message: "Pass already exists for this visit",
      });
    }

    const from = new Date(validFrom);
    const until = new Date(validUntil);
    if (
      !validFrom ||
      !validUntil ||
      Number.isNaN(from.getTime()) ||
      Number.isNaN(until.getTime()) ||
      from > until
    ) {
      return res.status(400).json({
        success: false,
        message: "A valid pass date range is required",
      });
    }

    const passCode = `SP-${crypto.randomBytes(6).toString("hex").toUpperCase()}`;

    const qrData = JSON.stringify({
      passCode,
      visitId: visit._id,
      visitorId: visit.visitorId,
    });

    const qrCodeImage = await QRCode.toDataURL(qrData);

    const pass = await Pass.create({
      organizationId,
      visitId,
      visitorId: visit.visitorId,
      passCode,
      qrData,
      validFrom: from,
      validUntil: until,
    });

    res.status(201).json({
      success: true,
      message: "Pass generated successfully",
      pass,
      qrCodeImage,
    });
  } catch (error) {
    console.error("Failed to generate pass:", error.message);
    res.status(500).json({
      success: false,
      message: "Failed to generate pass",
    });
  }
};

module.exports = {
  listPasses,
  createPass,
};
