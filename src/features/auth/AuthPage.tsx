import Link from "next/link";
import { CircleCheck, LockKeyhole, ShieldCheck } from "lucide-react";
import SignInForm from "@/features/auth/SignInForm";

type AuthPageMode = "sign-in" | "unconfigured" | "pending" | "unavailable";

const messages: Record<Exclude<AuthPageMode, "sign-in">, { title: string; body: string }> = {
  unconfigured: {
    title: "Authentication setup required",
    body: "The Supabase project URL and publishable key are not configured for this deployment.",
  },
  pending: {
    title: "Company access is pending",
    body: "Your account is signed in, but it has not been assigned to an active company workspace. Contact your company administrator.",
  },
  unavailable: {
    title: "Workspace access could not be checked",
    body: "The company membership service did not respond. Try again shortly or contact your administrator.",
  },
};

export default function AuthPage({ mode }: { mode: AuthPageMode }) {
  const notice = mode === "sign-in" ? null : messages[mode];

  return (
    <main className="auth-shell">
      <section className="auth-card" aria-labelledby="auth-title">
        <div className="auth-brand"><span><ShieldCheck size={24} /></span><div><strong>Safeguard</strong><small>HEALTH · SAFETY · ENVIRONMENT</small></div></div>
        <div className="auth-intro"><span className="auth-eyebrow"><LockKeyhole size={13} /> SECURE WORKSPACE</span><h1 id="auth-title">{notice?.title ?? "Sign in to Safeguard"}</h1><p>{notice?.body ?? "Use your company account to access assigned HSE and project records."}</p></div>
        {mode === "sign-in" ? <SignInForm /> : <div className="auth-notice"><CircleCheck size={18} /><span>{mode === "pending" ? "Your credentials were verified; a workspace assignment is still needed." : "No project data has been loaded in this view."}</span></div>}
        <footer className="auth-footer"><span>Safeguard · HSE Management System</span>{process.env.NODE_ENV !== "production" && <Link href="/">Return to local preview</Link>}</footer>
      </section>
      <p className="auth-security-note"><LockKeyhole size={14} /> Workspace data is protected by account and project access policies.</p>
    </main>
  );
}
