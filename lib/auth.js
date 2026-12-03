// lib/auth.js — password hashing and login sessions, using only Node's built-in crypto.
//
// Passwords: never stored as typed. Each one gets its own random salt and is run through
// scrypt, a deliberately slow hash, so a stolen database can't be turned back into passwords.
// Stored as "scrypt$<salt>$<hash>".
//
// Sessions: logging in creates a random token. The browser keeps the token; the database
// keeps only a SHA-256 of it in the `sessions` collection, which expires after 30 days.
const crypto = require("crypto");
const { promisify } = require("util");
const scrypt = promisify(crypto.scrypt);

const SESSION_DAYS = 30;
const sha256 = s => crypto.createHash("sha256").update(s).digest("hex");

async function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString("hex");
  const hash = await scrypt(password, salt, 64);
  return `scrypt$${salt}$${hash.toString("hex")}`;
}

async function checkPassword(password, stored) {
  const [kind, salt, hex] = String(stored || "").split("$");
  if (kind !== "scrypt" || !salt || !hex) return false;
  const expected = Buffer.from(hex, "hex");
  const actual = await scrypt(password, salt, expected.length);
  return crypto.timingSafeEqual(actual, expected);
}

let indexesReady = false;
async function ensureIndexes(db) {
  if (indexesReady) return;
  await db.collection("users").createIndex({ email: 1 }, { unique: true });
  await db.collection("sessions").createIndex({ tokenHash: 1 }, { unique: true });
  await db.collection("sessions").createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 });
  indexesReady = true;
}

async function createSession(db, user) {
  const token = crypto.randomBytes(32).toString("hex");
  await db.collection("sessions").insertOne({
    tokenHash: sha256(token),
    userId: user._id,
    email: user.email,
    name: user.name,
    createdAt: new Date(),
    expiresAt: new Date(Date.now() + SESSION_DAYS * 864e5),
  });
  return token;
}

function tokenFrom(req) {
  const h = (req.headers && (req.headers.authorization || req.headers.Authorization)) || "";
  const m = /^Bearer ([0-9a-f]{64})$/.exec(h);
  return m ? m[1] : null;
}

// Returns { email, name } for a valid session, or null.
async function currentUser(db, req) {
  const token = tokenFrom(req);
  if (!token) return null;
  const s = await db.collection("sessions").findOne({ tokenHash: sha256(token), expiresAt: { $gt: new Date() } });
  return s ? { email: s.email, name: s.name } : null;
}

async function endSession(db, req) {
  const token = tokenFrom(req);
  if (token) await db.collection("sessions").deleteOne({ tokenHash: sha256(token) });
}

module.exports = { hashPassword, checkPassword, ensureIndexes, createSession, currentUser, endSession };
