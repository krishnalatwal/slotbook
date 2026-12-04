import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Button, Card, ErrorBox, Field, Notice, inputClass } from "../components/ui";
import { useAuth } from "../lib/auth";

export default function AuthPage() {
  const { signIn, signUp, user, configured } = useAuth();
  const navigate = useNavigate();
  const [mode, setMode] = useState("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);

  if (user) {
    navigate("/dashboard", { replace: true });
    return null;
  }

  const submit = async (e) => {
    e.preventDefault();
    setError("");
    setNotice("");
    setBusy(true);
    try {
      if (mode === "signup") {
        await signUp(email.trim(), password);
        setNotice(
          "Account created. Check your email to confirm it (if Supabase asks for confirmation), then sign in."
        );
        setMode("login");
      } else {
        await signIn(email.trim(), password);
        navigate("/dashboard");
      }
    } catch (err) {
      setError(err.message || "Something went wrong. Please try again.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mx-auto max-w-md">
      <h1 className="text-2xl font-bold text-slate-900">
        {mode === "login" ? "Sign in to your business" : "Create your business account"}
      </h1>
      <p className="mt-1 text-sm text-slate-500">
        Only business owners need an account. Customers book without one.
      </p>

      {!configured ? (
        <div className="mt-4">
          <ErrorBox message="Supabase is not configured yet. Add VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY to frontend/.env (see frontend/.env.example)." />
        </div>
      ) : null}

      <Card className="mt-6 p-5">
        <div className="mb-4 flex gap-2">
          <Button variant={mode === "login" ? "primary" : "outline"} onClick={() => setMode("login")}>
            Sign in
          </Button>
          <Button variant={mode === "signup" ? "primary" : "outline"} onClick={() => setMode("signup")}>
            Sign up
          </Button>
        </div>
        <form onSubmit={submit} className="space-y-4">
          <Field label="Email">
            <input
              type="email"
              required
              className={inputClass()}
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              autoComplete="email"
            />
          </Field>
          <Field label="Password" hint="At least 6 characters.">
            <input
              type="password"
              required
              minLength={6}
              className={inputClass()}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete={mode === "login" ? "current-password" : "new-password"}
            />
          </Field>
          <ErrorBox message={error} />
          {notice ? <Notice>{notice}</Notice> : null}
          <Button type="submit" disabled={busy} className="w-full">
            {busy ? "Please wait…" : mode === "login" ? "Sign in" : "Create account"}
          </Button>
        </form>
      </Card>
    </div>
  );
}
