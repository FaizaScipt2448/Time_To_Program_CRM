import { useEffect, useMemo, useState } from "react";
import { FileText, Link2, Pin, Plus, Search } from "lucide-react";
import { api } from "../api.js";
import NoteModal from "../components/NoteModal.jsx";
import RowMenu from "../components/RowMenu.jsx";

function idOf(item) {
  return item._id || item.id;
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

export default function Notes() {
  const [notes, setNotes] = useState([]);
  const [leads, setLeads] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("all");
  const [modalNote, setModalNote] = useState(undefined);
  const [showModal, setShowModal] = useState(false);

  async function load() {
    const [notesRes, leadsRes] = await Promise.all([api.get("/crm/notes"), api.get("/crm/leads")]);
    setNotes(notesRes.data.notes);
    setLeads(leadsRes.data.leads);
    setLoading(false);
  }

  useEffect(() => {
    load();
  }, []);

  const counts = useMemo(() => {
    const pinned = notes.filter((n) => n.pinned).length;
    const linked = notes.filter((n) => n.lead).length;
    return { total: notes.length, pinned, linked, unlinked: notes.length - linked };
  }, [notes]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    let list = notes;
    if (filter === "pinned") list = list.filter((n) => n.pinned);
    if (filter === "linked") list = list.filter((n) => n.lead);
    if (filter === "unlinked") list = list.filter((n) => !n.lead);
    if (q) {
      list = list.filter(
        (n) => n.content.toLowerCase().includes(q) || (n.lead?.name || "").toLowerCase().includes(q)
      );
    }
    return [...list].sort((a, b) => {
      if (!!b.pinned !== !!a.pinned) return b.pinned ? 1 : -1;
      return new Date(b.createdAt) - new Date(a.createdAt);
    });
  }, [notes, search, filter]);

  function openCreate() {
    setModalNote(undefined);
    setShowModal(true);
  }

  function openEdit(note) {
    setModalNote(note);
    setShowModal(true);
  }

  async function handleSubmit(payload) {
    const id = modalNote && idOf(modalNote);
    if (id) await api.patch(`/crm/notes/${id}`, payload);
    else await api.post("/crm/notes", payload);
    await load();
  }

  async function handleDelete(note) {
    if (!window.confirm("Delete this note? This can't be undone.")) return;
    await api.delete(`/crm/notes/${idOf(note)}`);
    await load();
  }

  async function togglePin(note) {
    const id = idOf(note);
    const next = !note.pinned;
    setNotes((prev) => prev.map((n) => (idOf(n) === id ? { ...n, pinned: next } : n)));
    await api.patch(`/crm/notes/${id}`, { pinned: next });
  }

  function rowMenuItems(note) {
    return [
      { label: note.pinned ? "Unpin" : "Pin", onClick: () => togglePin(note) },
      { label: "Edit", onClick: () => openEdit(note) },
      { label: "Delete", onClick: () => handleDelete(note), danger: true }
    ];
  }

  return (
    <div className="simple-page" style={{ maxWidth: "1320px" }}>
      {showModal && <NoteModal note={modalNote} leads={leads} onClose={() => setShowModal(false)} onSubmit={handleSubmit} />}

      <div className="page-heading">
        <div>
          <h1>Notes</h1>
          <p className="card-subtitle">Capture context across your deals and contacts.</p>
        </div>
        <button className="primary-button small" onClick={openCreate}><Plus size={18} /> New note</button>
      </div>

      <div className="stat-row">
        <div className="stat-card"><span className="stat-icon blue"><FileText size={20} /></span><div><span>Total notes</span><b>{counts.total}</b></div></div>
        <div className="stat-card"><span className="stat-icon amber-icon"><Pin size={20} /></span><div><span>Pinned</span><b>{counts.pinned}</b></div></div>
        <div className="stat-card"><span className="stat-icon teal"><Link2 size={20} /></span><div><span>Linked</span><b>{counts.linked}</b></div></div>
        <div className="stat-card"><span className="stat-icon purple"><FileText size={20} /></span><div><span>Unlinked</span><b>{counts.unlinked}</b></div></div>
      </div>

      <div className="leads-toolbar">
        <div className="leads-toolbar-row">
          <div className="input-icon"><Search size={18} /><input placeholder="Search notes..." value={search} onChange={(e) => setSearch(e.target.value)} /></div>
        </div>
        <div className="leads-toolbar-row">
          <div className="chip-row">
            <button type="button" className={`chip ${filter === "all" ? "active" : ""}`} onClick={() => setFilter("all")}>All <b>{counts.total}</b></button>
            <button type="button" className={`chip ${filter === "pinned" ? "active" : ""}`} onClick={() => setFilter("pinned")}>Pinned <b>{counts.pinned}</b></button>
            <button type="button" className={`chip ${filter === "linked" ? "active" : ""}`} onClick={() => setFilter("linked")}>Linked <b>{counts.linked}</b></button>
            <button type="button" className={`chip ${filter === "unlinked" ? "active" : ""}`} onClick={() => setFilter("unlinked")}>Unlinked <b>{counts.unlinked}</b></button>
          </div>
          <div className="chip-row-trailing">
            {filter !== "all" && <button type="button" className="clear-filter" onClick={() => setFilter("all")}>✕ Clear</button>}
            <span>{filtered.length} of {notes.length}</span>
          </div>
        </div>
      </div>

      <div className="note-grid">
        {filtered.map((note) => {
          const id = idOf(note);
          return (
            <section className="card note-card" key={id}>
              {note.pinned && <Pin size={14} className="note-pin-icon" />}
              <p className="note-content">{note.content}</p>
              <div className="note-footer">
                <div>
                  {note.lead && <span className="note-link"><Link2 size={12} /> {note.lead.name}</span>}
                  <small>{relativeTime(note.createdAt)}</small>
                </div>
                <RowMenu items={rowMenuItems(note)} />
              </div>
            </section>
          );
        })}
        {!loading && filtered.length === 0 && <p className="empty-state">No notes match your search.</p>}
      </div>
    </div>
  );
}
