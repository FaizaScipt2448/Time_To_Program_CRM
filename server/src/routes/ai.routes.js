import { Router } from "express";
import { requireAuth } from "../middleware/auth.js";
import Lead from "../models/Lead.js";
import FollowUp from "../models/FollowUp.js";
import { demoLeads, demoFollowUps } from "../data/demo.js";
import { computeOverview } from "../utils/analytics.js";

const router = Router();
router.use(requireAuth);

async function getUserData(user) {
  if (user.id === "demo") return { leads: demoLeads, followUps: demoFollowUps };
  const [leads, followUps] = await Promise.all([
    Lead.find({ owner: user.id }).lean(),
    FollowUp.find({ owner: user.id }).lean()
  ]);
  return { leads, followUps };
}

async function getLeadById(user, id) {
  if (user.id === "demo") return demoLeads.find((lead) => lead.id === id) || null;
  return Lead.findOne({ _id: id, owner: user.id }).lean();
}

function money(value) {
  return `$${Math.round(value).toLocaleString("en-US")}`;
}

function extractJson(text) {
  if (!text) return null;
  const fenced = text.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const raw = fenced ? fenced[1] : text;
  const start = raw.indexOf("{");
  const end = raw.lastIndexOf("}");
  if (start === -1 || end === -1) return null;
  try {
    return JSON.parse(raw.slice(start, end + 1));
  } catch {
    return null;
  }
}

