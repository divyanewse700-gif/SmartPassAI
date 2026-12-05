const express = require("express");
const app = express();
const cors = require("cors");
const helmet = require("helmet");
const multer = require("multer");
const organizationRoutes = require("./routes/organizationRoutes");
const userRoutes = require("./routes/userRoutes");
const visitorRoutes = require("./routes/visitorRoutes");
const visitRoutes = require("./routes/visitRoutes");
const queueRoutes = require("./routes/queueRoutes");
const queueStatusRoutes = require("./routes/queueStatusRoutes");
const authRoutes = require("./routes/authRoutes");
const authMiddleware = require("./middleware/authMiddleware");
const visitStatusRoutes = require("./routes/visitStatusRoutes");
const checkInRoutes = require("./routes/checkInRoutes");
const checkOutRoutes = require("./routes/checkOutRoutes");
const passRoutes = require("./routes/passRoutes");
const passVerificationRoutes = require("./routes/passVerificationRoutes");
const documentRoutes = require("./routes/documentRoutes");
const organizationDocumentRoutes = require("./routes/organizationDocumentRoutes");
const dashboardRoutes = require("./routes/dashboardRoutes");

const allowedOrigins = (process.env.FRONTEND_ORIGINS || "")
  .split(",")
  .map((origin) => origin.trim())
  .filter(Boolean);

if (process.env.NODE_ENV !== "production") {
  allowedOrigins.push("http://localhost:5173");
}

app.use(helmet());
app.use(
  cors({
    origin: (origin, callback) => {
      callback(null, !origin || allowedOrigins.includes(origin));
    },
  }),
);
app.use(express.json({ limit: "1mb" }));

//Organization routes
app.use("/api/organizations", organizationRoutes);

//user route
app.use("/api/users", userRoutes);

//visitors route
app.use("/api/visitors", visitorRoutes);

//visit route
app.use("/api/visits", visitRoutes);
app.use("/api/visits", visitStatusRoutes);

//queue route
app.use("/api/queues", queueRoutes);

//queuestatus route
app.use("/api/queues", queueStatusRoutes);

//auth routes
app.use("/api/auth", authRoutes);

//checkin route
app.use("/api/checkins", checkInRoutes);

//checkout route
app.use("/api/checkouts", checkOutRoutes);

//passRoute
app.use("/api/passes", passRoutes);
app.use("/api/pass-verification", passVerificationRoutes);

app.use("/api/documents", documentRoutes);
app.use("/api/documents", organizationDocumentRoutes);
app.use("/api/dashboard", dashboardRoutes);

// Test route
app.get("/api/protected-test", authMiddleware, (req, res) => {
  res.json({
    success: true,
    message: "You have access to the protected route",
    user: req.user,
  });
});

app.use((error, req, res, next) => {
  if (res.headersSent) {
    return next(error);
  }

  if (error instanceof multer.MulterError) {
    const statusCode = error.code === "LIMIT_FILE_SIZE" ? 413 : 400;
    return res.status(statusCode).json({
      success: false,
      message:
        statusCode === 413
          ? "Uploaded file exceeds the allowed size limit"
          : "Invalid file upload",
    });
  }

  if (error.message === "Upload a JPG/PNG face image and a PDF, JPG, PNG, or DOCX ID document") {
    return res.status(400).json({ success: false, message: error.message });
  }

  if (error.status === 413 || error.type === "entity.too.large") {
    return res.status(413).json({
      success: false,
      message: "Request body exceeds the 1 MB limit",
    });
  }

  if (error instanceof SyntaxError && error.status === 400 && "body" in error) {
    return res.status(400).json({
      success: false,
      message: "Request body must contain valid JSON",
    });
  }

  if (error.message === "Only JPG and PNG images are allowed") {
    return res.status(400).json({
      success: false,
      message: error.message,
    });
  }

  if (error.message === "Only PDF, JPG, PNG, or DOCX files are allowed") {
    return res.status(400).json({
      success: false,
      message: error.message,
    });
  }

  console.error("Unhandled request error:", error.message);
  return res.status(500).json({
    success: false,
    message: "An unexpected server error occurred",
  });
});

module.exports = app;
