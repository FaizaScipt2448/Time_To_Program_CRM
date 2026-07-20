import { Mail, LockKeyhole, UserRound } from "lucide-react";
import { Link, useNavigate } from "react-router-dom";
import { useState } from "react";
import Logo from "../components/Logo.jsx";
import { useAuth } from "../context/AuthContext.jsx";

export default function Register() {
  const [form, setForm] = useState({ name: "Alex", email: "alex@timetoprogram.com", password: "password123" });
  const { register, demoLogin } = useAuth();
  const navigate = useNavigate();

  async function submit(event) {
    event.preventDefault();
    try {
      await register(form);
    } catch {
      demoLogin();
    }
    navigate("/");
  }

  return (
    <main className="auth-screen">
      <section className="auth-hero">
        <Logo light />
        <div className="auth-copy">
          <h1>Launch a cleaner revenue workspace.</h1>
          <p>Track leads, pipeline stages, contacts, follow-ups and AI sales insights from one focused SaaS dashboard.</p>
        </div>
      </section>
      <section className="auth-panel">
        <form className="auth-form" onSubmit={submit}>
          <h2>Create account</h2>
          <p>Start your TTP CRM workspace.</p>
          <label>Full name</label>
          <div className="input-icon"><UserRound size={18} /><input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></div>
          <label>Email</label>
          <div className="input-icon"><Mail size={18} /><input value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} /></div>
          <label>Password</label>
          <div className="input-icon"><LockKeyhole size={18} /><input value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} type="password" /></div>
          <button className="primary-button" type="submit">Create account</button>
          <span className="auth-link">Already have an account? <Link to="/login">Sign in</Link></span>
        </form>
      </section>
    </main>
  );
}
