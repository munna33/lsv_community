const { google } = require("googleapis");
const fs = require("fs");
const path = require("path");
require("dotenv").config({ path: path.resolve(__dirname, "../../.env") });

const credentialPath = path.resolve(__dirname, "../../credentials/google-service-account.json");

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

const serviceAccount = JSON.parse(interpolateEnv(fs.readFileSync(credentialPath, "utf8")));

const auth = new google.auth.GoogleAuth({
  credentials: serviceAccount,
  scopes: ["https://www.googleapis.com/auth/spreadsheets"],
});

const sheets = google.sheets({ version: "v4", auth });

const spreadsheetId = process.env.GOOGLE_SHEET_ID || "<YOUR_SPREADSHEET_ID>";

async function getValues(range) {
  const response = await sheets.spreadsheets.values.get({
    spreadsheetId,
    range,
  });
  return response.data.values || [];
}

async function appendValues(range, values) {
  const response = await sheets.spreadsheets.values.append({
    spreadsheetId,
    range,
    valueInputOption: "RAW",
    requestBody: { values },
  });
  return response.data;
}

module.exports = {
  auth,
  sheets,
  spreadsheetId,
  getValues,
  appendValues,
};
