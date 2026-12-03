// api/rulesets.js — Vercel serverless function at /api/rulesets
//
//   GET    /api/rulesets          → every ruleset (in the shape index.html uses)
//   PUT    /api/rulesets?id=ID    → create or replace that ruleset (JSON body)
//   DELETE /api/rulesets?id=ID    → delete that ruleset
//
// PUT and DELETE need a logged-in user (Authorization: Bearer <token> from /api/auth).
// The GM who created a ruleset (ownerEmail) can change anything in it. Anyone else
// can only change its player list, which is how joining and leaving a campaign work.
// Rulesets with no ownerEmail (the seeded sample) can be edited by any logged-in user.
const getDb = require("../lib/db");
const { idFilter, toDoc, toApp } = require("../lib/rulesets");
const { currentUser } = require("../lib/auth");

module.exports = async (req, res) => {
  res.setHeader("Cache-Control", "no-store");
  try {
    const rulesets = (await getDb()).collection("rulesets");
    const id = typeof req.query.id === "string" ? req.query.id : "";

    if (req.method === "GET") {
      const docs = await rulesets.find().sort({ createdAt: 1 }).toArray();
      return res.status(200).json(docs.map(toApp));
    }

    let user = null;
    if (req.method === "PUT" || req.method === "DELETE") {
      user = await currentUser(await getDb(), req);
      if (!user) return res.status(401).json({ error: "Log in to save changes" });
    }

    if (req.method === "PUT") {
      const body = req.body;
      if (!id || !body || typeof body !== "object" || body.id !== id || !body.name) {
        return res.status(400).json({ error: "Send a ruleset with an id and a name" });
      }
      const existing = await rulesets.findOne(idFilter(id), { projection: { ownerEmail: 1 } });
      const doc = toDoc(body);
      if (!existing) {
        await rulesets.insertOne({ ...idFilter(id), ...doc, ownerEmail: user.email, createdAt: new Date(), updatedAt: new Date() });
      } else if (!existing.ownerEmail || existing.ownerEmail === user.email) {
        await rulesets.updateOne(idFilter(id), { $set: { ...doc, updatedAt: new Date() } });
      } else {
        await rulesets.updateOne(idFilter(id), { $set: { players: doc.players, updatedAt: new Date() } });
      }
      return res.status(200).json({ ok: true });
    }

    if (req.method === "DELETE") {
      if (!id) return res.status(400).json({ error: "Missing id" });
      const existing = await rulesets.findOne(idFilter(id), { projection: { ownerEmail: 1 } });
      if (existing && existing.ownerEmail && existing.ownerEmail !== user.email) {
        return res.status(403).json({ error: "Only the GM who made this ruleset can delete it" });
      }
      await rulesets.deleteOne(idFilter(id));
      return res.status(200).json({ ok: true });
    }

    res.setHeader("Allow", "GET, PUT, DELETE");
    return res.status(405).json({ error: "Method not allowed" });
  } catch (err) {
    if (err && err.code === 11000) {
      return res.status(409).json({ error: "That invite code is already used by another ruleset" });
    }
    console.error(err);
    return res.status(500).json({ error: "Database error", reason: explain(err) });
  }
};

// A plain-English reason for a failed connection. Never includes the connection string or password.
function explain(err) {
  const msg = String((err && err.message) || err);
  if (/MONGODB_URI is not set/.test(msg)) return "MONGODB_URI is missing in Vercel. Add it, check Production, then redeploy.";
  if (/auth|Authentication/i.test(msg)) return "Atlas rejected the username or password. Check both in the MONGODB_URI value (they are case-sensitive), then redeploy.";
  if (/Invalid scheme|Invalid connection string|URI|ENOTFOUND|querySrv/i.test(msg)) return "The connection string is mistyped. It should start with mongodb+srv:// and have no quotes or spaces.";
  if (/timed out|Server selection|ECONNREFUSED|IP/i.test(msg)) return "Atlas can't be reached. In Atlas Network Access, allow 0.0.0.0/0.";
  return "Unexpected: " + msg.replace(/mongodb(\+srv)?:\/\/[^\s]+/g, "[connection string]").slice(0, 200);
}
