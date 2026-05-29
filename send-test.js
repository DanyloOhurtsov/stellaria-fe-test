#!/usr/bin/env node
/**
 * send-test.js
 *
 * Send email/index.html to a real inbox via Gmail SMTP for live client testing.
 * The capsule PNG is embedded as a `cid:` attachment so the rendered email is
 * fully self-contained (no remote image hosting needed).
 *
 *   node send-test.js recipient@example.com
 *
 * Requires:
 *   - npm install            (installs nodemailer + dotenv)
 *   - .env with GMAIL_USER and GMAIL_APP_PASSWORD
 *     (App Password from https://myaccount.google.com/apppasswords —
 *      2-Step Verification must be enabled on the account)
 */

const fs = require("fs");
const path = require("path");

require("dotenv").config({ path: path.join(__dirname, ".env") });
const nodemailer = require("nodemailer");

const SUBJECT = "Stellaria™: cryo-induction support for long-haul crew";
const FROM_NAME = "Stellaria FE Test";
const EMAIL_HTML_PATH = path.join(__dirname, "email", "index.html");
const CAPSULE_PATH = path.join(__dirname, "email", "assets", "stellaria-capsule.png");

function bail(msg, code = 1) {
  console.error(`✗ ${msg}`);
  process.exit(code);
}

const recipient = process.argv[2];
if (!recipient) {
  bail("Usage: node send-test.js recipient@example.com");
}
if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(recipient)) {
  bail(`Invalid recipient address: "${recipient}"`);
}

const { GMAIL_USER, GMAIL_APP_PASSWORD } = process.env;
if (!GMAIL_USER || !GMAIL_APP_PASSWORD) {
  bail(
    "Missing GMAIL_USER and/or GMAIL_APP_PASSWORD.\n" +
      "  1. cp .env.example .env\n" +
      "  2. Fill in your Gmail address and an App Password\n" +
      "     (https://myaccount.google.com/apppasswords)"
  );
}

if (!fs.existsSync(EMAIL_HTML_PATH)) bail(`Missing ${EMAIL_HTML_PATH}`);
if (!fs.existsSync(CAPSULE_PATH))    bail(`Missing ${CAPSULE_PATH}`);

// Read the email body and rewrite the asset reference to a cid: pointer.
const rawHtml = fs.readFileSync(EMAIL_HTML_PATH, "utf8");
const html = rawHtml.replace(
  /src="assets\/stellaria-capsule\.png"/g,
  'src="cid:capsule"'
);

// Plain-text fallback — most clients use it for previews and accessibility.
const text = [
  "Stellaria — Clarity on arrival.",
  "",
  "Stellaria (morphanidine-C) is a prescription hibernation-assist tablet",
  "indicated for cryo-induction support in licensed deep-space personnel",
  "on missions of 90 days or longer.",
  "",
  "Learn more: https://stellaria-hcp.dsp",
  "",
  "Please see full Prescribing Information, including Boxed Warning,",
  "at https://stellaria-hcp.dsp",
].join("\n");

const transporter = nodemailer.createTransport({
  service: "gmail",
  auth: { user: GMAIL_USER, pass: GMAIL_APP_PASSWORD },
});

async function main() {
  console.log(`→ Verifying SMTP credentials...`);
  await transporter.verify();
  console.log(`  authenticated as ${GMAIL_USER}`);

  console.log(`→ Sending to ${recipient}...`);
  const info = await transporter.sendMail({
    from: `"${FROM_NAME}" <${GMAIL_USER}>`,
    to: recipient,
    subject: SUBJECT,
    text,
    html,
    attachments: [
      {
        filename: "stellaria-capsule.png",
        path: CAPSULE_PATH,
        cid: "capsule",
        contentDisposition: "inline",
      },
    ],
  });

  console.log(`✓ Sent. messageId=${info.messageId}`);
  if (info.accepted && info.accepted.length) {
    console.log(`  accepted: ${info.accepted.join(", ")}`);
  }
  if (info.rejected && info.rejected.length) {
    console.log(`  rejected: ${info.rejected.join(", ")}`);
  }
}

main().catch((err) => {
  console.error("✗ Send failed:", err && err.message ? err.message : err);
  if (err && err.code === "EAUTH") {
    console.error(
      "  Gmail rejected the credentials. Common fixes:\n" +
        "    - confirm GMAIL_USER matches the account that owns the App Password\n" +
        "    - regenerate the App Password at https://myaccount.google.com/apppasswords\n" +
        "    - check that 2-Step Verification is enabled on the account"
    );
  }
  process.exit(1);
});
