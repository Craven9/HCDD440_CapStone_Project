// lib/db.js — one shared MongoDB connection for the Vercel API functions.
// Vercel reuses a warm function between requests, so we keep the client on
// `global` instead of opening a new connection every time.
const { MongoClient } = require("mongodb");

let cached = global._rulebookMongo || (global._rulebookMongo = { promise: null });

async function getDb() {
  if (!process.env.MONGODB_URI) throw new Error("MONGODB_URI is not set");
  if (!cached.promise) {
    const client = new MongoClient(process.env.MONGODB_URI, { serverSelectionTimeoutMS: 8000 });
    cached.promise = client.connect().catch(err => {
      cached.promise = null; // let the next request try again
      throw err;
    });
  }
  const client = await cached.promise;
  return client.db("rulebook");
}

module.exports = getDb;
