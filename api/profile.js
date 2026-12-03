// api/profile.js — Vercel serverless function at /api/profile
//
// Per-account settings that should follow a user to any device, stored on their
// document in the `users` collection:
//   joined  — ids of the campaigns (rulesets) the user has joined as a player
//   presets — saved dice rolls, e.g. { id, name: "Longsword", hit: "1d20+5", dmg: "1d8+3" }
//
//   GET /api/profile → { joined, presets }   (null for a field never saved yet)
//   PUT /api/profile   { joined, presets }   → replaces both
//
// Both need Authorization: Bearer <token> from /api/auth.
const getDb = require("../lib/db");
const { currentUser } = require("../lib/auth");

const str = (v, max) => (typeof v === "string" ? v.slice(0, max) : "");

module.exports = async (req, res) => {
  res.setHeader("Cache-Control", "no-store");
  try {
    const db = await getDb();
    const user = await currentUser(db, req);
    if (!user) return res.status(401).json({ error: "Log in first" });
    const users = db.collection("users");

    if (req.method === "GET") {
      const u = await users.findOne({ email: user.email }, { projection: { joined: 1, presets: 1 } });
      return res.status(200).json({ joined: (u && u.joined) || null, presets: (u && u.presets) || null });
    }

    if (req.method === "PUT") {
      const body = req.body && typeof req.body === "object" ? req.body : {};
      if (!Array.isArray(body.joined) || !Array.isArray(body.presets)) {
        return res.status(400).json({ error: "Send joined and presets as lists" });
      }
      const joined = [...new Set(body.joined.filter(x => typeof x === "string" && x.length <= 64))].slice(0, 200);
      const presets = body.presets
        .filter(p => p && typeof p === "object")
        .slice(0, 50)
        .map(p => ({ id: str(p.id, 32), name: str(p.name, 60), hit: str(p.hit, 40), dmg: str(p.dmg, 40) }));
      await users.updateOne({ email: user.email }, { $set: { joined, presets, updatedAt: new Date() } });
      return res.status(200).json({ ok: true });
    }

    res.setHeader("Allow", "GET, PUT");
    return res.status(405).json({ error: "Method not allowed" });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: "Database error" });
  }
};
