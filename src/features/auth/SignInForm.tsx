"use client";

import { useEffect, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, LoaderCircle, LockKeyhole, Mail } from "lucide-react";
import { createClient } from "@/lib/supabase/client";

export default function SignInForm() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [invitation, setInvitation] = useState<"none" | "ready" | "invalid">("none");
  const [error, setError] = useState("");
  const [resetSent, setResetSent] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const url = new URL(window.location.href);
    const callbackError = url.searchParams.get("error_code");
    if (callbackError) {
      window.history.replaceState(null, "", url.pathname);
      const message = callbackError === "otp_expired"
        ? "Your password link expired or was already used. Request a fresh link and open the newest email once."
        : "The password link could not be verified. Request a fresh link and try again.";
      const timer = window.setTimeout(() => setError(message), 0);
      return () => window.clearTimeout(timer);
    }

    const hash = new URLSearchParams(url.hash.slice(1));
    const linkType = hash.get("type");
    if (linkType !== "invite" && linkType !== "recovery") return;

    let active = true;
    async function loadInvitation() {
      try {
        const supabase = createClient();
        const { data, error: sessionError } = await supabase.auth.getSession();
        if (!active) return;

        window.history.replaceState(null, "", `${window.location.pathname}${window.location.search}`);
        if (sessionError || !data.session?.user) {
          setInvitation("invalid");
          setError("This password link has expired or was already used. Request another password link below.");
          return;
        }

        setEmail(data.session.user.email ?? "");
        setInvitation("ready");
      } catch {
        if (!active) return;
        window.history.replaceState(null, "", `${window.location.pathname}${window.location.search}`);
        setInvitation("invalid");
        setError("The password link could not be verified. Request another password link below.");
      }
    }

    void loadInvitation();
    return () => { active = false; };
  }, []);

  async function requestPasswordReset() {
    setError("");
    setResetSent(false);
    if (!email.trim()) {
      setError("Enter your work email first, then request a password link.");
      return;
    }

    setBusy(true);
    try {
      const supabase = createClient();
      const { error: resetError } = await supabase.auth.resetPasswordForEmail(email.trim(), {
        redirectTo: `${window.location.origin}/login`,
      });
      if (resetError) {
        const code = (resetError as { code?: string }).code?.toLowerCase() ?? "";
        const message = resetError.message.toLowerCase();
        if (code.includes("rate_limit") || message.includes("rate limit") || message.includes("too many")) {
          setError("Supabase has reached its hourly Auth email limit. Wait until one hour after the last Auth email, then request one reset link.");
        } else {
          setError("The password link could not be sent. Try again shortly or contact your administrator.");
        }
        return;
      }
      setResetSent(true);
    } catch {
      setError("The password service is unavailable. Try again shortly.");
    } finally {
      setBusy(false);
    }
  }

  async function signIn(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");

    try {
      const supabase = createClient();
      if (invitation === "ready") {
        if (password.length < 8) {
          setError("Use a password with at least 8 characters.");
          return;
        }
        if (password !== confirmPassword) {
          setError("The passwords do not match.");
          return;
        }

        const { error: updateError } = await supabase.auth.updateUser({ password });
        if (updateError) {
          setError("The password could not be saved. Please try the invitation link again.");
          return;
        }

        router.replace("/");
        router.refresh();
        return;
      }

      if (invitation === "invalid") return;

      const { error: authError } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      });

      if (authError) {
        setError("Sign-in failed. Check your details or contact your company administrator.");
        return;
      }

      router.replace("/");
      router.refresh();
    } catch {
      setError("The sign-in service is unavailable. Try again shortly.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className="auth-form" onSubmit={signIn}>
      {invitation === "ready" && <p className="auth-form-note">Finish setting up your account for {email}.</p>}
      <label htmlFor="sign-in-email">Work email</label>
      <div className="auth-input-wrap"><Mail size={16} /><input id="sign-in-email" type="email" autoComplete="username" required readOnly={invitation === "ready"} value={email} onChange={(event) => setEmail(event.target.value)} placeholder="name@company.com" /></div>
      <label htmlFor="sign-in-password">{invitation === "ready" ? "Create password" : "Password"}</label>
      <div className="auth-input-wrap"><LockKeyhole size={16} /><input id="sign-in-password" type="password" autoComplete={invitation === "ready" ? "new-password" : "current-password"} required minLength={invitation === "ready" ? 8 : undefined} value={password} onChange={(event) => setPassword(event.target.value)} placeholder={invitation === "ready" ? "At least 8 characters" : "Enter your password"} /></div>
      {invitation === "ready" && <><label htmlFor="confirm-password">Confirm password</label><div className="auth-input-wrap"><LockKeyhole size={16} /><input id="confirm-password" type="password" autoComplete="new-password" required minLength={8} value={confirmPassword} onChange={(event) => setConfirmPassword(event.target.value)} placeholder="Enter your password again" /></div></>}
      {error && <p className="auth-error" role="alert">{error}</p>}
      {resetSent && <p className="auth-form-note" role="status">If the account exists, Supabase sent a password link to {email.trim()}.</p>}
      <button type="submit" className="auth-submit" disabled={busy || invitation === "invalid"}>{busy ? <LoaderCircle className="auth-spinner" size={16} /> : null}{busy ? invitation === "ready" ? "Saving password…" : "Signing in…" : invitation === "ready" ? "Activate account" : "Sign in"}{!busy && <ArrowRight size={16} />}</button>
      {invitation === "none" && <button type="button" className="auth-reset-link" onClick={requestPasswordReset} disabled={busy}>Forgot password?</button>}
      {invitation !== "ready" && <p className="auth-form-note">Access is created by your company administrator. Public sign-up is disabled.</p>}
    </form>
  );
}
