const admin = require("firebase-admin");
const { getFirestore } = require("firebase-admin/firestore");
const fs = require("fs");
const path = require("path");
require("dotenv").config({ path: path.resolve(__dirname, "../../.env") });

const credentialPath = path.resolve(__dirname, "../../credentials/firebase-admin.json");

const escapeForJson = (value) => {
  return String(value)
    .replace(/\\/g, "\\\\")
    .replace(/"/g, '\\"')
    .replace(/\r/g, "")
    .replace(/\n/g, "\\n");
};

const interpolateEnv = (value) => {
  if (typeof value !== "string") return value;

  return value.replace(/\$\{([A-Z0-9_]+)\}/g, (_, key) => escapeForJson(process.env[key] || ""));
};

const loadServiceAccount = () => {
  const raw = fs.readFileSync(credentialPath, "utf8");
  const parsed = JSON.parse(interpolateEnv(raw));

  if (!parsed.private_key) {
    throw new Error("Firebase service account private key is missing. Set FB_PRIVATE_KEY in your environment.");
  }

  parsed.private_key = parsed.private_key.replace(/\\n/g, "\n");
  return parsed;
};

const serviceAccount = loadServiceAccount();

if (!admin.apps?.length) {
  admin.initializeApp({
    credential: admin.cert(serviceAccount),
  });
}

const db = getFirestore();

module.exports = { admin, db };