import { useEffect, useMemo, useState } from "react";
import { Building2, LayoutGrid, Mail, Phone, Plus, Search, Star, Table as TableIcon, Tag, Users } from "lucide-react";
import { api } from "../api.js";
import ContactModal from "../components/ContactModal.jsx";
import ContactDrawer from "../components/ContactDrawer.jsx";
import RowMenu from "../components/RowMenu.jsx";

const AVATAR_COLORS = ["sky", "amber", "violet", "rose", "cyan", "emerald"];

function idOf(contact) {
  return contact._id || contact.id;
}

function initialsOf(name = "") {
  return name.split(" ").filter(Boolean).slice(0, 2).map((p) => p[0].toUpperCase()).join("");
}

function colorFor(id = "") {
  let hash = 0;
  for (let i = 0; i < id.length; i++) hash = (hash * 31 + id.charCodeAt(i)) >>> 0;
  return AVATAR_COLORS[hash % AVATAR_COLORS.length];
}

export default function Contacts() {
  const [contacts, setContacts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [tagFilter, setTagFilter] = useState("");
  const [view, setView] = useState("grid");
  const [modalContact, setModalContact] = useState(undefined);
  const [showModal, setShowModal] = useState(false);
  const [activeContact, setActiveContact] = useState(null);

  async function load() {
    const { data } = await api.get("/crm/contacts");
    setContacts(data.contacts);
    setLoading(false);
  }

  useEffect(() => {
    load();
  }, []);

  const tagCounts = useMemo(() => {
    const counts = {};
    contacts.forEach((contact) => (contact.tags || []).forEach((tag) => { counts[tag] = (counts[tag] || 0) + 1; }));
    return counts;
  }, [contacts]);

  const sortedTags = useMemo(() => Object.keys(tagCounts).sort(), [tagCounts]);

  const stats = useMemo(() => {
    const favorites = contacts.filter((c) => c.favorite).length;
    const companies = new Set(contacts.map((c) => c.company)).size;
    const tagged = contacts.filter((c) => (c.tags || []).length > 0).length;
    return { total: contacts.length, favorites, companies, tagged };
  }, [contacts]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    let list = contacts;
    if (tagFilter) list = list.filter((c) => (c.tags || []).includes(tagFilter));
    if (q) {
      list = list.filter(
        (c) =>
          c.name.toLowerCase().includes(q) ||
          c.company.toLowerCase().includes(q) ||
          (c.email || "").toLowerCase().includes(q)
      );
    }
    return [...list].sort((a, b) => {
      if (!!b.favorite !== !!a.favorite) return b.favorite ? 1 : -1;
      return a.name.localeCompare(b.name);
    });
  }, [contacts, search, tagFilter]);

  function openCreate() {
    setModalContact(undefined);
    setShowModal(true);
  }

  function openEdit(contact) {
    setModalContact(contact);
    setShowModal(true);
  }

  async function handleSubmit(payload) {
    const id = modalContact && idOf(modalContact);
    if (id) {
      const { data } = await api.patch(`/crm/contacts/${id}`, payload);
      await load();
      if (activeContact && idOf(activeContact) === id) setActiveContact(data.contact);
    } else {
      await api.post("/crm/contacts", payload);
      await load();
    }
  }

  async function handleDelete(contact) {
    if (!window.confirm(`Delete ${contact.name}? This can't be undone.`)) return;
    await api.delete(`/crm/contacts/${idOf(contact)}`);
    if (activeContact && idOf(activeContact) === idOf(contact)) setActiveContact(null);
    await load();
  }

  async function toggleFavorite(contact) {
    const id = idOf(contact);
    const next = !contact.favorite;
    setContacts((prev) => prev.map((c) => (idOf(c) === id ? { ...c, favorite: next } : c)));
    if (activeContact && idOf(activeContact) === id) setActiveContact((prev) => ({ ...prev, favorite: next }));
    await api.patch(`/crm/contacts/${id}`, { favorite: next });
  }

  function rowMenuItems(contact) {
    return [
      { label: "Edit", onClick: () => openEdit(contact) },
      { label: "Delete", onClick: () => handleDelete(contact), danger: true }
    ];
  }

  return (
    <div className="simple-page" style={{ maxWidth: "1320px" }}>
      {showModal && <ContactModal contact={modalContact} onClose={() => setShowModal(false)} onSubmit={handleSubmit} />}
      {activeContact && (
        <ContactDrawer
          contact={activeContact}
          onClose={() => setActiveContact(null)}
          onEdit={openEdit}
          onDelete={handleDelete}
          onToggleFavorite={toggleFavorite}
        />
      )}

      <div className="page-heading">
        <div>
          <h1>Contacts</h1>
          <p className="card-subtitle">Your people and professional relationships.</p>
        </div>
        <button className="primary-button small" onClick={openCreate}><Plus size={18} /> Add contact</button>
      </div>

      <div className="stat-row">
        <div className="stat-card"><span className="stat-icon blue"><Users size={20} /></span><div><span>Total contacts</span><b>{stats.total}</b></div></div>
        <div className="stat-card"><span className="stat-icon amber-icon"><Star size={20} /></span><div><span>Favorites</span><b>{stats.favorites}</b></div></div>
        <div className="stat-card"><span className="stat-icon teal"><Building2 size={20} /></span><div><span>Companies</span><b>{stats.companies}</b></div></div>
        <div className="stat-card"><span className="stat-icon purple"><Tag size={20} /></span><div><span>Tagged</span><b>{stats.tagged}</b></div></div>
      </div>

      <div className="leads-toolbar">
        <div className="leads-toolbar-row">
          <div className="input-icon"><Search size={18} /><input placeholder="Search by name, email, or company..." value={search} onChange={(e) => setSearch(e.target.value)} /></div>
        </div>
        <div className="leads-toolbar-row">
          <div className="chip-row">
            <button type="button" className={`chip ${!tagFilter ? "active" : ""}`} onClick={() => setTagFilter("")}>All <b>{contacts.length}</b></button>
            {sortedTags.map((tag) => (
              <button type="button" key={tag} className={`chip ${tagFilter === tag ? "active" : ""}`} onClick={() => setTagFilter(tag)}>{tag} <b>{tagCounts[tag]}</b></button>
            ))}
          </div>
          <div className="chip-row-trailing">
            {tagFilter && <button type="button" className="clear-filter" onClick={() => setTagFilter("")}>✕ Clear</button>}
            <span>{filtered.length} of {contacts.length}</span>
            <div className="view-toggle">
              <button type="button" className={view === "grid" ? "active" : ""} onClick={() => setView("grid")} aria-label="Grid view"><LayoutGrid size={16} /></button>
              <button type="button" className={view === "table" ? "active" : ""} onClick={() => setView("table")} aria-label="Table view"><TableIcon size={16} /></button>
            </div>
          </div>
        </div>
      </div>

      {view === "grid" ? (
        <div className="contact-grid">
          {filtered.map((contact) => {
            const id = idOf(contact);
            return (
              <section className="card contact-card-rich" key={id} onClick={() => setActiveContact(contact)}>
                <div className="contact-card-head">
                  <div className="flex items-center gap-3">
                    <span className={`initial ${colorFor(id)}`}>{initialsOf(contact.name)}</span>
                    <div><b>{contact.name}</b><small>{contact.title ? `${contact.title} · ${contact.company}` : contact.company}</small></div>
                  </div>
                  <div className="contact-card-actions" onClick={(e) => e.stopPropagation()}>
                    <button type="button" className="icon-btn star-toggle" onClick={() => toggleFavorite(contact)} aria-label="Toggle favorite">
                      <Star size={16} fill={contact.favorite ? "#f5b013" : "none"} color={contact.favorite ? "#f5b013" : "#c3cad6"} />
                    </button>
                    <RowMenu items={rowMenuItems(contact)} />
                  </div>
                </div>
                {contact.tags?.length > 0 && (
                  <div className="contact-tags">
                    {contact.tags.map((tag) => <span className="pill" key={tag}>{tag}</span>)}
                  </div>
                )}
                <div className="contact-card-info">
                  {contact.email && <div><Mail size={14} /> {contact.email}</div>}
                  {contact.phone && <div><Phone size={14} /> {contact.phone}</div>}
                </div>
              </section>
            );
          })}
          {!loading && filtered.length === 0 && <p className="empty-state">No contacts match your search.</p>}
        </div>
      ) : (
        <section className="card">
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th></th>
                  <th>Contact</th>
                  <th>Tags</th>
                  <th>Email</th>
                  <th>Phone</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((contact) => {
                  const id = idOf(contact);
                  return (
                    <tr key={id} onClick={() => setActiveContact(contact)}>
                      <td onClick={(e) => e.stopPropagation()}>
                        <button type="button" className="icon-btn star-toggle" onClick={() => toggleFavorite(contact)} aria-label="Toggle favorite">
                          <Star size={15} fill={contact.favorite ? "#f5b013" : "none"} color={contact.favorite ? "#f5b013" : "#c3cad6"} />
                        </button>
                      </td>
                      <td><span className={`initial ${colorFor(id)}`}>{initialsOf(contact.name)}</span><div><b>{contact.name}</b><small>{contact.title ? `${contact.title} · ${contact.company}` : contact.company}</small></div></td>
                      <td>{(contact.tags || []).map((tag) => <span className="pill" key={tag} style={{ marginRight: 4 }}>{tag}</span>)}</td>
                      <td>{contact.email}</td>
                      <td>{contact.phone}</td>
                      <td onClick={(e) => e.stopPropagation()}><RowMenu items={rowMenuItems(contact)} /></td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
            {!loading && filtered.length === 0 && <p className="empty-state">No contacts match your search.</p>}
          </div>
        </section>
      )}
    </div>
  );
}
