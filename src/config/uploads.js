const os = require("node:os");
const path = require("node:path");

const configuredDirectory = process.env.UPLOAD_DIR;
const uploadDirectory = configuredDirectory
  ? path.isAbsolute(configuredDirectory)
    ? configuredDirectory
    : path.resolve(__dirname, "../../", configuredDirectory)
  : process.env.VERCEL
    ? path.join(os.tmpdir(), "smartpass-uploads")
    : path.resolve(__dirname, "../../uploads");

module.exports = uploadDirectory;
