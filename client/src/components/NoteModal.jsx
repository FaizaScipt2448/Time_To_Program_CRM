import { useState } from "react";
import { X } from "lucide-react";

function idOf(lead) {
  return lead._id || lead.id;
}

export default function NoteModal({ note, leads, onClose, onSubmit }) {
  const [content, setContent] = useState(note?.content || "");
  const [leadId, setLeadId] = useState(note?.lead?.id || "");
  const [pinned, setPinned] = useState(note?.pinned || false);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  async function submit(event) {
    event.preventDefault();
    if (!content.trim()) {
      setError("Note content is required.");
      return;
    }
    setSaving(true);
    setError("");
    try {
      await onSubmit({ content, lead: leadId || null, pinned });
      onClose();
    } catch (err) {
      setError(err?.response?.data?.message || "Something went wrong. Please try again.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal" onClick={(event) => event.stopPropagation()}>
        <div className="flex items-start justify-between">
          <div>
            <h2>{note ? "Edit note" : "New note"}</h2>
            <p className="modal-subtitle">Add a note linked to a lead or contact.</p>
          </div>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Close"><X size={18} /></button>
        </div>
        <form onSubmit={submit}>
          {error && <p className="modal-error">{error}</p>}
          <div className="field">
            <label>Note</label>
            <textarea value={content} onChange={(e) => setContent(e.target.value)} placeholder="Write your note here..." style={{ minHeight: 120 }} />
          </div>
          <div className="field">
            <label>Link to lead</label>
            <select value={leadId} onChange={(e) => setLeadId(e.target.value)}>
              <option value="">No linked lead</option>
              {leads.map((lead) => <option key={idOf(lead)} value={idOf(lead)}>{lead.name} · {lead.company}</option>)}
            </select>
          </div>
          <label className="toggle-row">
            <span className="toggle-switch">
              <input type="checkbox" checked={pinned} onChange={(e) => setPinned(e.target.checked)} />
              <span className="toggle-track"><span className="toggle-thumb" /></span>
            </span>
            <span>
              <b>Pin this note</b>
              <small>Pinned notes appear at the top of the list.</small>
            </span>
          </label>
          <div className="modal-footer">
            <button type="button" className="outline-button" onClick={onClose}>Cancel</button>
            <button type="submit" className="primary-button small" disabled={saving}>{saving ? <span className="spinner dark" /> : note ? "Save changes" : "Create note"}</button>
          </div>
        </form>
      </div>
    </div>
  );
}