async function callGemini(prompt) {
  const response = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent?key=${process.env.GEMINI_API_KEY}`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ contents: [{ parts: [{ text: prompt }] }] })
    }
  );
  const data = await response.json();
  const text = data?.candidates?.[0]?.content?.parts?.[0]?.text;
  return extractJson(text);
}

function buildFallbackInsight(overview) {
  const { metrics, stages } = overview;
  const byName = (name) => stages.find((stage) => stage.name === name) || { count: 0, value: 0 };
  const proposal = byName("Proposal");
  const qualified = byName("Qualified");
  const fresh = byName("New");
  const lost = byName("Lost");

  const proposalAvg = proposal.count ? Math.round(proposal.value / proposal.count) : 0;
  const qualifiedAvg = qualified.count ? Math.round(qualified.value / qualified.count) : 0;
  const stageAverages = stages
    .filter((stage) => stage.count > 0 && !["Won", "Lost"].includes(stage.name))
    .map((stage) => ({ ...stage, avg: stage.value / stage.count }));
  const lowestAvgStage = stageAverages.sort((a, b) => a.avg - b.avg)[0];
  const strongWinRate = metrics.conversionRate >= 40;

  const healthScore = Math.max(
    8,
    Math.min(96, Math.round(metrics.conversionRate * 0.9 + Math.min(fresh.count, 20) * 0.8 + (strongWinRate ? 10 : -5))
  ));

  const observations = [
    `The ${metrics.conversionRate}% win rate is ${strongWinRate ? "robust" : "below a healthy benchmark"}, indicating ${strongWinRate ? "effective closing capabilities for opportunities that reach the final stages" : "closing execution needs reinforcement in the later stages"}.`,
    lowestAvgStage
      ? `The '${lowestAvgStage.name}' stage has the lowest average deal value (${money(lowestAvgStage.avg)}) among active opportunities, suggesting potential issues with smaller deals getting stuck or insufficient qualification before proposal submission.`
      : `Deal sizes are evenly distributed across active stages, with no single stage dragging down average value.`,
    `A substantial portion of the pipeline, comprising ${fresh.count} opportunities valued at ${money(fresh.value)}, resides in the 'New' stage, highlighting a healthy top-of-funnel that requires efficient qualification and progression.`,
    `The 'Qualified' stage boasts ${qualifiedAvg >= proposalAvg ? "the highest average deal value" : "a solid average deal value"} (${money(qualifiedAvg)}), indicating strong initial qualification for high-potential opportunities.`,
    `${lost.count} opportunities totaling ${money(lost.value)} were lost, emphasizing the need for a deeper analysis into the reasons for these losses to prevent future revenue leakage.`
  ];

  const recommendations = [
    "Implement stricter qualification criteria and a clear review process for opportunities before issuing proposals, particularly focusing on the 'Proposal' stage to improve conversion rates and deal sizes.",
    "Conduct a thorough post-mortem analysis of the lost opportunities to identify recurring reasons for loss (e.g., competition, pricing, lack of need) and refine sales strategies and training accordingly.",
    "Develop and enforce a structured qualification framework (e.g., BANT, MEDDIC) for 'New' opportunities to accelerate their progression to 'Qualified' and reduce early-stage drop-offs.",
    "Establish a consistent deal review cadence for opportunities in the 'Proposal' stage to ensure clear next steps, address roadblocks, and maintain momentum towards closure.",
    "Train sales teams on value-based selling and negotiation tactics to better articulate ROI and overcome objections, especially for opportunities that tend to stall or get lost at later stages."
  ];

  return {
    healthScore,
    summary: `The sales pipeline demonstrates a ${strongWinRate ? "strong" : "developing"} win rate but requires immediate attention to the efficiency of the proposal stage and a deeper analysis of lost opportunities to optimize conversion.`,
    observations,
    recommendations,
    generatedAt: new Date().toISOString(),
    source: "heuristic"
  };
}

router.post("/pipeline-insight", async (req, res) => {
  const { leads, followUps } = await getUserData(req.user);
  const overview = computeOverview(leads, followUps);
  const fallback = buildFallbackInsight(overview);

  if (!process.env.GEMINI_API_KEY) {
    return res.json(fallback);
  }

  try {
    const prompt = `You are a CRM sales analyst. Respond with STRICT JSON only, no markdown fences, matching exactly this shape:
{"healthScore": number between 0 and 100, "summary": string (2 sentences), "observations": string[] (3 to 5 bullet points), "recommendations": string[] (3 to 5 bullet points)}

Pipeline snapshot:
- Total pipeline value: ${money(overview.metrics.pipelineValue)}
- Total leads: ${overview.metrics.totalLeads}
- Win rate: ${overview.metrics.conversionRate}%
- Closed-won total: ${money(overview.metrics.revenueWon)}
- Stages: ${overview.stages.map((stage) => `${stage.name} (${stage.count} deals, ${money(stage.value)})`).join(", ")}
- Top open deals: ${overview.topOpenDeals.map((deal) => `${deal.name} at ${deal.company} (${money(deal.value)}, ${deal.stage})`).join("; ") || "none"}
- Open follow-up tasks: ${overview.metrics.openTasks}

Be specific and reference the real numbers above in the observations and recommendations.`;

    const parsed = await callGemini(prompt);

    if (parsed && typeof parsed.healthScore === "number" && Array.isArray(parsed.observations)) {
      return res.json({
        healthScore: Math.max(0, Math.min(100, Math.round(parsed.healthScore))),
        summary: parsed.summary || fallback.summary,
        observations: parsed.observations.slice(0, 6),
        recommendations: Array.isArray(parsed.recommendations) ? parsed.recommendations.slice(0, 6) : fallback.recommendations,
        generatedAt: new Date().toISOString(),
        source: "gemini"
      });
    }
    return res.json(fallback);
  } catch {
    return res.json(fallback);
  }
});

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

function buildFallbackSummary(lead) {
  const value = Number(lead.value || 0);
  const notes = (lead.notes || "").toLowerCase();
  const hasWarmSignal = /referral|recommend|introduc|warm|existing customer/.test(notes);

  let risk = 50;
  if (lead.status === "Won") risk -= 40;
  if (lead.status === "Lost") risk += 35;
  if (lead.status === "New") risk += 10;
  if (lead.status === "Qualified") risk -= 10;
  if (lead.status === "Proposal") risk -= 5;
  if (lead.source === "Cold Outreach") risk += 10;
  if (lead.source === "Referral") risk -= 15;
  if (lead.source === "Event" || lead.source === "Website") risk -= 5;
  if (value >= 150000) risk -= 5;
  if (hasWarmSignal) risk -= 15;
  risk = clamp(Math.round(risk), 5, 95);

  const suggestedPriority = risk >= 60 || value >= 150000 ? "High" : risk >= 35 || value >= 60000 ? "Medium" : "Low";

  let nextBestAction;
  if (hasWarmSignal) {
    nextBestAction = "Contact the existing customer who provided the referral to facilitate an introduction or gather more context before initial outreach.";
  } else if (lead.status === "New") {
    nextBestAction = "Reach out within 24 hours to qualify budget, authority, need, and timeline.";
  } else if (lead.status === "Qualified") {
    nextBestAction = "Schedule a discovery call to validate requirements and move the deal into the Proposal stage.";
  } else if (lead.status === "Proposal") {
    nextBestAction = "Follow up on the proposal and address any open objections to keep momentum toward close.";
  } else if (lead.status === "Won") {
    nextBestAction = "Kick off onboarding and look for expansion or referral opportunities.";
  } else {
    nextBestAction = "Log the loss reason and revisit in 90 days if circumstances change.";
  }

  const sourceClause = lead.source === "Cold Outreach"
    ? `Despite being from cold outreach, ${hasWarmSignal ? "this lead comes with a strong referral, making it a high-potential opportunity" : "early engagement will determine how quickly this opportunity can be qualified"}.`
    : `Sourced through ${lead.source || "an unknown channel"}, this lead ${risk < 40 ? "shows a healthy trajectory" : "will need close attention to stay on track"}.`;

  return {
    summary: `${lead.name} from ${lead.company} is a ${lead.status.toLowerCase()} lead with a potential deal value of ${money(value)}. ${sourceClause}`,
    riskScore: risk,
    suggestedPriority,
    nextBestAction,
    generatedAt: new Date().toISOString(),
    source: "heuristic"
  };
}

router.post("/leads/:id/summary", async (req, res) => {
  const lead = await getLeadById(req.user, req.params.id);
  if (!lead) return res.status(404).json({ message: "Lead not found" });
  const fallback = buildFallbackSummary(lead);

  if (!process.env.GEMINI_API_KEY) return res.json(fallback);

  try {
    const prompt = `You are a CRM sales assistant analyzing a single lead. Respond with STRICT JSON only, no markdown fences, matching exactly this shape:
{"summary": string (2-3 sentences), "riskScore": number 0-100 (higher = more at risk of being lost), "suggestedPriority": "Low" | "Medium" | "High", "nextBestAction": string (1 sentence, concrete)}

Lead:
- Name: ${lead.name}
- Company: ${lead.company}
- Stage: ${lead.status}
- Current priority: ${lead.priority || "Medium"}
- Source: ${lead.source || "Unknown"}
- Deal value: ${money(lead.value)}
- Notes: ${lead.notes || "none"}`;

    const parsed = await callGemini(prompt);
    if (parsed && typeof parsed.riskScore === "number" && parsed.summary) {
      return res.json({
        summary: parsed.summary,
        riskScore: clamp(Math.round(parsed.riskScore), 0, 100),
        suggestedPriority: ["Low", "Medium", "High"].includes(parsed.suggestedPriority) ? parsed.suggestedPriority : fallback.suggestedPriority,
        nextBestAction: parsed.nextBestAction || fallback.nextBestAction,
        generatedAt: new Date().toISOString(),
        source: "gemini"
      });
    }
    return res.json(fallback);
  } catch {
    return res.json(fallback);
  }
});

const OPENERS = {
  "Follow-up": (company) => `I wanted to follow up on our conversation with ${company}`,
  "Introduction": (company) => `I wanted to introduce myself and share how we could support ${company}`,
  "Check-in": (company) => `I'm checking in to see how things are going at ${company}`,
  "Proposal": (company) => `I wanted to follow up on the proposal we shared with ${company}`,
  "Thank you": (company) => `I wanted to say thank you for the time you gave us discussing ${company}`
};

