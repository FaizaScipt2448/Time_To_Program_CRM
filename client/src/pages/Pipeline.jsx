import { useEffect, useMemo, useState } from "react";
import { Building2, CircleDollarSign, GripVertical, Layers3, Sparkles, Target, Trash2, Trophy } from "lucide-react";
import { api } from "../api.js";
import LeadModal from "../components/LeadModal.jsx";

const COLUMNS = ["New", "Qualified", "Proposal", "Won", "Lost"];
const STAGE_COLORS = { New: "#15aee8", Qualified: "#8a47ec", Proposal: "#ff9700", Won: "#17aee8", Lost: "#f01755" };
const AVATAR_COLORS = ["sky", "amber", "violet", "rose", "cyan", "emerald"];

function idOf(lead) {
  return lead._id || lead.id;
}

function initialsOf(name = "") {
  return name.split(" ").filter(Boolean).slice(0, 2).map((p) => p[0].toUpperCase()).join("");
}

function colorFor(id = "") {
  let hash = 0;
  for (let i = 0; i < id.length; i++) hash = (hash * 31 + id.charCodeAt(i)) >>> 0;
  return AVATAR_COLORS[hash % AVATAR_COLORS.length];
}

function compactCurrency(value = 0) {
  return `$${Intl.NumberFormat("en-US", { notation: "compact", maximumFractionDigits: 1 }).format(value)}`;
}

