// lib/rulesets.js — converts rulesets between the shape index.html uses
// and the shape stored in MongoDB (the same shape seed.js writes).
//
//   index.html              MongoDB (rulesets collection)
//   ----------              -------------------------------
//   id                      _id
//   owner                   ownerName
//   desc                    description
//   base                    baseSystem
//   overrides {ruleId:text} overrides [{ ruleId, text }]
//   custom [{id,cat,...}]   customRules [{ ruleId, category, title, text }]
//   rulings [{id,q,a,rule}] rulings [{ rulingId, date, question, answer, ruleId }]
//   shareCode               inviteCode
//   access                  players
const { ObjectId } = require("mongodb");

const str = v => (typeof v === "string" ? v : "");
const arr = v => (Array.isArray(v) ? v : []);

// Seeded rulesets have ObjectId _ids; ones made in the app use string ids like "rs-ab12cd3".
function idFilter(id) {
  return ObjectId.isValid(id) && String(new ObjectId(id)) === id ? { _id: new ObjectId(id) } : { _id: id };
}

function toDoc(r) {
  const overrides = r.overrides && typeof r.overrides === "object" ? r.overrides : {};
  return {
    name: str(r.name),
    campaign: str(r.campaign),
    description: str(r.desc),
    baseSystem: str(r.base) || "D&D 5e (SRD)",
    ownerName: str(r.owner),
    overrides: Object.entries(overrides).map(([ruleId, text]) => ({ ruleId, text: str(text) })),
    customRules: arr(r.custom).map(c => ({ ruleId: str(c.id), category: str(c.cat), title: str(c.title), text: str(c.text) })),
    rulings: arr(r.rulings).map(x => ({ rulingId: str(x.id), date: str(x.date), question: str(x.q), answer: str(x.a), ruleId: x.rule || null })),
    inviteCode: typeof r.shareCode === "string" && r.shareCode ? r.shareCode : null,
    players: arr(r.access).filter(p => typeof p === "string"),
    cover: r.cover && typeof r.cover.src === "string" ? { src: r.cover.src, y: Number(r.cover.y) || 50 } : null,
  };
}

function toApp(d) {
  const overrides = {};
  arr(d.overrides).forEach(o => { if (o && o.ruleId) overrides[o.ruleId] = o.text; });
  return {
    id: String(d._id),
    owner: d.ownerName || "",
    name: d.name || "",
    campaign: d.campaign || "",
    desc: d.description || "",
    base: d.baseSystem || "D&D 5e (SRD)",
    overrides,
    custom: arr(d.customRules).map(c => ({ id: c.ruleId, cat: c.category, title: c.title, text: c.text })),
    rulings: arr(d.rulings).map(x => ({ id: x.rulingId, date: x.date, q: x.question, a: x.answer, rule: x.ruleId })),
    shareCode: d.inviteCode || null,
    access: arr(d.players),
    ...(d.cover ? { cover: d.cover } : {}),
  };
}

module.exports = { idFilter, toDoc, toApp };
