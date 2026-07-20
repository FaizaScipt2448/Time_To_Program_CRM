import { useState } from "react";
import { X } from "lucide-react";

const PRIORITIES = ["Low", "Medium", "High"];
const STATUSES = ["Pending", "In Progress", "Completed"];

export default function FollowUpModal({ task, onClose, onSubmit }) {
  const [form, setForm] = useState({
    title: task?.title || "",
    description: task?.description || "",
    relatedTo: task?.relatedTo || "",
    dueDate: task?.dueDate ? task.dueDate.slice(0, 10) : "",
    priority: task?.priority || "Medium",
    status: task?.status || "Pending"
  });
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  function set(field, value) {
    setForm((prev) => ({ ...prev, [field]: value }));
  }

  async function submit(event) {
    event.preventDefault();
    if (!form.title.trim()) {
      setError("Task title is required.");
      return;
    }
    setSaving(true);
    setError("");
    try {
      await onSubmit(form);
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
            <h2>{task ? "Edit Task" : "New Task"}</h2>
            <p className="modal-subtitle">{task ? "Update this commitment." : "Add a follow-up so nothing slips through."}</p>
          </div>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Close"><X size={18} /></button>
        </div>
        <form onSubmit={submit}>
          {error && <p className="modal-error">{error}</p>}
          <div className="field"><label>Task title</label><input value={form.title} onChange={(e) => set("title", e.target.value)} placeholder="Send proposal follow-up" /></div>
          <div className="field"><label>Description</label><textarea value={form.description} onChange={(e) => set("description", e.target.value)} placeholder="Optional context for this task" /></div>
          <div className="field"><label>Related to</label><input value={form.relatedTo} onChange={(e) => set("relatedTo", e.target.value)} placeholder="Contact or company" /></div>
          <div className="two-col">
            <div className="field"><label>Due date</label><input type="date" value={form.dueDate} onChange={(e) => set("dueDate", e.target.value)} /></div>
            <div className="field">
              <label>Priority</label>
              <select value={form.priority} onChange={(e) => set("priority", e.target.value)}>
                {PRIORITIES.map((priority) => <option key={priority} value={priority}>{priority}</option>)}
              </select>
            </div>
          </div>
          <div className="field">
            <label>Status</label>
            <select value={form.status} onChange={(e) => set("status", e.target.value)}>
              {STATUSES.map((status) => <option key={status} value={status}>{status}</option>)}
            </select>
          </div>
          <div className="modal-footer">
            <button type="button" className="outline-button" onClick={onClose}>Cancel</button>
            <button type="submit" className="primary-button small" disabled={saving}>{saving ? <span className="spinner dark" /> : task ? "Save changes" : "Add Task"}</button>
          </div>
        </form>
      </div>
    </div>
  );
}
