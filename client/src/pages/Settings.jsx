import { LockKeyhole, Mail, Save, UserRound } from "lucide-react";
import { useState } from "react";
import { useAuth } from "../context/AuthContext.jsx";

export default function Settings() {
  const { user, updateProfile, changePassword } = useAuth();
  const [form, setForm] = useState({ name: user?.name || "Alex", company: user?.company || "", avatar: user?.avatar || "" });
  const [saved, setSaved] = useState("");
  const [saving, setSaving] = useState(false);

  const [passwordForm, setPasswordForm] = useState({ currentPassword: "", newPassword: "", confirmPassword: "" });
  const [passwordMessage, setPasswordMessage] = useState("");
  const [passwordError, setPasswordError] = useState("");
  const [changingPassword, setChangingPassword] = useState(false);

  async function save(event) {
    event.preventDefault();
    setSaving(true);
    setSaved("");
    try {
      await updateProfile({ name: form.name, company: form.company, avatar: form.avatar });
      setSaved("Changes saved");
    } catch {
      setSaved("Couldn't save changes. Please try again.");
    } finally {
      setSaving(false);
    }
  }

  async function updatePassword(event) {
    event.preventDefault();
    setPasswordError("");
    setPasswordMessage("");
    if (passwordForm.newPassword !== passwordForm.confirmPassword) {
      setPasswordError("New password and confirmation don't match.");
      return;
    }
    setChangingPassword(true);
    try {
      await changePassword({ currentPassword: passwordForm.currentPassword, newPassword: passwordForm.newPassword });
      setPasswordMessage("Password updated");
      setPasswordForm({ currentPassword: "", newPassword: "", confirmPassword: "" });
    } catch (err) {
      setPasswordError(err?.response?.data?.message || "Couldn't update password.");
    } finally {
      setChangingPassword(false);
    }
  }

  return (
    <div className="settings-page">
      <div className="settings-heading">
        <h1>Settings</h1>
        <p>Manage your account and integrations.</p>
      </div>
      <section className="settings-card">
        <div className="section-title"><span className="soft-icon"><UserRound size={20} /></span><div><h2>Profile</h2><p>Update your personal information.</p></div></div>
        <form onSubmit={save}>
          <div className="profile-strip"><span>{form.name[0] || "A"}</span><div><b>{form.name}</b><p>{user?.email || "alex@timetoprogram.com"}</p></div></div>
          <label>Full name</label>
          <input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
          <div className="two-col">
            <div><label>Company</label><input placeholder="Your company" value={form.company} onChange={(e) => setForm({ ...form, company: e.target.value })} /></div>
            <div><label>Email address</label><div className="disabled-input"><Mail size={17} /> {user?.email || "alex@timetoprogram.com"}</div><small>Email can't be changed — contact support if needed.</small></div>
          </div>
          <label>Avatar URL</label>
          <input placeholder="https://example.com/photo.jpg" value={form.avatar} onChange={(e) => setForm({ ...form, avatar: e.target.value })} />
          <div className="form-footer">{saved && <span>{saved}</span>}<button className="primary-button small" disabled={saving}>{saving ? <span className="spinner dark" /> : <><Save size={17} /> Save changes</>}</button></div>
        </form>
      </section>
      <section className="settings-card">
        <div className="section-title"><span className="soft-icon"><LockKeyhole size={20} /></span><div><h2>Security</h2><p>Change your password.</p></div></div>
        <form onSubmit={updatePassword}>
          <label>Current password</label>
          <input placeholder="Current password" type="password" value={passwordForm.currentPassword} onChange={(e) => setPasswordForm({ ...passwordForm, currentPassword: e.target.value })} />
          <div className="two-col">
            <div><label>New password</label><input placeholder="Min. 6 characters" type="password" value={passwordForm.newPassword} onChange={(e) => setPasswordForm({ ...passwordForm, newPassword: e.target.value })} /></div>
            <div><label>Confirm new password</label><input placeholder="Re-enter password" type="password" value={passwordForm.confirmPassword} onChange={(e) => setPasswordForm({ ...passwordForm, confirmPassword: e.target.value })} /></div>
          </div>
          {passwordError && <p className="modal-error">{passwordError}</p>}
          <div className="form-footer">{passwordMessage && <span>{passwordMessage}</span>}<button type="submit" className="primary-button small" disabled={changingPassword}>{changingPassword ? <span className="spinner dark" /> : "Update password"}</button></div>
        </form>
      </section>
    </div>
  );
}
