const fs = require("node:fs/promises");

const removeUploadedFile = async (filePath) => {
  if (!filePath) {
    return;
  }

  try {
    await fs.unlink(filePath);
  } catch (error) {
    if (error.code !== "ENOENT") {
      console.error("Failed to remove uploaded file:", error.message);
    }
  }
};

module.exports = { removeUploadedFile };
