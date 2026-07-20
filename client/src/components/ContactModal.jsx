import { useState } from "react";
import { X } from "lucide-react";

const SUGGESTED_TAGS = ["champion", "decision-maker", "enterprise", "executive", "finance", "influencer", "saas", "technical", "vip", "warm"];

export default function ContactModal({ contact, onClose, onSubmit }) {
  const [form, setForm] = useState({
    name: contact?.name || "",
    title: contact?.title || "",
    company: contact?.company || "",
    email: contact?.email || "",
    phone: contact?.phone || "",
    notes: contact?.notes || ""
  });
  const [tags, setTags] = useState(contact?.tags || []);
  const [tagInput, setTagInput] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  function set(field, value) {
    setForm((prev) => ({ ...prev, [field]: value }));
  }

  function addTag(tag) {
    const clean = tag.trim().toLowerCase();
    if (!clean || tags.includes(clean)) return;
    setTags((prev) => [...prev, clean]);
    setTagInput("");
  }

  function removeTag(tag) {
    setTags((prev) => prev.filter((t) => t !== tag));
  }

  function onTagKeyDown(event) {
    if (event.key === "Enter" || event.key === ",") {
      event.preventDefault();
      addTag(tagInput);
    } else if (event.key === "Backspace" && !tagInput && tags.length) {
      removeTag(tags[tags.length - 1]);
    }
  }

  async function submit(event) {
    event.preventDefault();
    if (!form.name.trim() || !form.company.trim()) {
      setError("Name and company are required.");
      return;
    }
    setSaving(true);
    setError("");
    try {
      await onSubmit({ ...form, tags });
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
            <h2>{contact ? "Edit Contact" : "Add Contact"}</h2>
            <p className="modal-subtitle">{contact ? "Update this person's details." : "Add a new professional relationship."}</p>
          </div>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Close"><X size={18} /></button>
        </div>
        <form onSubmit={submit}>
          {error && <p className="modal-error">{error}</p>}
          <div className="two-col">
            <div className="field"><label>Full name</label><input value={form.name} onChange={(e) => set("name", e.target.value)} placeholder="Jane Doe" /></div>
            <div className="field"><label>Title</label><input value={form.title} onChange={(e) => set("title", e.target.value)} placeholder="VP of Sales" /></div>
          </div>
          <div className="field"><label>Company</label><input value={form.company} onChange={(e) => set("company", e.target.value)} placeholder="Acme Corp" /></div>
          <div className="two-col">
            <div className="field"><label>Email</label><input value={form.email} onChange={(e) => set("email", e.target.value)} placeholder="jane@acme.com" /></div>
            <div className="field"><label>Phone</label><input value={form.phone} onChange={(e) => set("phone", e.target.value)} placeholder="+1 555 0100" /></div>
          </div>
          <div className="field">
            <label>Tags</label>
            <div className="tag-input">
              {tags.map((tag) => (
                <span className="pill removable" key={tag}>{tag} <button type="button" onClick={() => removeTag(tag)}>×</button></span>
              ))}
              <input value={tagInput} onChange={(e) => setTagInput(e.target.value)} onKeyDown={onTagKeyDown} placeholder={tags.length ? "" : "Add a tag and press Enter"} />
            </div>
            <div className="tag-suggestions">
              {SUGGESTED_TAGS.filter((tag) => !tags.includes(tag)).map((tag) => (
                <button type="button" key={tag} className="tag-suggestion" onClick={() => addTag(tag)}>+ {tag}</button>
              ))}
            </div>
          </div>
          <div className="field"><label>Notes</label><textarea value={form.notes} onChange={(e) => set("notes", e.target.value)} placeholder="Optional context about this contact" /></div>
          <div className="modal-footer">
            <button type="button" className="outline-button" onClick={onClose}>Cancel</button>
            <button type="submit" className="primary-button small" disabled={saving}>{saving ? <span className="spinner dark" /> : contact ? "Save changes" : "Add Contact"}</button>
          </div>
        </form>
      </div>
    </div>
  );
}
