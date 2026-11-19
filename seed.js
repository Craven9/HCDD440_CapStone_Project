// seed.js — loads Rulebook's starting data into MongoDB.
// Run with:  node seed.js
// Safe to run more than once: it replaces the official rules and conditions,
// and updates the sample campaign instead of making a duplicate.

require("dotenv").config();
const { MongoClient } = require("mongodb");
const data = require("./seed-data.json");

const client = new MongoClient(process.env.MONGODB_URI);

async function seed() {
  try {
    await client.connect();
    const db = client.db("rulebook");
    console.log("Connected to MongoDB");

    // 1. Official D&D 5e rules (the base every ruleset starts from)
    const rules = db.collection("officialRules");
    await rules.deleteMany({});
    await rules.insertMany(data.officialRules);
    console.log(`Added ${data.officialRules.length} official rules`);

    // 2. Conditions (blinded, grappled, prone, ...)
    const conditions = db.collection("conditions");
    await conditions.deleteMany({});
    await conditions.insertMany(data.conditions);
    console.log(`Added ${data.conditions.length} conditions`);

    // 3. Common terms (plain-English definitions: AC, DC, saving throw, ...)
    const terms = db.collection("terms");
    await terms.deleteMany({});
    await terms.insertMany(data.terms);
    console.log(`Added ${data.terms.length} terms`);

    // 4. Sample campaign (invite code EMBER1)
    const rulesets = db.collection("rulesets");
    for (const ruleset of data.sampleRulesets) {
      await rulesets.updateOne(
        { inviteCode: ruleset.inviteCode },
        { $set: { ...ruleset, updatedAt: new Date() }, $setOnInsert: { createdAt: new Date() } },
        { upsert: true }
      );
      console.log(`Added sample campaign "${ruleset.campaign}" (invite code ${ruleset.inviteCode})`);
    }

    // 5. Indexes: no two rulesets can share an invite code, no two users can share an email
    await rulesets.createIndex(
      { inviteCode: 1 },
      { unique: true, partialFilterExpression: { inviteCode: { $type: "string" } } }
    );
    await db.collection("users").createIndex({ email: 1 }, { unique: true });
    console.log("Created indexes for invite codes and user emails");

    console.log("Done! Open Browse Collections in Atlas to see your data.");
  } catch (err) {
    console.error("Seeding failed:", err.message);
  } finally {
    await client.close();
  }
}

seed();
