const User = require("../models/user");
const bcrypt = require("bcryptjs");

const getUsers = async (req, res) => {
  const search = typeof req.query.search === "string" ? req.query.search.trim() : "";
  const role = typeof req.query.role === "string" ? req.query.role.trim() : "";
  const allowedRoles = ["ADMIN", "STAFF", "SECURITY", "RESIDENT", "HOST", "VISIT_HOST"];
  const visitHostRoles = ["ADMIN", "STAFF", "HOST"];

  if (search.length > 100) {
    return res.status(400).json({
      success: false,
      message: "Search text must be 100 characters or fewer",
    });
  }

  if (role && !allowedRoles.includes(role)) {
    return res.status(400).json({
      success: false,
      message: "Invalid role filter",
    });
  }

  if (req.user.role !== "ADMIN" && role && !["HOST", "VISIT_HOST"].includes(role)) {
    return res.status(403).json({
      success: false,
      message: "You may only search for hosts in your organization",
    });
  }

  try {
    const filter = { organizationId: req.user.organizationId };
    if (role === "VISIT_HOST") {
      filter.role = { $in: visitHostRoles };
    } else if (req.user.role !== "ADMIN" || role) {
      filter.role = role || "HOST";
    }

    if (search) {
      const escapedSearch = search.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      filter.$or = [
        { name: { $regex: escapedSearch, $options: "i" } },
        { email: { $regex: escapedSearch, $options: "i" } },
      ];
    }

    const users = await User.find(filter)
      .select("_id name email role")
      .sort({ name: 1, _id: 1 })
      .limit(50)
      .lean();

    return res.status(200).json({ success: true, users });
  } catch (error) {
    console.error("Failed to get users:", error.message);
    return res.status(500).json({
      success: false,
      message: "Failed to get users",
    });
  }
};

const createUser = async (req, res) => {
  try {
    const { name, email, phone, password, role } = req.body || {};
    const requiredValues = [name, email, phone, password, role];

    if (requiredValues.some((value) => typeof value !== "string" || !value.trim())) {
      return res.status(400).json({
        success: false,
        message: "All account fields are required",
      });
    }

    if (password.length < 8 || Buffer.byteLength(password, "utf8") > 72) {
      return res.status(400).json({
        success: false,
        message: "Password must be at least 8 characters and no more than 72 bytes",
      });
    }

    const allowedRoles = ["STAFF", "SECURITY", "RESIDENT", "HOST"];
    if (!allowedRoles.includes(role)) {
      return res.status(400).json({
        success: false,
        message: "Role must be STAFF, SECURITY, RESIDENT, or HOST",
      });
    }

    const normalizedEmail = email.trim().toLowerCase();
    const organizationId = req.user.organizationId;

    // Check if user already exists
    const existingUser = await User.findOne({ email: normalizedEmail });

    if (existingUser) {
      return res.status(400).json({
        success: false,
        message: "User already exists",
      });
    }

    // Hash password
    const hashedPassword = await bcrypt.hash(password, 10);

    // Create user
    const user = await User.create({
      name,
      email: normalizedEmail,
      phone,
      password: hashedPassword,
      role,
      organizationId,
    });

    res.status(201).json({
      success: true,
      message: "User created successfully",
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        phone: user.phone,
        role: user.role,
        organizationId: user.organizationId,
        profileImage: user.profileImage,
      },
    });
  } catch (error) {
    console.error("Failed to create user:", error.message);
    res.status(500).json({
      success: false,
      message: "Failed to create user",
    });
  }
};

module.exports = {
  getUsers,
  createUser,
};