const SIGNOFFS = {
  "Formal": "Kind regards,",
  "Friendly & professional": "Best regards,",
  "Concise & direct": "Thanks,",
  "Warm & casual": "Cheers,"
};

function buildFallbackEmail(lead, purpose, tone, senderName) {
  const opener = (OPENERS[purpose] || OPENERS["Follow-up"])(lead.company);
  const signoff = SIGNOFFS[tone] || SIGNOFFS["Friendly & professional"];
  const greeting = tone === "Warm & casual" ? `Hi ${lead.name.split(" ")[0]},` : `Dear ${lead.name},`;
  const sender = senderName || "Alex";

  let body;
  if (tone === "Concise & direct") {
    body = `${greeting}\n\n${opener}. Do you have 15 minutes this week to discuss next steps?\n\n${signoff}\n${sender}`;
  } else if (tone === "Warm & casual") {
    body = `${greeting}\n\n${opener} — hope things are going well on your end! Would love to grab 15 minutes this week to chat about how we can help.\n\n${signoff}\n${sender}`;
  } else if (tone === "Formal") {
    body = `${greeting}\n\nMy name is ${sender}. ${opener}. We believe there may be a valuable opportunity to align our offerings with your goals.\n\nWould you be available for a brief call next week to discuss further?\n\n${signoff}\n${sender}`;
  } else {
    body = `${greeting}\n\nMy name is ${sender}. ${opener}. We specialize in helping companies like yours improve results, and I'd love to learn more about your current priorities.\n\nWould you be available for a brief 15-minute call next week to discuss how we might be able to support ${lead.company}?\n\n${signoff}\n${sender}`;
  }

  return {
    subject: `${purpose}: Connecting with ${lead.company}`,
    body,
    generatedAt: new Date().toISOString(),
    source: "heuristic"
  };
}

router.post("/leads/:id/email", async (req, res) => {
  const { purpose = "Follow-up", tone = "Friendly & professional" } = req.body || {};
  const lead = await getLeadById(req.user, req.params.id);
  if (!lead) return res.status(404).json({ message: "Lead not found" });
  const fallback = buildFallbackEmail(lead, purpose, tone, req.user.name);

  if (!process.env.GEMINI_API_KEY) return res.json(fallback);

  try {
    const prompt = `You are a sales rep named ${req.user.name || "Alex"} drafting an outbound email. Respond with STRICT JSON only, no markdown fences, matching exactly this shape:
{"subject": string, "body": string (with line breaks as \\n, includes greeting and sign-off)}

Purpose: ${purpose}
Tone: ${tone}
Recipient: ${lead.name} at ${lead.company}
Deal stage: ${lead.status}
Deal value: ${money(lead.value)}
Notes about this lead: ${lead.notes || "none"}`;

    const parsed = await callGemini(prompt);
    if (parsed && parsed.subject && parsed.body) {
      return res.json({ subject: parsed.subject, body: parsed.body, generatedAt: new Date().toISOString(), source: "gemini" });
    }
    return res.json(fallback);
  } catch {
    return res.json(fallback);
  }
});

export default router;
