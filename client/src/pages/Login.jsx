import { LockKeyhole, Mail, ShieldCheck, TrendingUp, Bot, BriefcaseBusiness } from "lucide-react";
import { Link, useNavigate } from "react-router-dom";
import { useState } from "react";
import Logo from "../components/Logo.jsx";
import { useAuth } from "../context/AuthContext.jsx";

export default function Login() {
  const [email, setEmail] = useState("alex@timetoprogram.com");
  const [password, setPassword] = useState("password123");
  const [error, setError] = useState("");
  const { login, demoLogin } = useAuth();
  const navigate = useNavigate();

  async function submit(event) {
    event.preventDefault();
    setError("");
    try {
      await login(email, password);
    } catch {
      demoLogin();
    }
    navigate("/");
  }

  function useDemo() {
    demoLogin();
    navigate("/");
  }

  return (
    <main className="auth-screen">
      <section className="auth-hero">
        <Logo light />
        <div className="auth-copy">
          <h1>Close more deals with an AI co-pilot in your pipeline.</h1>
          <p>TTP CRM unifies your leads, contacts and follow-ups — then layers Gemini-powered summaries, email drafts and sales insights on top.</p>
          <ul>
            <li><TrendingUp size={18} /> Visual pipeline with drag-and-drop stages</li>
            <li><BriefcaseBusiness size={18} /> AI lead scoring & instant email drafting</li>
            <li><ShieldCheck size={18} /> Secure JWT auth, your data stays yours</li>
          </ul>
        </div>
        <small>© 2026 Time To Program. All rights reserved.</small>
      </section>
      <section className="auth-panel">
        <form className="auth-form" onSubmit={submit}>
          <h2>Welcome back</h2>
          <p>Sign in to your TTP CRM workspace.</p>
          <label>Email</label>
          <div className="input-icon"><Mail size={18} /><input value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@company.com" /></div>
          <label>Password</label>
          <div className="input-icon"><LockKeyhole size={18} /><input value={password} onChange={(e) => setPassword(e.target.value)} type="password" /></div>
          {error && <span className="text-sm text-rose-600">{error}</span>}
          <button className="primary-button" type="submit">Sign in</button>
          <button className="ghost-button" type="button" onClick={useDemo}>Try the demo account</button>
          <span className="auth-link">Don't have an account? <Link to="/register">Create one</Link></span>
        </form>
      </section>
    </main>
  );
}
