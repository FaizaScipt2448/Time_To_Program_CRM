import { Router } from "express";
import { requireAuth } from "../middleware/auth.js";
import Lead from "../models/Lead.js";
import FollowUp from "../models/FollowUp.js";
import Contact from "../models/Contact.js";
import Note from "../models/Note.js";
import { demoLeads, demoFollowUps, demoContacts, demoNotes, nextDemoId } from "../data/demo.js";
import { computeOverview } from "../utils/analytics.js";

const router = Router();
router.use(requireAuth);

const LEAD_FIELDS = ["name", "company", "email", "phone", "status", "priority", "source", "value", "notes", "nextFollowUp"];
const FOLLOWUP_FIELDS = ["title", "description", "relatedTo", "dueDate", "priority", "status"];
const CONTACT_FIELDS = ["name", "title", "company", "email", "phone", "tags", "favorite", "notes"];
const NOTE_FIELDS = ["content", "lead", "pinned"];

function pick(body = {}, fields) {
  const out = {};
  fields.forEach((field) => {
    if (body[field] !== undefined) out[field] = body[field];
  });
  if (out.value !== undefined) out.value = Number(out.value) || 0;
  return out;
}

function idOf(item) {
  return item._id?.toString?.() || item.id;
}

async function getUserData(user) {
  if (user.id === "demo") return { leads: demoLeads, followUps: demoFollowUps };
  const [leads, followUps] = await Promise.all([
    Lead.find({ owner: user.id }).sort({ updatedAt: -1 }).lean(),
    FollowUp.find({ owner: user.id }).sort({ dueDate: 1 }).lean()
  ]);
  return { leads, followUps };
}

function filterLeads(leads, query = {}) {
  const { search, status, priority, source, ids } = query;

  if (ids) {
    const idSet = new Set(String(ids).split(",").filter(Boolean));
    return leads.filter((lead) => idSet.has(idOf(lead)));
  }

  let list = leads;
  if (status) list = list.filter((lead) => lead.status === status);
  if (priority) list = list.filter((lead) => lead.priority === priority);
  if (source) list = list.filter((lead) => lead.source === source);
  if (search) {
    const q = String(search).toLowerCase();
    list = list.filter(
      (lead) =>
        lead.name?.toLowerCase().includes(q) ||
        lead.company?.toLowerCase().includes(q) ||
        (lead.email || "").toLowerCase().includes(q)
    );
  }
  return list;
}

