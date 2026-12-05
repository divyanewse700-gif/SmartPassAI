const fs = require("node:fs/promises");
const path = require("node:path");
const {
  DeleteObjectCommand,
  GetObjectCommand,
  PutObjectCommand,
  S3Client,
} = require("@aws-sdk/client-s3");
const { getSignedUrl } = require("@aws-sdk/s3-request-presigner");

class StorageConfigurationError extends Error {
  constructor(message) {
    super(message);
    this.name = "StorageConfigurationError";
  }
}

let client;
const localStorageRoot = path.resolve(__dirname, "../../uploads/private-documents");

const usesLocalStorage = () =>
  process.env.NODE_ENV !== "production" &&
  !process.env.VERCEL &&
  !process.env.NODE_TEST_CONTEXT &&
  (!process.env.AWS_REGION || !process.env.S3_BUCKET);

const getLocalPath = (key) => {
  const normalizedKey = path.normalize(String(key || ""));
  const objectPath = path.resolve(localStorageRoot, normalizedKey);
  if (
    !normalizedKey ||
    path.isAbsolute(normalizedKey) ||
    objectPath === localStorageRoot ||
    !objectPath.startsWith(`${localStorageRoot}${path.sep}`)
  ) {
    throw new Error("Invalid private object key");
  }
  return objectPath;
};

const getBucket = () => {
  if (!process.env.S3_BUCKET) {
    throw new StorageConfigurationError("S3_BUCKET is not configured");
  }
  return process.env.S3_BUCKET;
};

const getClient = () => {
  if (!process.env.AWS_REGION) {
    throw new StorageConfigurationError("AWS_REGION is not configured");
  }
  client ||= new S3Client({ region: process.env.AWS_REGION });
  return client;
};

const uploadPrivateObject = async (key, body, contentType) => {
  if (usesLocalStorage()) {
    const filePath = getLocalPath(key);
    await fs.mkdir(path.dirname(filePath), { recursive: true });
    await fs.writeFile(filePath, body, { flag: "wx" });
    return;
  }

  await getClient().send(
    new PutObjectCommand({
      Bucket: getBucket(),
      Key: key,
      Body: body,
      ContentType: contentType,
      ContentDisposition: "attachment",
      ServerSideEncryption: "AES256",
    }),
  );
};

const createPrivateDownloadUrl = async (key, fileName) => {
  const safeName = fileName.replace(/[\r\n"\\]/g, "_").replace(/[^\x20-\x7E]/g, "_");
  return getSignedUrl(
    getClient(),
    new GetObjectCommand({
      Bucket: getBucket(),
      Key: key,
      ResponseContentDisposition: `attachment; filename="${safeName}"`,
    }),
    { expiresIn: 60 },
  );
};

const createPrivatePreviewUrl = async (key, fileName, contentType) => {
  const safeName = fileName.replace(/[\r\n"\\]/g, "_").replace(/[^\x20-\x7E]/g, "_");
  return getSignedUrl(
    getClient(),
    new GetObjectCommand({
      Bucket: getBucket(),
      Key: key,
      ResponseContentDisposition: `inline; filename="${safeName}"`,
      ResponseContentType: contentType,
    }),
    { expiresIn: 60 },
  );
};

const readPrivateObject = async (key) => {
  if (!usesLocalStorage()) {
    throw new StorageConfigurationError("Local document storage is not enabled");
  }
  return fs.readFile(getLocalPath(key));
};

const deletePrivateObject = async (key) => {
  if (usesLocalStorage()) {
    await fs.rm(getLocalPath(key), { force: true });
    return;
  }

  await getClient().send(
    new DeleteObjectCommand({
      Bucket: getBucket(),
      Key: key,
    }),
  );
};

module.exports = {
  StorageConfigurationError,
  usesLocalStorage,
  uploadPrivateObject,
  createPrivateDownloadUrl,
  createPrivatePreviewUrl,
  readPrivateObject,
  deletePrivateObject,
};
