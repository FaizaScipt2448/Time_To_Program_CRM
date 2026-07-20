import { useEffect, useMemo, useState } from "react";
import {
  ChevronDown,
  ChevronUp,
  Download,
  LayoutGrid,
  Link2,
  Pencil,
  Plus,
  Search,
  Table as TableIcon,
  Trash2,
  Trophy,
  TrendingUp,
  Users
} from "lucide-react";
import { api } from "../api.js";
import LeadModal from "../components/LeadModal.jsx";
import FilterDropdown from "../components/FilterDropdown.jsx";
import RowMenu from "../components/RowMenu.jsx";
import LeadDrawer from "../components/LeadDrawer.jsx";

const STAGES = ["New", "Qualified", "Proposal", "Won", "Lost"];
const PRIORITIES = ["Low", "Medium", "High"];
const SOURCES = ["Website", "Referral", "Cold Outreach", "Social", "Event", "Other"];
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

function relativeTime(dateStr) {
  if (!dateStr) return "—";
  const diff = Date.now() - new Date(dateStr).getTime();
  const minute = 60000, hour = 3600000, day = 86400000;
  if (diff < minute) return "just now";
  if (diff < hour) return `${Math.max(1, Math.floor(diff / minute))}m ago`;
  if (diff < day) return `${Math.floor(diff / hour)}h ago`;
  const days = Math.floor(diff / day);
  if (days === 1) return "yesterday";
  if (days < 30) return `${days} days ago`;
  const months = Math.floor(days / 30);
  if (months < 12) return `${months} mo ago`;
  return `${Math.floor(months / 12)}y ago`;
}

function downloadBlob(blob, filename) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

