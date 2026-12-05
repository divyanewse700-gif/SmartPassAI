const User = require("../models/user");
const Organization = require("../models/organization");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");

const createTokenResponse = (res, user, organization, statusCode, message) => {
  const token = jwt.sign(
    {
      userId: user._id,
      role: user.role,
      organizationId: user.organizationId,
    },
    process.env.JWT_SECRET,
    { expiresIn: "1d" },
  );

  return res.status(statusCode).json({
    success: true,
    message,
    token,
    user: {
      id: user._id,
      name: user.name,
      email: user.email,
      role: user.role,
      organizationId: user.organizationId,
    },
    organization: {
      id: organization._id,
      name: organization.name,
      type: organization.type,
    },
  });
};

const registerOrganizationAdmin = async (req, res) => {
  const {
    name,
    email,
    phone,
    password,
    organizationName,
    organizationType,
    organizationAddress,
    organizationContact,
  } = req.body || {};

  const requiredValues = [
    name,
    email,
    phone,
    password,
    organizationName,
    organizationType,
    organizationAddress,
    organizationContact,
  ];

  if (requiredValues.some((value) => typeof value !== "string" || !value.trim())) {
    return res.status(400).json({
      success: false,
      message: "All account and organization fields are required",
    });
  }

  const normalizedEmail = email.trim().toLowerCase();
  const validTypes = ["COLLEGE", "HOSPITAL", "SOCIETY"];

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
    return res.status(400).json({
      success: false,
      message: "Enter a valid email address",
    });
  }

  if (password.length < 8 || Buffer.byteLength(password, "utf8") > 72) {
    return res.status(400).json({
      success: false,
      message: "Password must be at least 8 characters and no more than 72 bytes",
    });
  }

  if (!validTypes.includes(organizationType)) {
    return res.status(400).json({
      success: false,
      message: "Organization type must be COLLEGE, HOSPITAL, or SOCIETY",
    });
  }

  let organization;
  let user;

  try {
    if (!process.env.JWT_SECRET) {
      throw new Error("JWT_SECRET is not configured");
    }

    const existingUser = await User.findOne({ email: normalizedEmail });
    if (existingUser) {
      return res.status(409).json({
        success: false,
        message: "An account with this email already exists",
      });
    }

    const hashedPassword = await bcrypt.hash(password, 10);
    organization = await Organization.create({
      name: organizationName.trim(),
      type: organizationType,
      address: organizationAddress.trim(),
      contact: organizationContact.trim(),
    });

    user = await User.create({
      name: name.trim(),
      email: normalizedEmail,
      phone: phone.trim(),
      password: hashedPassword,
      role: "ADMIN",
      organizationId: organization._id,
    });

    organization.adminId = user._id;
    await organization.save();

    return createTokenResponse(
      res,
      user,
      organization,
      201,
      "Organization account created successfully",
    );
  } catch (error) {
    const cleanupOperations = [];
    if (user) cleanupOperations.push(User.deleteOne({ _id: user._id }));
    if (organization) cleanupOperations.push(Organization.deleteOne({ _id: organization._id }));
    const cleanupResults = await Promise.allSettled(cleanupOperations);
    for (const result of cleanupResults) {
      if (result.status === "rejected") {
        console.error("Organization sign-up cleanup failed:", result.reason.message);
      }
    }

    if (error.code === 11000) {
      return res.status(409).json({
        success: false,
        message: "An account with this email already exists",
      });
    }

    if (error.name === "ValidationError") {
      return res.status(400).json({
        success: false,
        message: error.message,
      });
    }

    console.error("Organization sign-up failed:", error.message);
    return res.status(500).json({
      success: false,
      message: "Could not create the organization account",
    });
  }
};

const loginUser = async (req, res) => {
  try {
    const { email, password } = req.body || {};
    if (typeof email !== "string" || typeof password !== "string") {
      return res.status(400).json({
        success: false,
        message: "Email and password are required",
      });
    }

    const user = await User.findOne({ email: email.trim().toLowerCase() });

    if (!user) {
      return res.status(401).json({
        success: false,
        message: "Invalid email or password",
      });
    }

    // Compare password
    const isPasswordCorrect = await bcrypt.compare(password, user.password);

    if (!isPasswordCorrect) {
      return res.status(401).json({
        success: false,
        message: "Invalid email or password",
      });
    }

    const organization = await Organization.findById(user.organizationId)
      .select("name type")
      .lean();

    if (!organization) {
      return res.status(403).json({
        success: false,
        message: "This account is not linked to an active organization",
      });
    }

    return createTokenResponse(res, user, organization, 200, "Login successful");
  } catch (error) {
    console.error("Login failed:", error.message);
    res.status(500).json({
      success: false,
      message: "Login failed",
    });
  }
};

module.exports = {
  loginUser,
  registerOrganizationAdmin,
};
