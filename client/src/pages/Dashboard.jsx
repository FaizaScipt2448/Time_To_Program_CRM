import { useEffect, useState } from "react";
import {
  ArrowUpRight,
  CalendarDays,
  CircleDollarSign,
  CreditCard,
  Layers3,
  Lightbulb,
  ListChecks,
  Plus,
  RefreshCw,
  Sparkles,
  Target,
  Trophy
} from "lucide-react";
import { api } from "../api.js";
import { useAuth } from "../context/AuthContext.jsx";
import LeadModal from "../components/LeadModal.jsx";

function Card({ children, className = "" }) {
  return <section className={`card ${className}`}>{children}</section>;
}

function CardTitle({ icon: Icon, title, subtitle }) {
  return (
    <div className="flex items-start gap-3">
      {Icon && <span className="soft-icon"><Icon size={20} /></span>}
      <div>
        <h3 className="card-title">{title}</h3>
        <p className="card-subtitle">{subtitle}</p>
      </div>
    </div>
  );
}

function fullCurrency(value = 0) {
  return `$${Math.round(value).toLocaleString("en-US")}`;
}

function compactCurrency(value = 0) {
  return `$${Intl.NumberFormat("en-US", { notation: "compact", maximumFractionDigits: 1 }).format(value)}`;
}

