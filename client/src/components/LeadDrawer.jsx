import { useState } from "react";
import { Building2, Lightbulb, Mail, Pencil, Phone, RefreshCw, Sparkles, Trash2, X } from "lucide-react";
import { api } from "../api.js";
import EmailGeneratorModal from "./EmailGeneratorModal.jsx";

function idOf(lead) {
  return lead._id || lead.id;
}

function initialsOf(name = "") {
  return name.split(" ").filter(Boolean).slice(0, 2).map((p) => p[0].toUpperCase()).join("");
}

export default function LeadDrawer({ lead, onClose, onEdit, onDelete }) {
  const [summary, setSummary] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [showEmailModal, setShowEmailModal] = useState(false);

  async function analyze() {
    setLoading(true);
    setError("");
    try {
      const { data } = await api.post(`/ai/leads/${idOf(lead)}/summary`);
      setSummary(data);
    } catch {
      setError("Couldn't analyze this lead right now.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <>
      <div className="drawer-overlay" onClick={onClose}>
        <aside className="drawer" onClick={(event) => event.stopPropagation()}>
          <div className="drawer-header">
            <h2>Lead details</h2>
            <button type="button" className="icon-btn" onClick={onClose} aria-label="Close"><X size={18} /></button>
          </div>

          <div className="drawer-body">
            <div className="drawer-identity">
              <span className="initial sky drawer-avatar">{initialsOf(lead.name)}</span>
              <div><b>{lead.name}</b><p>{lead.company}</p></div>
            </div>

            <div className="drawer-badges">
              <span className={`badge ${lead.status.toLowerCase()}`}>{lead.status}</span>
              <span className={`badge ${(lead.priority || "Medium").toLowerCase()}`}>{lead.priority || "Medium"} priority</span>
              <span className="pill">{lead.source}</span>
            </div>

            <div className="drawer-value-box">
              <span>Deal value</span>
              <b>${Number(lead.value || 0).toLocaleString("en-US")}</b>
            </div>

            <div className="drawer-contact-list">
              {lead.email && <div><Mail size={16} /> {lead.email}</div>}
              {lead.phone && <div><Phone size={16} /> {lead.phone}</div>}
              <div><Building2 size={16} /> {lead.company}</div>
            </div>

            <div className="drawer-notes">
              <span>Notes</span>
              <p>{lead.notes || "No notes yet."}</p>
            </div>

            <div className="ai-summary-card">
              <div className="ai-summary-head">
                <span className="soft-icon"><Sparkles size={16} /></span>
                <b>AI Lead Summary</b>
                {loading ? null : summary ? (
                  <button type="button" className="link-btn" onClick={analyze} aria-label="Regenerate"><RefreshCw size={14} /></button>
                ) : (
                  <button type="button" className="link-btn" onClick={analyze}>Analyze</button>
                )}
              </div>
              {loading && <div className="ai-loading small"><span className="spinner dark" /> Analyzing…</div>}
              {error && <p className="modal-error">{error}</p>}
              {summary && !loading && (
                <>
                  <p className="ai-summary">{summary.summary}</p>
                  <div className="ai-summary-stats">
                    <div><span>Risk score</span><b>{summary.riskScore}/100</b></div>
                    <div><span>Suggested priority</span><b>{summary.suggestedPriority}</b></div>
                  </div>
                  <div className="ai-callout"><Lightbulb size={15} /> <span><b>Next best action:</b> {summary.nextBestAction}</span></div>
                </>
              )}
            </div>

            <button type="button" className="outline-button full" onClick={() => setShowEmailModal(true)}><Sparkles size={16} /> Generate AI email</button>

            <div className="drawer-actions">
              <button type="button" className="outline-button" onClick={() => onEdit(lead)}><Pencil size={16} /> Edit</button>
              <button type="button" className="danger-button" onClick={() => onDelete(lead)}><Trash2 size={16} /> Delete</button>
            </div>

            <p className="drawer-footer-note">Added {new Date(lead.createdAt).toLocaleDateString("en-US", { day: "2-digit", month: "short", year: "numeric" })}</p>
          </div>
        </aside>
      </div>
      {showEmailModal && <EmailGeneratorModal lead={lead} onClose={() => setShowEmailModal(false)} />}
    </>
  );
}