export default function Pipeline() {
  const [leads, setLeads] = useState([]);
  const [dragId, setDragId] = useState(null);
  const [dragOverColumn, setDragOverColumn] = useState(null);
  const [showModal, setShowModal] = useState(false);
  const [suggestions, setSuggestions] = useState({});
  const [suggestingId, setSuggestingId] = useState(null);

  async function load() {
    const { data } = await api.get("/crm/leads");
    setLeads(data.leads);
  }

  useEffect(() => {
    load();
  }, []);

  const grouped = useMemo(() => {
    const map = Object.fromEntries(COLUMNS.map((c) => [c, []]));
    leads.forEach((lead) => map[lead.status]?.push(lead));
    return map;
  }, [leads]);

  const columnTotals = useMemo(() => {
    const totals = {};
    COLUMNS.forEach((c) => {
      totals[c] = grouped[c].reduce((sum, lead) => sum + Number(lead.value || 0), 0);
    });
    return totals;
  }, [grouped]);

  const stats = useMemo(() => {
    const totalValue = leads.reduce((sum, l) => sum + Number(l.value || 0), 0);
    const won = leads.filter((l) => l.status === "Won");
    const lost = leads.filter((l) => l.status === "Lost");
    const wonValue = won.reduce((sum, l) => sum + Number(l.value || 0), 0);
    const openDeals = leads.filter((l) => !["Won", "Lost"].includes(l.status)).length;
    const winRate = won.length + lost.length ? Math.round((won.length / (won.length + lost.length)) * 100) : 0;
    return { totalValue, openDeals, wonValue, winRate };
  }, [leads]);

  async function moveLead(id, status) {
    setLeads((prev) => prev.map((lead) => ((lead._id || lead.id) === id ? { ...lead, status } : lead)));
    await api.patch(`/crm/leads/${id}`, { status });
  }

  async function handleDelete(lead) {
    const id = idOf(lead);
    if (!window.confirm(`Delete ${lead.name}? This can't be undone.`)) return;
    await api.delete(`/crm/leads/${id}`);
    await load();
  }

  async function createLead(payload) {
    await api.post("/crm/leads", payload);
    await load();
  }

  async function suggestNextStep(lead) {
    const id = idOf(lead);
    setSuggestingId(id);
    try {
      const { data } = await api.post(`/ai/leads/${id}/summary`);
      setSuggestions((prev) => ({ ...prev, [id]: data.nextBestAction }));
    } catch {
      setSuggestions((prev) => ({ ...prev, [id]: "Couldn't get a suggestion right now." }));
    } finally {
      setSuggestingId(null);
    }
  }

  function onDrop(event, column) {
    event.preventDefault();
    setDragOverColumn(null);
    if (dragId) moveLead(dragId, column);
    setDragId(null);
  }

  return (
    <div className="simple-page pipeline-page" style={{ maxWidth: "none" }}>
      {showModal && <LeadModal onClose={() => setShowModal(false)} onSubmit={createLead} />}

      <div className="page-heading">
        <div>
          <h1>Pipeline</h1>
          <p className="card-subtitle">{leads.length} leads · {compactCurrency(stats.totalValue)} in play</p>
        </div>
        <button className="primary-button small" onClick={() => setShowModal(true)}>Create Deal</button>
      </div>

      <div className="stat-row">
        <div className="stat-card"><span className="stat-icon blue"><CircleDollarSign size={20} /></span><div><span>Total pipeline</span><b>{compactCurrency(stats.totalValue)}</b></div></div>
        <div className="stat-card"><span className="stat-icon teal"><Layers3 size={20} /></span><div><span>Open deals</span><b>{stats.openDeals}</b></div></div>
        <div className="stat-card"><span className="stat-icon green"><Trophy size={20} /></span><div><span>Won value</span><b>{compactCurrency(stats.wonValue)}</b></div></div>
        <div className="stat-card"><span className="stat-icon purple"><Target size={20} /></span><div><span>Win rate</span><b>{stats.winRate}%</b></div></div>
      </div>

      <div className="kanban">
        {COLUMNS.map((column) => {
          const color = STAGE_COLORS[column];
          return (
            <section
              className={`card kanban-column ${dragOverColumn === column ? "drag-over" : ""}`}
              key={column}
              onDragOver={(event) => { event.preventDefault(); setDragOverColumn(column); }}
              onDragLeave={() => setDragOverColumn((c) => (c === column ? null : c))}
              onDrop={(event) => onDrop(event, column)}
            >
              <div className="kanban-column-head">
                <span className="kanban-dot" style={{ background: color }} />
                <h3 className="card-title">{column}</h3>
                <b>{grouped[column].length}</b>
                <span className="kanban-value">{compactCurrency(columnTotals[column])}</span>
              </div>
              <div className="kanban-accent" style={{ background: color }} />

              {grouped[column].map((lead) => {
                const id = idOf(lead);
                const priority = lead.priority || "Medium";
                return (
                  <article
                    className={`deal-card ${dragId === id ? "dragging" : ""}`}
                    key={id}
                    draggable
                    onDragStart={() => setDragId(id)}
                    onDragEnd={() => setDragId(null)}
                  >
                    <div className="deal-card-top">
                      <div className="deal-card-identity">
                        <span className={`initial ${colorFor(id)}`}>{initialsOf(lead.name)}</span>
                        <div><b>{lead.name}</b><small><Building2 size={11} /> {lead.company}</small></div>
                      </div>
                      <div className="deal-card-controls">
                        <button type="button" className="icon-btn danger" onClick={() => handleDelete(lead)} aria-label="Delete"><Trash2 size={13} /></button>
                        <span className="drag-handle" aria-hidden="true"><GripVertical size={14} /></span>
                      </div>
                    </div>

                    <div className="deal-card-footer">
                      <b>${Number(lead.value || 0).toLocaleString("en-US")}</b>
                      <span className={`badge ${priority.toLowerCase()}`}>{priority}</span>
                    </div>

                    {suggestions[id] ? (
                      <div className="ai-suggest-chip"><Sparkles size={12} /> <span>{suggestions[id]}</span></div>
                    ) : (
                      <button type="button" className="ai-suggest-btn" onClick={() => suggestNextStep(lead)} disabled={suggestingId === id}>
                        {suggestingId === id ? <span className="spinner dark" /> : <><Sparkles size={12} /> AI suggest next step</>}
                      </button>
                    )}
                  </article>
                );
              })}
              {grouped[column].length === 0 && <p className="empty-state">Drop deals here</p>}
            </section>
          );
        })}
      </div>
    </div>
  );
}
