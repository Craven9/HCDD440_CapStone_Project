// api/auth.js — Vercel serverless function at /api/auth
//
//   POST { action: "signup", email, password, name } → { token, user }
//   POST { action: "login",  email, password }       → { token, user }
//   POST { action: "demo" }                           → { token, user } for the shared Demo GM
//   POST { action: "logout" } with Authorization: Bearer <token>
//
// Users are stored in the `users` collection as { email, name, passwordHash, createdAt }.
const getDb = require("../lib/db");
const { hashPassword, checkPassword, ensureIndexes, createSession, endSession } = require("../lib/auth");

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const DEMO = { email: "demo@rulebook.app", name: "Demo GM" };

module.exports = async (req, res) => {
  res.setHeader("Cache-Control", "no-store");
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).json({ error: "Method not allowed" });
  }
  try {
    const db = await getDb();
    await ensureIndexes(db);
    const users = db.collection("users");
    const body = req.body && typeof req.body === "object" ? req.body : {};
    const email = String(body.email || "").trim().toLowerCase();
    const password = String(body.password || "");

    if (body.action === "signup") {
      const name = String(body.name || "").trim().slice(0, 60);
      if (!EMAIL_RE.test(email)) return res.status(400).json({ error: "Enter a valid email address." });
      if (password.length < 6) return res.status(400).json({ error: "Use a password of at least 6 characters." });
      if (password.length > 200) return res.status(400).json({ error: "That password is too long." });
      if (!name) return res.status(400).json({ error: "Enter a display name." });
      const user = { email, name, passwordHash: await hashPassword(password), createdAt: new Date() };
      try {
        const r = await users.insertOne(user);
        user._id = r.insertedId;
      } catch (err) {
        if (err && err.code === 11000) return res.status(409).json({ error: "An account already uses that email. Log in instead." });
        throw err;
      }
      return res.status(201).json({ token: await createSession(db, user), user: { email, name } });
    }

    if (body.action === "login") {
      const user = await users.findOne({ email });
      // Same message whether the email or the password is wrong, so the form
      // doesn't reveal which emails have accounts.
      if (!user || !(await checkPassword(password, user.passwordHash))) {
        return res.status(401).json({ error: "That email and password don't match an account." });
      }
      return res.status(200).json({ token: await createSession(db, user), user: { email: user.email, name: user.name } });
    }

    if (body.action === "demo") {
      await users.updateOne(
        { email: DEMO.email },
        { $setOnInsert: { ...DEMO, passwordHash: null, createdAt: new Date() } },
        { upsert: true }
      );
      const user = await users.findOne({ email: DEMO.email });
      return res.status(200).json({ token: await createSession(db, user), user: DEMO });
    }

    if (body.action === "logout") {
      await endSession(db, req);
      return res.status(200).json({ ok: true });
    }

    return res.status(400).json({ error: "Unknown action" });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: "Something went wrong on the server. Try again." });
  }
};