export default function Dashboard() {
  const { user } = useAuth();
  const [overview, setOverview] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [showLeadModal, setShowLeadModal] = useState(false);

  const [ai, setAi] = useState(null);
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState("");

  async function loadOverview() {
    try {
      const { data } = await api.get("/crm/overview");
      setOverview(data);
      setError("");
    } catch {
      setError("Couldn't load your dashboard. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadOverview();
  }, []);

  async function createLead(payload) {
    await api.post("/crm/leads", payload);
    await loadOverview();
  }

  async function analyzePipeline() {
    setAiLoading(true);
    setAiError("");
    try {
      const { data } = await api.post("/ai/pipeline-insight");
      setAi(data);
    } catch {
      setAiError("Couldn't generate insights right now. Please try again.");
    } finally {
      setAiLoading(false);
    }
  }

  if (loading) return <div className="loading-screen"><span className="spinner dark" /></div>;
  if (error || !overview) return <div className="error-banner">{error || "No data available."}</div>;

  const { metrics, stages, sources, topOpenDeals, topContacts, leadActivity, engagement } = overview;
  const maxStagePercent = Math.max(1, ...stages.map((s) => s.percent));
  const sourceTotal = sources.reduce((sum, s) => sum + s.count, 0);
  let gradientPos = 0;
  const donutGradient = sources
    .map((s) => {
      const start = gradientPos;
      gradientPos += sourceTotal ? (s.count / sourceTotal) * 360 : 0;
      return `${s.color} ${start}deg ${gradientPos}deg`;
    })
    .join(", ");
  const peakIndex = engagement.months.reduce((best, m, i, arr) => (m.count > arr[best].count ? i : best), 0);

  return (
    <div className="dashboard-page">
      {showLeadModal && <LeadModal onClose={() => setShowLeadModal(false)} onSubmit={createLead} />}
      <div className="page-heading">
        <h1>Welcome Back, <span>{user?.name || "Alex"}</span></h1>
        <div className="heading-actions">
          <button className="date-chip"><CalendarDays size={16} /> 01 Jan – {new Date().toLocaleDateString("en-US", { day: "2-digit", month: "short", year: "numeric" })}</button>
          <button className="primary-button small" onClick={() => setShowLeadModal(true)}><Plus size={18} /> Add New Lead</button>
        </div>
      </div>

      <div className="dashboard-grid">
        <div className="left-stack">
          <Card>
            <button className="corner-button"><ArrowUpRight size={18} /></button>
            <h3 className="card-title">Pipeline Goal</h3>
            <p className="card-subtitle">Total deal value</p>
            <div className="pipeline-card">
              <div className="flex items-center justify-between"><strong>TTP CRM</strong><CreditCard size={24} /></div>
              <span>Pipeline value</span>
              <b>{fullCurrency(metrics.pipelineValue)}</b>
              <div className="flex items-center justify-between"><span>•••• PIPELINE</span><span>LIVE</span></div>
            </div>
          </Card>
          <Card className="mini-stat">
            <span>Weekly Revenue</span>
            <b>{compactCurrency(metrics.weeklyRevenue)}</b>
            <em>↗ {engagement.growth}%</em>
          </Card>
          <Card className="conversion">
            <CardTitle icon={Target} title="Conversion" subtitle="Win rate" />
            <div><b>{metrics.conversionRate}%</b><em>↗ {(metrics.conversionRate / 10).toFixed(1)}%</em></div>
            <p>{metrics.totalLeads} leads · {metrics.openTasks} open tasks</p>
          </Card>
          <Card className="follow-card">
            <button className="corner-button"><ArrowUpRight size={18} /></button>
            <CardTitle icon={CalendarDays} title="Upcoming Follow-ups" subtitle="Don't let these slip" />
            {overview.followUps.filter((f) => f.status !== "Completed").slice(0, 4).map((item) => (
              <div className="follow-row" key={item.id || item._id}>
                <span>△</span>
                <p>{item.title}<small>{new Date(item.dueDate).toLocaleDateString("en-US", { day: "2-digit", month: "short", year: "numeric" })} · {item.relatedTo}</small></p>
                <b>{item.priority}</b>
              </div>
            ))}
            {overview.followUps.filter((f) => f.status !== "Completed").length === 0 && <p className="empty-state">All caught up 🎉</p>}
          </Card>
          <Card className="contacts-card">
            <button className="corner-button"><ArrowUpRight size={18} /></button>
            <h3 className="card-title">Top Contacts</h3>
            <p className="card-subtitle">Your key relationships</p>
            <div className="avatar-stack">
              {topContacts.map((c) => <span key={c.id} title={`${c.name} · ${c.company}`}>{c.initials}</span>)}
              <b>+{Math.max(metrics.totalLeads - topContacts.length, 0)}</b>
              <a>View all</a>
            </div>
          </Card>
        </div>

        <div className="center-stack">
          <Card className="engagement">
            <div className="flex items-start justify-between gap-4">
              <CardTitle icon={CreditCard} title="Pipeline Engagement" subtitle="New leads per month" />
              <div className="segmented"><button>Monthly</button><span>Annually</span></div>
            </div>
            <div className="bar-chart">
              {engagement.months.map((m, index) => (
                <div className={index === peakIndex ? "active" : ""} style={{ "--h": m.height }} key={m.month + index} title={`${m.count} new leads`}>
                  <span>{m.month}</span>
                </div>
              ))}
              <strong style={{ left: `${((peakIndex + 0.5) / engagement.months.length) * 100}%` }}>+{engagement.growth}%</strong>
            </div>
          </Card>
          <Card className="lead-table">
            <button className="corner-button"><ArrowUpRight size={18} /></button>
            <h3 className="card-title">Lead Activity</h3>
            <p className="card-subtitle">Recent lead movements</p>
            <div className="table-wrap">
              <table>
                <thead><tr><th>Name</th><th>Date</th><th>Time</th><th>Status</th><th>Value</th></tr></thead>
                <tbody>
                  {leadActivity.map((lead) => (
                    <tr key={lead.id}>
                      <td><span className="initial sky">{lead.initials}</span><div><b>{lead.name}</b><small>{lead.company}</small></div></td>
                      <td>{lead.date}</td><td>{lead.time}</td><td><i className={lead.status.toLowerCase()} />{lead.status}</td><td><b>{fullCurrency(lead.value)}</b></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
          <Card className="stage-card">
            <button className="corner-button"><ArrowUpRight size={18} /></button>
            <CardTitle icon={Layers3} title="Pipeline by Stage" subtitle="Deal value across each stage" />
            {stages.map((stage) => (
              <div className="stage-row" key={stage.name}>
                <p><span style={{ background: stage.color }} />{stage.name} · {stage.count}<b>{compactCurrency(stage.value)}</b></p>
                <em><i style={{ width: `${(stage.percent / maxStagePercent) * 100}%`, background: stage.color }} /></em>
              </div>
            ))}
          </Card>
        </div>

        <div className="right-stack">
          <Card className="revenue">
            <button className="corner-button"><ArrowUpRight size={18} /></button>
            <h3 className="card-title">Revenue Goal</h3>
            <p className="card-subtitle">Closed-won total</p>
            <span>Total Won</span>
            <b>{fullCurrency(metrics.revenueWon)}</b>
            <svg viewBox="0 0 260 96"><path d="M6 65 C38 33,65 48,88 56 C116 66,132 9,158 24 C184 39,179 69,206 70 L254 70" fill="none" stroke="#087fb8" strokeWidth="4" strokeLinecap="round" /></svg>
            <div><button className="primary-button small" onClick={() => setShowLeadModal(true)}><Plus size={17} /> Add Lead</button><button className="outline-button">Task</button></div>
          </Card>
          <Card className={`ai-card ${ai ? "has-result" : ""}`}>
            {ai && <button className="icon-btn refresh" onClick={analyzePipeline} disabled={aiLoading} aria-label="Regenerate"><RefreshCw size={16} className={aiLoading ? "animate-spin" : ""} /></button>}
            <CardTitle icon={Sparkles} title="AI Sales Insights" subtitle="Powered by Gemini" />

            {!ai && !aiLoading && (
              <>
                <p>Get an instant, data-driven read on your pipeline health and what to do next.</p>
                <button className="primary-button small" onClick={analyzePipeline}><Sparkles size={16} /> Analyze pipeline</button>
              </>
            )}

            {aiLoading && (
              <div className="ai-loading"><span className="spinner dark" />Analyzing your pipeline…</div>
            )}

            {aiError && <p className="modal-error">{aiError}</p>}

            {ai && !aiLoading && (
              <div className="ai-result">
                <div className="health-score-row"><span>Health Score</span><b>{ai.healthScore}/100</b></div>
                <div className="health-bar"><i style={{ width: `${ai.healthScore}%` }} /></div>
                <p className="ai-summary">{ai.summary}</p>
                <div className="ai-section">
                  <h4><Lightbulb size={16} /> Observations</h4>
                  <ul>{ai.observations.map((item, i) => <li key={i}>{item}</li>)}</ul>
                </div>
                <div className="ai-section">
                  <h4><ListChecks size={16} /> Recommendations</h4>
                  <ul>{ai.recommendations.map((item, i) => <li key={i}>{item}</li>)}</ul>
                </div>
              </div>
            )}
          </Card>
          <Card className="source-card">
            <CardTitle icon={CircleDollarSign} title="Leads by Source" subtitle="Where leads come from" />
            <div className="donut-layout">
              <div className="donut" style={{ background: `conic-gradient(${donutGradient})` }}><b>{sourceTotal}</b><span>leads</span></div>
              <ul>{sources.map((s) => <li key={s.name}><i style={{ background: s.color }} />{s.name}<b>{s.count}</b></li>)}</ul>
            </div>
          </Card>
          <Card className="deals-card">
            <button className="corner-button"><ArrowUpRight size={18} /></button>
            <CardTitle icon={Trophy} title="Top Open Deals" subtitle="Biggest active opportunities" />
            {topOpenDeals.map((deal, index) => (
              <div className="deal-row" key={deal.id}>
                <span>{index + 1}</span>
                <p>{deal.name}<small>{deal.company}</small></p>
                <b>{compactCurrency(deal.value)}<small>{deal.stage}</small></b>
              </div>
            ))}
          </Card>
        </div>
      </div>
    </div>
  );
}