function csvEscape(value) {
  const str = value === undefined || value === null ? "" : String(value);
  return /[",\n]/.test(str) ? `"${str.replace(/"/g, '""')}"` : str;
}

function toCsv(leads) {
  const headers = ["Name", "Company", "Email", "Phone", "Stage", "Priority", "Source", "Value", "Created", "Updated"];
  const rows = leads.map((lead) => [
    lead.name,
    lead.company,
    lead.email || "",
    lead.phone || "",
    lead.status,
    lead.priority || "",
    lead.source || "",
    Number(lead.value || 0),
    new Date(lead.createdAt).toISOString().slice(0, 10),
    new Date(lead.updatedAt || lead.createdAt).toISOString().slice(0, 10)
  ]);
  return [headers, ...rows].map((row) => row.map(csvEscape).join(",")).join("\n");
}

router.get("/overview", async (req, res) => {
  const { leads, followUps } = await getUserData(req.user);
  const overview = computeOverview(leads, followUps);
  res.json({ user: req.user, ...overview, followUps });
});

router.get("/leads", async (req, res) => {
  const { leads } = await getUserData(req.user);
  res.json({ leads: filterLeads(leads, req.query) });
});

router.get("/leads/export", async (req, res) => {
  const { leads } = await getUserData(req.user);
  const list = filterLeads(leads, req.query);
  const csv = toCsv(list);
  const filename = `leads-${new Date().toISOString().slice(0, 10)}.csv`;
  res.setHeader("Content-Type", "text/csv");
  res.setHeader("Content-Disposition", `attachment; filename="${filename}"`);
  res.send(csv);
});

router.post("/leads", async (req, res) => {
  const payload = pick(req.body, LEAD_FIELDS);
  if (!payload.name || !payload.company) return res.status(400).json({ message: "Name and company are required" });

  if (req.user.id === "demo") {
    const now = new Date().toISOString();
    const lead = {
      id: nextDemoId(),
      owner: "demo",
      email: "",
      phone: "",
      source: "Website",
      priority: "Medium",
      value: 0,
      notes: "",
      nextFollowUp: null,
      status: "New",
      ...payload,
      createdAt: now,
      updatedAt: now
    };
    demoLeads.unshift(lead);
    return res.status(201).json({ lead });
  }

  const lead = await Lead.create({ ...payload, owner: req.user.id });
  res.status(201).json({ lead });
});

router.post("/leads/bulk-delete", async (req, res) => {
  const ids = Array.isArray(req.body?.ids) ? req.body.ids : [];
  if (!ids.length) return res.status(400).json({ message: "No lead ids provided" });

  if (req.user.id === "demo") {
    const idSet = new Set(ids);
    const before = demoLeads.length;
    for (let i = demoLeads.length - 1; i >= 0; i--) {
      if (idSet.has(demoLeads[i].id)) demoLeads.splice(i, 1);
    }
    return res.json({ deleted: before - demoLeads.length });
  }

  const result = await Lead.deleteMany({ _id: { $in: ids }, owner: req.user.id });
  res.json({ deleted: result.deletedCount });
});

router.patch("/leads/:id", async (req, res) => {
  const payload = pick(req.body, LEAD_FIELDS);

  if (req.user.id === "demo") {
    const lead = demoLeads.find((item) => item.id === req.params.id);
    if (!lead) return res.status(404).json({ message: "Lead not found" });
    Object.assign(lead, payload, { updatedAt: new Date().toISOString() });
    return res.json({ lead });
  }

  const lead = await Lead.findOneAndUpdate({ _id: req.params.id, owner: req.user.id }, payload, { new: true });
  if (!lead) return res.status(404).json({ message: "Lead not found" });
  res.json({ lead });
});

router.delete("/leads/:id", async (req, res) => {
  if (req.user.id === "demo") {
    const index = demoLeads.findIndex((item) => item.id === req.params.id);
    if (index === -1) return res.status(404).json({ message: "Lead not found" });
    demoLeads.splice(index, 1);
    return res.status(204).end();
  }

  const result = await Lead.findOneAndDelete({ _id: req.params.id, owner: req.user.id });
  if (!result) return res.status(404).json({ message: "Lead not found" });
  res.status(204).end();
});

router.get("/followups", async (req, res) => {
  const { followUps } = await getUserData(req.user);
  res.json({ followUps });
});

router.post("/followups", async (req, res) => {
  const payload = pick(req.body, FOLLOWUP_FIELDS);
  if (!payload.title) return res.status(400).json({ message: "Title is required" });

  if (req.user.id === "demo") {
    const now = new Date().toISOString();
    const task = { id: nextDemoId(), owner: "demo", description: "", relatedTo: "", priority: "Medium", status: "Pending", ...payload, createdAt: now, updatedAt: now };
    demoFollowUps.unshift(task);
    return res.status(201).json({ followUp: task });
  }

  const followUp = await FollowUp.create({ ...payload, owner: req.user.id });
  res.status(201).json({ followUp });
});

router.patch("/followups/:id", async (req, res) => {
  const payload = pick(req.body, FOLLOWUP_FIELDS);

  if (req.user.id === "demo") {
    const task = demoFollowUps.find((item) => item.id === req.params.id);
    if (!task) return res.status(404).json({ message: "Task not found" });
    Object.assign(task, payload, { updatedAt: new Date().toISOString() });
    return res.json({ followUp: task });
  }

  const followUp = await FollowUp.findOneAndUpdate({ _id: req.params.id, owner: req.user.id }, payload, { new: true });
  if (!followUp) return res.status(404).json({ message: "Task not found" });
  res.json({ followUp });
});

router.delete("/followups/:id", async (req, res) => {
  if (req.user.id === "demo") {
    const index = demoFollowUps.findIndex((item) => item.id === req.params.id);
    if (index === -1) return res.status(404).json({ message: "Task not found" });
    demoFollowUps.splice(index, 1);
    return res.status(204).end();
  }

  const result = await FollowUp.findOneAndDelete({ _id: req.params.id, owner: req.user.id });
  if (!result) return res.status(404).json({ message: "Task not found" });
  res.status(204).end();
});

router.get("/contacts", async (req, res) => {
  if (req.user.id === "demo") return res.json({ contacts: demoContacts });
  const contacts = await Contact.find({ owner: req.user.id }).sort({ createdAt: -1 }).lean();
  res.json({ contacts });
});

router.post("/contacts", async (req, res) => {
  const payload = pick(req.body, CONTACT_FIELDS);
  if (!payload.name || !payload.company) return res.status(400).json({ message: "Name and company are required" });

  if (req.user.id === "demo") {
    const now = new Date().toISOString();
    const contact = {
      id: nextDemoId(),
      owner: "demo",
      title: "",
      email: "",
      phone: "",
      tags: [],
      favorite: false,
      notes: "",
      ...payload,
      createdAt: now,
      updatedAt: now
    };
    demoContacts.unshift(contact);
    return res.status(201).json({ contact });
  }

  const contact = await Contact.create({ ...payload, owner: req.user.id });
  res.status(201).json({ contact });
});

router.patch("/contacts/:id", async (req, res) => {
  const payload = pick(req.body, CONTACT_FIELDS);

  if (req.user.id === "demo") {
    const contact = demoContacts.find((item) => item.id === req.params.id);
    if (!contact) return res.status(404).json({ message: "Contact not found" });
    Object.assign(contact, payload, { updatedAt: new Date().toISOString() });
    return res.json({ contact });
  }

  const contact = await Contact.findOneAndUpdate({ _id: req.params.id, owner: req.user.id }, payload, { new: true });
  if (!contact) return res.status(404).json({ message: "Contact not found" });
  res.json({ contact });
});

router.delete("/contacts/:id", async (req, res) => {
  if (req.user.id === "demo") {
    const index = demoContacts.findIndex((item) => item.id === req.params.id);
    if (index === -1) return res.status(404).json({ message: "Contact not found" });
    demoContacts.splice(index, 1);
    return res.status(204).end();
  }

  const result = await Contact.findOneAndDelete({ _id: req.params.id, owner: req.user.id });
  if (!result) return res.status(404).json({ message: "Contact not found" });
  res.status(204).end();
});

function attachLead(note, leads) {
  const lead = note.lead ? leads.find((item) => idOf(item) === String(note.lead)) : null;
  return { ...note, lead: lead ? { id: idOf(lead), name: lead.name, company: lead.company } : null };
}

router.get("/notes", async (req, res) => {
  if (req.user.id === "demo") {
    const notes = demoNotes.map((note) => attachLead(note, demoLeads)).sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
    return res.json({ notes });
  }
  const [notes, leads] = await Promise.all([
    Note.find({ owner: req.user.id }).sort({ createdAt: -1 }).lean(),
    Lead.find({ owner: req.user.id }).lean()
  ]);
  res.json({ notes: notes.map((note) => attachLead(note, leads)) });
});

router.post("/notes", async (req, res) => {
  const payload = pick(req.body, NOTE_FIELDS);
  if (!payload.content?.trim()) return res.status(400).json({ message: "Note content is required" });
  payload.lead = payload.lead || null;

  if (req.user.id === "demo") {
    const now = new Date().toISOString();
    const note = { id: nextDemoId(), owner: "demo", pinned: false, ...payload, createdAt: now, updatedAt: now };
    demoNotes.unshift(note);
    return res.status(201).json({ note: attachLead(note, demoLeads) });
  }

  const note = await Note.create({ ...payload, owner: req.user.id });
  const leads = await Lead.find({ owner: req.user.id }).lean();
  res.status(201).json({ note: attachLead(note.toObject(), leads) });
});

router.patch("/notes/:id", async (req, res) => {
  const payload = pick(req.body, NOTE_FIELDS);

  if (req.user.id === "demo") {
    const note = demoNotes.find((item) => item.id === req.params.id);
    if (!note) return res.status(404).json({ message: "Note not found" });
    Object.assign(note, payload, { updatedAt: new Date().toISOString() });
    return res.json({ note: attachLead(note, demoLeads) });
  }

  const note = await Note.findOneAndUpdate({ _id: req.params.id, owner: req.user.id }, payload, { new: true }).lean();
  if (!note) return res.status(404).json({ message: "Note not found" });
  const leads = await Lead.find({ owner: req.user.id }).lean();
  res.json({ note: attachLead(note, leads) });
});

router.delete("/notes/:id", async (req, res) => {
  if (req.user.id === "demo") {
    const index = demoNotes.findIndex((item) => item.id === req.params.id);
    if (index === -1) return res.status(404).json({ message: "Note not found" });
    demoNotes.splice(index, 1);
    return res.status(204).end();
  }

  const result = await Note.findOneAndDelete({ _id: req.params.id, owner: req.user.id });
  if (!result) return res.status(404).json({ message: "Note not found" });
  res.status(204).end();
});

export default router;
