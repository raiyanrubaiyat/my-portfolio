import { useState } from "react";
import { Link, Navigate, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../lib/auth.jsx";
import { Alert, AuthShell, Field, SubmitButton } from "../components/form.jsx";

export function Login() {
  const { user, loading, login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  if (!loading && user) return <Navigate to="/app" replace />;

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      await login(email, password);
      navigate(location.state?.from?.pathname || "/app", { replace: true });
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthShell
      title="Welcome"
      accent="back."
      lead="Sign in to run agents and approve draft entries."
      footer={
        <>
          New here?{" "}
          <Link to="/signup" className="text-mint hover:underline">
            Create an account
          </Link>
        </>
      }
    >
      <form onSubmit={submit} className="space-y-4">
        {error && <Alert>{error}</Alert>}
        <Field label="Email" type="email" value={email} onChange={setEmail} autoComplete="email" placeholder="you@firm.com" />
        <Field label="Password" type="password" value={password} onChange={setPassword} autoComplete="current-password" placeholder="••••••••" />
        <SubmitButton loading={busy}>Sign in</SubmitButton>
      </form>
    </AuthShell>
  );
}

export function Signup() {
  const { user, loading, signup } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({ name: "", email: "", password: "" });
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  if (!loading && user) return <Navigate to="/app" replace />;

  const set = (key) => (value) => setForm((f) => ({ ...f, [key]: value }));

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      await signup(form.name, form.email, form.password);
      navigate("/app", { replace: true });
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthShell
      title="Start with"
      accent="one workflow."
      lead="Free plan: 25 agent runs each month. No card needed."
      footer={
        <>
          Already have an account?{" "}
          <Link to="/login" className="text-mint hover:underline">
            Sign in
          </Link>
        </>
      }
    >
      <form onSubmit={submit} className="space-y-4">
        {error && <Alert>{error}</Alert>}
        <Field label="Name" value={form.name} onChange={set("name")} autoComplete="name" placeholder="Mira Rahman" />
        <Field label="Work email" type="email" value={form.email} onChange={set("email")} autoComplete="email" placeholder="you@firm.com" />
        <Field
          label="Password"
          type="password"
          value={form.password}
          onChange={set("password")}
          autoComplete="new-password"
          placeholder="At least 8 characters"
          hint="Use 8 characters or more."
        />
        <SubmitButton loading={busy}>Create account</SubmitButton>
      </form>
      <p className="text-center text-[11px] leading-relaxed text-white/25">
        By creating an account you agree that agents draft entries and people approve them.
      </p>
    </AuthShell>
  );
}
