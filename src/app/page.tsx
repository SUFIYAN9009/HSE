import AuthPage from "@/features/auth/AuthPage";
import AppShell from "@/components/layout/AppShell";
import { createClient } from "@/lib/supabase/server";
import { getSupabasePublicConfig } from "@/lib/supabase/env";
import { redirect } from "next/navigation";

export default async function Home() {
  if (!getSupabasePublicConfig()) {
    if (process.env.NODE_ENV !== "production") return <AppShell />;
    return <AuthPage mode="unconfigured" />;
  }

  const supabase = await createClient();
  const { data: claimsData, error: claimsError } = await supabase.auth.getClaims();
  const claims = claimsData?.claims;
  if (claimsError || !claims?.sub) redirect("/login");

  const { data: isPlatformAdmin, error: platformAdminError } = await supabase.rpc("is_platform_admin");
  const platformAdmin = !platformAdminError && isPlatformAdmin === true;

  const { data: memberships, error: membershipError } = await supabase
    .from("company_memberships")
    .select("id")
    .eq("user_id", claims.sub)
    .eq("is_active", true)
    .limit(1);

  if (membershipError) return <AuthPage mode="unavailable" />;
  if (!memberships?.length && !platformAdmin) return <AuthPage mode="pending" />;

  return <AppShell
    userEmail={typeof claims.email === "string" ? claims.email : undefined}
    platformAdmin={platformAdmin}
  />;
}
