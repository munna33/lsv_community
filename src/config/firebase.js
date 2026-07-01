const admin = require("firebase-admin");
const { getFirestore } = require("firebase-admin/firestore");
const path = require("path");
require("dotenv").config({ path: path.resolve(__dirname, "../../.env") });

const normalizePrivateKey = (value) => {
  if (!value) return "";

  return value
    .replace(/\\r\\n/g, "\n")
    .replace(/\\n/g, "\n")
    .replace(/\\r/g, "\n")
    .trim();
};

const serviceAccount = {
  type: "service_account",
  project_id: process.env.FB_PROJECT_ID,
  private_key_id: process.env.FB_PRIVATE_KEY_ID,
  private_key: normalizePrivateKey(process.env.FB_PRIVATE_KEY),
  client_email: process.env.FB_CLIENT_EMAIL,
  client_id: process.env.FB_CLIENT_ID,
  auth_uri: "https://accounts.google.com/o/oauth2/auth",
  token_uri: "https://oauth2.googleapis.com/token",
  auth_provider_x509_cert_url: "https://www.googleapis.com/oauth2/v1/certs",
  client_x509_cert_url: process.env.FB_CLIENT_X509_URL,
  universe_domain: "googleapis.com",
};

if (!serviceAccount.private_key) {
  throw new Error("Firebase service account private key is missing. Set FB_PRIVATE_KEY in your environment.");
}

if (!admin.apps?.length) {
  admin.initializeApp({
    credential: admin.cert(serviceAccount),
  });
}

const db = getFirestore();

module.exports = { admin, db };