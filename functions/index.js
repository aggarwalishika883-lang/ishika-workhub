const { onRequest } = require("firebase-functions/v2/https");
const { defineSecret } = require("firebase-functions/params");
const { initializeApp } = require("firebase-admin/app");
const { getFirestore, FieldValue } = require("firebase-admin/firestore");
const crypto = require("node:crypto");

initializeApp();
const db = getFirestore();
const META_APP_SECRET = defineSecret("META_APP_SECRET");
const META_WEBHOOK_VERIFY_TOKEN = defineSecret("META_WEBHOOK_VERIFY_TOKEN");

function safeEqual(a, b) {
  const left = Buffer.from(String(a || ""));
  const right = Buffer.from(String(b || ""));
  return left.length === right.length && crypto.timingSafeEqual(left, right);
}

function validMetaSignature(rawBody, signature, secret) {
  if (!signature || !signature.startsWith("sha256=")) return false;
  const expected = "sha256=" + crypto.createHmac("sha256", secret).update(rawBody).digest("hex");
  return safeEqual(signature, expected);
}

// One verified webhook endpoint for Meta products. It only accepts signed events;
// no access tokens or app secrets are ever sent to the browser.
exports.metaWebhook = onRequest(
  { region: "asia-south1", secrets: [META_APP_SECRET, META_WEBHOOK_VERIFY_TOKEN], maxInstances: 5 },
  async (req, res) => {
    if (req.method === "GET") {
      const mode = req.query["hub.mode"];
      const token = req.query["hub.verify_token"];
      const challenge = req.query["hub.challenge"];
      if (mode === "subscribe" && safeEqual(token, META_WEBHOOK_VERIFY_TOKEN.value()) && challenge) {
        return res.status(200).send(String(challenge));
      }
      return res.sendStatus(403);
    }

    if (req.method !== "POST") {
      res.set("Allow", "GET, POST");
      return res.sendStatus(405);
    }

    const rawBody = req.rawBody || Buffer.from(JSON.stringify(req.body || {}));
    const signature = req.get("x-hub-signature-256");
    if (!validMetaSignature(rawBody, signature, META_APP_SECRET.value())) {
      return res.sendStatus(401);
    }

    const body = req.body || {};
    const objectType = String(body.object || "unknown");
    const entries = Array.isArray(body.entry) ? body.entry : [];
    const batch = db.batch();
    let accepted = 0;

    for (const entry of entries) {
      const ref = db.collection("socialWebhookEvents").doc();
      batch.set(ref, {
        provider: objectType,
        entry,
        receivedAt: FieldValue.serverTimestamp(),
        processingStatus: "received"
      });
      accepted++;
    }

    if (accepted) await batch.commit();
    return res.status(200).json({ received: true, accepted });
  }
);
