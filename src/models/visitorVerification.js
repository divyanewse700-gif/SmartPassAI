const mongoose = require("mongoose");

const visitorVerificationSchema = new mongoose.Schema(
  {
    organizationId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Organization",
      required: true,
      index: true,
    },
    visitorId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Visitor",
      required: true,
      index: true,
    },
    visitId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Visit",
      required: true,
    },
    passId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Pass",
      required: true,
      unique: true,
    },
    checkInId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "CheckIn",
      required: true,
    },
    verifiedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    faceMatched: {
      type: Boolean,
      required: true,
      default: true,
    },
    faceDistance: {
      type: Number,
      required: true,
    },
    faceDocumentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "OrganizationDocument",
      required: true,
    },
    idDocumentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "OrganizationDocument",
      required: true,
    },
    faceDocumentStorageKey: {
      type: String,
      required: true,
    },
    faceDocumentName: {
      type: String,
      required: true,
    },
    faceDocumentContentType: {
      type: String,
      required: true,
    },
    faceDocumentSize: {
      type: Number,
      required: true,
      min: 1,
    },
    libraryMigratedAt: {
      type: Date,
      default: null,
    },
    consentConfirmedAt: {
      type: Date,
      required: true,
    },
    documentName: {
      type: String,
      required: true,
      maxlength: 200,
    },
    documentContentType: {
      type: String,
      required: true,
    },
    documentSize: {
      type: Number,
      required: true,
      min: 1,
    },
    documentStorageKey: {
      type: String,
      required: true,
    },
  },
  { timestamps: true },
);

module.exports = mongoose.model("VisitorVerification", visitorVerificationSchema);