export default function Leads() {
  const [leads, setLeads] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [stageFilter, setStageFilter] = useState("");
  const [priorityFilter, setPriorityFilter] = useState("");
  const [sourceFilter, setSourceFilter] = useState("");
  const [sortField, setSortField] = useState("updatedAt");
  const [sortDir, setSortDir] = useState("desc");
  const [view, setView] = useState("table");
  const [selected, setSelected] = useState(new Set());
  const [modalLead, setModalLead] = useState(undefined);
  const [showModal, setShowModal] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [activeLead, setActiveLead] = useState(null);

  async function load() {
    const { data } = await api.get("/crm/leads");
    setLeads(data.leads);
    setLoading(false);
  }

  useEffect(() => {
    load();
  }, []);

  const stageCounts = useMemo(() => {
    const counts = {};
    STAGES.forEach((s) => (counts[s] = 0));
    leads.forEach((lead) => { counts[lead.status] = (counts[lead.status] || 0) + 1; });
    return counts;
  }, [leads]);

  const stats = useMemo(() => {
    const totalValue = leads.reduce((sum, l) => sum + Number(l.value || 0), 0);
    const openPipeline = leads.filter((l) => !["Won", "Lost"].includes(l.status)).reduce((sum, l) => sum + Number(l.value || 0), 0);
    const wonValue = leads.filter((l) => l.status === "Won").reduce((sum, l) => sum + Number(l.value || 0), 0);
    return {
      total: leads.length,
      openPipeline,
      wonValue,
      avgDealSize: leads.length ? totalValue / leads.length : 0
    };
  }, [leads]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    let list = leads;
    if (stageFilter) list = list.filter((l) => l.status === stageFilter);
    if (priorityFilter) list = list.filter((l) => l.priority === priorityFilter);
    if (sourceFilter) list = list.filter((l) => l.source === sourceFilter);
    if (q) list = list.filter((l) => l.name.toLowerCase().includes(q) || l.company.toLowerCase().includes(q) || (l.email || "").toLowerCase().includes(q));

    const sorted = [...list].sort((a, b) => {
      let av, bv;
      if (sortField === "value") { av = Number(a.value || 0); bv = Number(b.value || 0); }
      else if (sortField === "updatedAt") { av = new Date(a.updatedAt || a.createdAt).getTime(); bv = new Date(b.updatedAt || b.createdAt).getTime(); }
      else { av = a.name.toLowerCase(); bv = b.name.toLowerCase(); }
      if (av < bv) return sortDir === "asc" ? -1 : 1;
      if (av > bv) return sortDir === "asc" ? 1 : -1;
      return 0;
    });
    return sorted;
  }, [leads, search, stageFilter, priorityFilter, sourceFilter, sortField, sortDir]);

  function toggleSort(field) {
    if (sortField === field) setSortDir((d) => (d === "asc" ? "desc" : "asc"));
    else { setSortField(field); setSortDir(field === "name" ? "asc" : "desc"); }
  }

  function sortIcon(field) {
    if (sortField !== field) return <ChevronDown size={13} />;
    return sortDir === "asc" ? <ChevronUp size={13} /> : <ChevronDown size={13} />;
  }

  function openCreate() {
    setModalLead(undefined);
    setShowModal(true);
  }

  function openEdit(lead) {
    setModalLead(lead);
    setShowModal(true);
  }

  async function handleSubmit(payload) {
    const id = modalLead && idOf(modalLead);
    if (id) {
      const { data } = await api.patch(`/crm/leads/${id}`, payload);
      await load();
      if (activeLead && idOf(activeLead) === id) setActiveLead(data.lead);
    } else {
      const { data } = await api.post("/crm/leads", payload);
      await load();
      setActiveLead(data.lead);
    }
  }

  async function handleDelete(lead) {
    if (!window.confirm(`Delete ${lead.name}? This can't be undone.`)) return;
    await api.delete(`/crm/leads/${idOf(lead)}`);
    setSelected((prev) => { const next = new Set(prev); next.delete(idOf(lead)); return next; });
    if (activeLead && idOf(activeLead) === idOf(lead)) setActiveLead(null);
    await load();
  }

  function openDrawer(lead) {
    setActiveLead(lead);
  }

  function toggleSelect(id) {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id); else next.add(id);
      return next;
    });
  }

  const allVisibleSelected = filtered.length > 0 && filtered.every((l) => selected.has(idOf(l)));

  function toggleSelectAll() {
    setSelected((prev) => {
      const next = new Set(prev);
      if (allVisibleSelected) filtered.forEach((l) => next.delete(idOf(l)));
      else filtered.forEach((l) => next.add(idOf(l)));
      return next;
    });
  }

  function clearSelection() {
    setSelected(new Set());
  }

  async function handleBulkDelete() {
    if (!window.confirm(`Delete ${selected.size} lead(s)? This can't be undone.`)) return;
    await api.post("/crm/leads/bulk-delete", { ids: [...selected] });
    clearSelection();
    await load();
  }

  async function exportLeads() {
    setExporting(true);
    try {
      const params = {};
      if (selected.size > 0) params.ids = [...selected].join(",");
      else {
        if (search) params.search = search;
        if (stageFilter) params.status = stageFilter;
        if (priorityFilter) params.priority = priorityFilter;
        if (sourceFilter) params.source = sourceFilter;
      }
      const response = await api.get("/crm/leads/export", { params, responseType: "blob" });
      const disposition = response.headers["content-disposition"] || "";
      const match = disposition.match(/filename="?([^"]+)"?/);
      downloadBlob(response.data, match ? match[1] : `leads-${new Date().toISOString().slice(0, 10)}.csv`);
    } finally {
      setExporting(false);
    }
  }

  function rowMenuItems(lead) {
    return [
      { label: "Edit", icon: <Pencil size={14} />, onClick: () => openEdit(lead) },
      { label: "Delete", icon: <Trash2 size={14} />, onClick: () => handleDelete(lead), danger: true }
    ];
  }

  return (
    <div className="simple-page" style={{ maxWidth: "1320px" }}>
      {showModal && <LeadModal lead={modalLead} onClose={() => setShowModal(false)} onSubmit={handleSubmit} />}
      {activeLead && (
        <LeadDrawer
          lead={activeLead}
          onClose={() => setActiveLead(null)}
          onEdit={openEdit}
          onDelete={handleDelete}
        />
      )}

      <div className="page-heading">
        <div>
          <h1>Leads</h1>
          <p className="card-subtitle">Track and qualify every opportunity.</p>
        </div>
        <div className="leads-heading-actions">
          <button className="outline-button" onClick={exportLeads} disabled={exporting}>{exporting ? <span className="spinner dark" /> : <><Download size={17} /> Export</>}</button>
          <button className="primary-button small" onClick={openCreate}><Plus size={18} /> Add Lead</button>
        </div>
      </div>

      <div className="stat-row">
        <div className="stat-card"><span className="stat-icon blue"><Users size={20} /></span><div><span>Total leads</span><b>{stats.total}</b></div></div>
        <div className="stat-card"><span className="stat-icon teal"><TrendingUp size={20} /></span><div><span>Open pipeline</span><b>${Intl.NumberFormat("en-US", { notation: "compact", maximumFractionDigits: 1 }).format(stats.openPipeline)}</b></div></div>
        <div className="stat-card"><span className="stat-icon green"><Trophy size={20} /></span><div><span>Won value</span><b>${Intl.NumberFormat("en-US", { notation: "compact", maximumFractionDigits: 1 }).format(stats.wonValue)}</b></div></div>
        <div className="stat-card"><span className="stat-icon purple"><Link2 size={20} /></span><div><span>Avg deal size</span><b>${Intl.NumberFormat("en-US", { notation: "compact", maximumFractionDigits: 1 }).format(stats.avgDealSize)}</b></div></div>
      </div>

      <div className="leads-toolbar">
        <div className="leads-toolbar-row">
          <div className="input-icon"><Search size={18} /><input placeholder="Search by name, company or email..." value={search} onChange={(e) => setSearch(e.target.value)} /></div>
          <FilterDropdown label="All priority" value={priorityFilter} options={PRIORITIES} onChange={setPriorityFilter} />
          <FilterDropdown label="All sources" value={sourceFilter} options={SOURCES} onChange={setSourceFilter} />
        </div>
        <div className="leads-toolbar-row">
          <div className="chip-row">
            <button type="button" className={`chip ${!stageFilter ? "active" : ""}`} onClick={() => setStageFilter("")}>All <b>{leads.length}</b></button>
            {STAGES.map((stage) => (
              <button type="button" key={stage} className={`chip ${stageFilter === stage ? "active" : ""}`} onClick={() => setStageFilter(stage)}>{stage} <b>{stageCounts[stage] || 0}</b></button>
            ))}
          </div>
          <div className="chip-row-trailing">
            {stageFilter && <button type="button" className="clear-filter" onClick={() => setStageFilter("")}>✕ Clear</button>}
            <span>{filtered.length} of {leads.length}</span>
            <div className="view-toggle">
              <button type="button" className={view === "table" ? "active" : ""} onClick={() => setView("table")} aria-label="Table view"><TableIcon size={16} /></button>
              <button type="button" className={view === "grid" ? "active" : ""} onClick={() => setView("grid")} aria-label="Grid view"><LayoutGrid size={16} /></button>
            </div>
          </div>
        </div>
      </div>

      {view === "table" ? (
        <section className="card">
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th className="checkbox-col"><input type="checkbox" checked={allVisibleSelected} onChange={toggleSelectAll} /></th>
                  <th className="sortable" onClick={() => toggleSort("name")}><span className="th-inner">Lead {sortIcon("name")}</span></th>
                  <th>Stage</th>
                  <th>Priority</th>
                  <th>Source</th>
                  <th className="sortable" onClick={() => toggleSort("value")}><span className="th-inner">Value {sortIcon("value")}</span></th>
                  <th className="sortable" onClick={() => toggleSort("updatedAt")}><span className="th-inner">Updated {sortIcon("updatedAt")}</span></th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((lead) => {
                  const id = idOf(lead);
                  return (
                    <tr key={id} className={selected.has(id) ? "selected" : ""} onClick={() => openDrawer(lead)}>
                      <td onClick={(e) => e.stopPropagation()}><input type="checkbox" checked={selected.has(id)} onChange={() => toggleSelect(id)} /></td>
                      <td><span className={`initial ${colorFor(id)}`}>{initialsOf(lead.name)}</span><div><b>{lead.name}</b><small>{lead.company}</small></div></td>
                      <td><span className={`badge ${lead.status.toLowerCase()}`}>{lead.status}</span></td>
                      <td><span className={`badge ${(lead.priority || "Medium").toLowerCase()}`}>{lead.priority || "Medium"}</span></td>
                      <td><span className="pill">{lead.source}</span></td>
                      <td><b>${Number(lead.value || 0).toLocaleString("en-US")}</b></td>
                      <td>{relativeTime(lead.updatedAt || lead.createdAt)}</td>
                      <td onClick={(e) => e.stopPropagation()}><RowMenu items={rowMenuItems(lead)} /></td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
            {!loading && filtered.length === 0 && <p className="empty-state">No leads match your filters.</p>}
          </div>
        </section>
      ) : (
        <div className="lead-grid">
          {filtered.map((lead) => {
            const id = idOf(lead);
            return (
              <div className="card lead-grid-card" key={id} onClick={() => openDrawer(lead)}>
                <div className="lead-grid-head">
                  <div className="flex items-center gap-3">
                    <span className={`initial ${colorFor(id)}`}>{initialsOf(lead.name)}</span>
                    <div><b>{lead.name}</b><small>{lead.company}</small></div>
                  </div>
                  <div className="lead-grid-actions" onClick={(e) => e.stopPropagation()}>
                    <input type="checkbox" checked={selected.has(id)} onChange={() => toggleSelect(id)} />
                    <RowMenu items={rowMenuItems(lead)} />
                  </div>
                </div>
                <div className="lead-grid-badges">
                  <span className={`badge ${lead.status.toLowerCase()}`}>{lead.status}</span>
                  <span className={`badge ${(lead.priority || "Medium").toLowerCase()}`}>{lead.priority || "Medium"}</span>
                  <span className="pill">{lead.source}</span>
                </div>
                <div className="lead-grid-footer">
                  <div><span>Deal value</span><b>${Number(lead.value || 0).toLocaleString("en-US")}</b></div>
                  <small>{relativeTime(lead.updatedAt || lead.createdAt)}</small>
                </div>
              </div>
            );
          })}
          {!loading && filtered.length === 0 && <p className="empty-state">No leads match your filters.</p>}
        </div>
      )}

      {selected.size > 0 && (
        <div className="bulk-bar">
          <span>{selected.size} selected</span>
          <button type="button" className="clear-btn" onClick={clearSelection}>Clear</button>
          <button type="button" className="delete-btn" onClick={handleBulkDelete}><Trash2 size={15} /> Delete</button>
        </div>
      )}
    </div>
  );
}
