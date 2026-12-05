const Visit = require("../models/visit");
const Visitor = require("../models/visitor");
const User = require("../models/user");

const createVisit = async (req, res) => {
  let createdVisitor;

  try {
    const { visitorId, visitor, purpose, visitDate } = req.body;
    const organizationId = req.user.organizationId;
    const hostId = req.user.role === "HOST" ? req.user.userId : req.body.hostId;

    if (!hostId) {
      return res.status(400).json({
        success: false,
        message: "A host is required to create a visit",
      });
    }

    if (typeof purpose !== "string" || !purpose.trim()) {
      return res.status(400).json({
        success: false,
        message: "Purpose of visit is required",
      });
    }

    const parsedVisitDate = new Date(visitDate);
    if (
      typeof visitDate !== "string" ||
      !visitDate.trim() ||
      Number.isNaN(parsedVisitDate.getTime())
    ) {
      return res.status(400).json({
        success: false,
        message: "A valid visit date is required",
      });
    }

    const host = await User.exists({
      _id: hostId,
      organizationId,
      role: { $in: ["ADMIN", "STAFF", "HOST"] },
    });
    if (!host) {
      return res.status(404).json({
        success: false,
        message: "Host not found in your organization",
      });
    }

    let visitVisitorId = visitorId;
    if (visitorId) {
      const existingVisitor = await Visitor.exists({ _id: visitorId, organizationId });
      if (!existingVisitor) {
        return res.status(404).json({
          success: false,
          message: "Visitor not found in your organization",
        });
      }
    } else {
      if (
        !visitor ||
        typeof visitor.fullName !== "string" ||
        !visitor.fullName.trim() ||
        typeof visitor.phone !== "string" ||
        !visitor.phone.trim()
      ) {
        return res.status(400).json({
          success: false,
          message: "Visitor name and phone number are required",
        });
      }

      createdVisitor = await Visitor.create({
        organizationId,
        fullName: visitor.fullName.trim(),
        phone: visitor.phone.trim(),
        email: typeof visitor.email === "string" ? visitor.email.trim().toLowerCase() : "",
      });
      visitVisitorId = createdVisitor._id;
    }

    const visit = await Visit.create({
      organizationId,
      visitorId: visitVisitorId,
      hostId,
      purpose: purpose.trim(),
      visitDate: parsedVisitDate,
    });

    res.status(201).json({
      success: true,
      message: "Visit created successfully",
      visit,
    });
  } catch (error) {
    if (createdVisitor) {
      try {
        await Visitor.deleteOne({
          _id: createdVisitor._id,
          organizationId: req.user.organizationId,
        });
      } catch (cleanupError) {
        console.error("Failed to clean up visitor after visit creation:", cleanupError.message);
      }
    }

    console.error("Failed to create visit:", error.message);
    res.status(500).json({
      success: false,
      message: "Failed to create visit",
    });
  }
};

const getVisits = async (req, res) => {
    try {
        const organizationId = req.user.organizationId;
        const filter = { organizationId };

        if (req.user.role === "HOST") {
            filter.hostId = req.user.userId;
        } else if (req.user.role === "SECURITY") {
            filter.status = "APPROVED";
        }

        const visits = await Visit.find(filter)
            .populate("visitorId", "fullName")
            .populate("hostId", "name")
            .sort({ createdAt: -1 })
            .limit(100);

        res.status(200).json({
            success: true,
            visits
        });

    } catch (error) {
        console.error("Failed to get visits:", error.message);
        res.status(500).json({
            success: false,
            message: "Failed to get visits",
        });
    }
};

module.exports = {
  createVisit,
   getVisits
};
