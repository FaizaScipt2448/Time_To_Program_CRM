const STAGE_ORDER = ["New", "Qualified", "Proposal", "Won", "Lost"];
const STAGE_COLORS = { New: "#15aee8", Qualified: "#8a47ec", Proposal: "#ff9700", Won: "#17aee8", Lost: "#f01755" };
const SOURCE_COLORS = { "Cold Outreach": "#16a8df", Event: "#36bee8", Social: "#066a9c", Website: "#8bdff7", Other: "#1286bf", Referral: "#b8ebfb" };

function idOf(item) {
  return item._id?.toString?.() || item.id;
}

function initialsOf(name = "") {
  return name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0].toUpperCase())
    .join("");
}

function formatDate(value) {
  if (!value) return "";
  return new Date(value).toLocaleDateString("en-US", { day: "2-digit", month: "short", year: "numeric" });
}

function formatTime(value) {
  if (!value) return "";
  return new Date(value).toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit", hour12: true });
}

function monthlyEngagement(leads) {
  const reference = leads.length
    ? new Date(Math.max(...leads.map((l) => new Date(l.createdAt).getTime())))
    : new Date();

  const months = [];
  for (let i = 5; i >= 0; i--) {
    const d = new Date(reference.getFullYear(), reference.getMonth() - i, 1);
    months.push({ key: `${d.getFullYear()}-${d.getMonth()}`, month: d.toLocaleDateString("en-US", { month: "short" }), count: 0 });
  }

  leads.forEach((lead) => {
    const d = new Date(lead.createdAt);
    const key = `${d.getFullYear()}-${d.getMonth()}`;
    const bucket = months.find((m) => m.key === key);
    if (bucket) bucket.count += 1;
  });

  const max = Math.max(1, ...months.map((m) => m.count));
  const growth = months.length >= 2 && months[months.length - 2].count
    ? Math.round(((months[months.length - 1].count - months[months.length - 2].count) / months[months.length - 2].count) * 1000) / 10
    : 0;

  return {
    months: months.map((m) => ({ month: m.month, count: m.count, height: Math.max(1, Math.round((m.count / max) * 12)) })),
    growth
  };
}

export function computeOverview(leads, followUps = []) {
  const totalValue = leads.reduce((sum, lead) => sum + Number(lead.value || 0), 0);
  const won = leads.filter((lead) => lead.status === "Won");
  const lost = leads.filter((lead) => lead.status === "Lost");
  const wonValue = won.reduce((sum, lead) => sum + Number(lead.value || 0), 0);
  const conversionRate = won.length + lost.length ? Math.round((won.length / (won.length + lost.length)) * 100) : 0;

  const weekAgo = Date.now() - 7 * 24 * 60 * 60 * 1000;
  const recentWonValue = won
    .filter((lead) => new Date(lead.updatedAt || lead.createdAt).getTime() >= weekAgo)
    .reduce((sum, lead) => sum + Number(lead.value || 0), 0);

  const stages = STAGE_ORDER.map((name) => {
    const inStage = leads.filter((lead) => lead.status === name);
    const value = inStage.reduce((sum, lead) => sum + Number(lead.value || 0), 0);
    return {
      name,
      count: inStage.length,
      value,
      percent: totalValue ? Math.round((value / totalValue) * 100) : 0,
      color: STAGE_COLORS[name]
    };
  });

  const sourceMap = new Map();
  leads.forEach((lead) => {
    const key = lead.source || "Other";
    sourceMap.set(key, (sourceMap.get(key) || 0) + 1);
  });
  const knownSources = Object.keys(SOURCE_COLORS)
    .filter((name) => sourceMap.has(name))
    .map((name) => ({ name, count: sourceMap.get(name), color: SOURCE_COLORS[name] }));
  const otherSources = [...sourceMap.entries()]
    .filter(([name]) => !SOURCE_COLORS[name])
    .map(([name, count]) => ({ name, count, color: "#94a3b8" }));
  const sources = [...knownSources, ...otherSources];

  const topOpenDeals = leads
    .filter((lead) => !["Won", "Lost"].includes(lead.status))
    .sort((a, b) => Number(b.value || 0) - Number(a.value || 0))
    .slice(0, 5)
    .map((lead) => ({ id: idOf(lead), name: lead.name, company: lead.company, value: lead.value, stage: lead.status }));

  const topContacts = [...leads]
    .sort((a, b) => new Date(b.updatedAt || b.createdAt) - new Date(a.updatedAt || a.createdAt))
    .filter((lead, index, arr) => arr.findIndex((x) => x.name === lead.name) === index)
    .slice(0, 4)
    .map((lead) => ({ id: idOf(lead), name: lead.name, company: lead.company, initials: initialsOf(lead.name) }));

  const leadActivity = [...leads]
    .sort((a, b) => new Date(b.updatedAt || b.createdAt) - new Date(a.updatedAt || a.createdAt))
    .slice(0, 6)
    .map((lead) => ({
      id: idOf(lead),
      name: lead.name,
      company: lead.company,
      status: lead.status,
      value: lead.value,
      initials: initialsOf(lead.name),
      date: formatDate(lead.updatedAt || lead.createdAt),
      time: formatTime(lead.updatedAt || lead.createdAt)
    }));

  const engagement = monthlyEngagement(leads);
  const openTasks = followUps.filter((task) => task.status !== "Completed").length;

  return {
    metrics: {
      pipelineValue: totalValue,
      revenueWon: wonValue,
      weeklyRevenue: recentWonValue || wonValue,
      conversionRate,
      totalLeads: leads.length,
      openTasks
    },
    stages,
    sources,
    topOpenDeals,
    topContacts,
    leadActivity,
    engagement
  };
}
