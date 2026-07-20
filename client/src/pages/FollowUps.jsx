import { useEffect, useMemo, useState } from "react";
import { AlertTriangle, Building2, Calendar, CheckCircle2, Circle, CircleDot, Clock, Plus } from "lucide-react";
import { api } from "../api.js";
import FollowUpModal from "../components/FollowUpModal.jsx";
import RowMenu from "../components/RowMenu.jsx";

const TABS = ["All", "Pending", "In Progress", "Completed"];

function idOf(task) {
  return task._id || task.id;
}

function formatDate(dateStr) {
  return new Date(dateStr).toLocaleDateString("en-US", { day: "2-digit", month: "short", year: "numeric" });
}

function isOverdue(task) {
  return task.status !== "Completed" && task.dueDate && new Date(task.dueDate).getTime() < Date.now();
}

function StatusIcon({ status }) {
  if (status === "Completed") return <CheckCircle2 size={18} className="status-icon completed" />;
  if (status === "In Progress") return <CircleDot size={18} className="status-icon in-progress" />;
  return <Circle size={18} className="status-icon pending" />;
}

export default function FollowUps() {
  const [tasks, setTasks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState("All");
  const [modalTask, setModalTask] = useState(undefined);
  const [showModal, setShowModal] = useState(false);

  async function load() {
    const { data } = await api.get("/crm/followups");
    setTasks(data.followUps);
    setLoading(false);
  }

  useEffect(() => {
    load();
  }, []);

  const stats = useMemo(() => {
    const completed = tasks.filter((t) => t.status === "Completed").length;
    const pending = tasks.filter((t) => t.status === "Pending").length;
    const overdue = tasks.filter(isOverdue).length;
    return { total: tasks.length, pending, overdue, completed };
  }, [tasks]);

  const percentDone = stats.total ? Math.round((stats.completed / stats.total) * 100) : 0;

  const tabFiltered = useMemo(() => (tab === "All" ? tasks : tasks.filter((t) => t.status === tab)), [tasks, tab]);

  const groups = useMemo(() => {
    const overdue = tabFiltered.filter(isOverdue).sort((a, b) => new Date(a.dueDate) - new Date(b.dueDate));
    const upcoming = tabFiltered
      .filter((t) => t.status !== "Completed" && !isOverdue(t))
      .sort((a, b) => new Date(a.dueDate) - new Date(b.dueDate));
    const completed = tabFiltered.filter((t) => t.status === "Completed").sort((a, b) => new Date(b.updatedAt) - new Date(a.updatedAt));
    return [
      { key: "OVERDUE", items: overdue },
      { key: "UPCOMING", items: upcoming },
      { key: "COMPLETED", items: completed }
    ].filter((group) => group.items.length > 0);
  }, [tabFiltered]);

  function openCreate() {
    setModalTask(undefined);
    setShowModal(true);
  }

  function openEdit(task) {
    setModalTask(task);
    setShowModal(true);
  }

  async function handleSubmit(payload) {
    const id = modalTask && idOf(modalTask);
    if (id) await api.patch(`/crm/followups/${id}`, payload);
    else await api.post("/crm/followups", payload);
    await load();
  }

  async function handleDelete(task) {
    if (!window.confirm("Delete this task?")) return;
    await api.delete(`/crm/followups/${idOf(task)}`);
    await load();
  }

  async function setStatus(task, status) {
    const id = idOf(task);
    setTasks((prev) => prev.map((t) => (idOf(t) === id ? { ...t, status } : t)));
    await api.patch(`/crm/followups/${id}`, { status });
  }

  function cycleStatus(task) {
    const next = task.status === "Pending" ? "In Progress" : task.status === "In Progress" ? "Completed" : "Pending";
    setStatus(task, next);
  }

  function rowMenuItems(task) {
    return [
      { label: "Mark pending", onClick: () => setStatus(task, "Pending") },
      { label: "Mark in progress", onClick: () => setStatus(task, "In Progress") },
      { label: "Mark completed", onClick: () => setStatus(task, "Completed") },
      { label: "Edit", onClick: () => openEdit(task) },
      { label: "Delete", onClick: () => handleDelete(task), danger: true }
    ];
  }

  return (
    <div className="simple-page" style={{ maxWidth: "1320px" }}>
      {showModal && <FollowUpModal task={modalTask} onClose={() => setShowModal(false)} onSubmit={handleSubmit} />}

      <div className="page-heading">
        <div>
          <h1>Follow-ups</h1>
          <p className="card-subtitle">Stay on top of every commitment.</p>
        </div>
        <button className="primary-button small" onClick={openCreate}><Plus size={18} /> Add task</button>
      </div>

      <div className="stat-row">
        <div className="stat-card"><span className="stat-icon blue"><Calendar size={20} /></span><div><span>Total tasks</span><b>{stats.total}</b></div></div>
        <div className="stat-card"><span className="stat-icon teal"><Circle size={20} /></span><div><span>Pending</span><b>{stats.pending}</b></div></div>
        <div className="stat-card"><span className="stat-icon amber-icon"><AlertTriangle size={20} /></span><div><span>Overdue</span><b>{stats.overdue}</b></div></div>
        <div className="stat-card highlight"><span className="stat-icon on-dark"><CheckCircle2 size={20} /></span><div><span>Completed</span><b>{stats.completed}</b></div></div>
      </div>

      <section className="card progress-card">
        <div className="progress-head">
          <span>{stats.completed} of {stats.total} tasks done</span>
          <b>{percentDone}%</b>
        </div>
        <div className="progress-bar"><i style={{ width: `${percentDone}%` }} /></div>
      </section>

      <div className="tab-row">
        {TABS.map((t) => (
          <button type="button" key={t} className={`tab-pill ${tab === t ? "active" : ""}`} onClick={() => setTab(t)}>{t}</button>
        ))}
      </div>

      <section className="card task-list">
        {groups.map((group) => (
          <div className="task-group" key={group.key}>
            <div className={`task-group-head ${group.key.toLowerCase()}`}>{group.key} <b>{group.items.length}</b></div>
            {group.items.map((task) => {
              const id = idOf(task);
              const overdue = isOverdue(task);
              return (
                <div className={`task-row priority-${(task.priority || "Medium").toLowerCase()} ${task.status === "Completed" ? "done" : ""}`} key={id}>
                  <button type="button" className="icon-btn task-status-btn" onClick={() => cycleStatus(task)} aria-label="Cycle status">
                    <StatusIcon status={task.status} />
                  </button>
                  <div className="task-row-body">
                    <b>{task.title}</b>
                    {task.description && <p className="task-description">{task.description}</p>}
                    <div className="task-badges">
                      {overdue ? (
                        <span className="task-date overdue"><AlertTriangle size={13} /> Overdue · {formatDate(task.dueDate)}</span>
                      ) : (
                        <span className="task-date"><Clock size={13} /> {formatDate(task.dueDate)}</span>
                      )}
                      <span className={`badge ${(task.priority || "Medium").toLowerCase()}`}>{task.priority || "Medium"}</span>
                      <span className={`status-pill ${task.status.replace(" ", "-").toLowerCase()}`}>{task.status}</span>
                      {task.relatedTo && <span className="task-related"><Building2 size={12} /> {task.relatedTo}</span>}
                    </div>
                  </div>
                  <RowMenu items={rowMenuItems(task)} />
                </div>
              );
            })}
          </div>
        ))}
        {!loading && groups.length === 0 && <p className="empty-state">No follow-up tasks yet.</p>}
      </section>
    </div>
  );
}
