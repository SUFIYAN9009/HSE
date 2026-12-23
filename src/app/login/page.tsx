import { redirect } from "next/navigation";
import AuthPage from "@/features/auth/AuthPage";
import { getSupabasePublicConfig } from "@/lib/supabase/env";
import { createClient } from "@/lib/supabase/server";

export default async function LoginPage() {
  if (!getSupabasePublicConfig()) return <AuthPage mode="unconfigured" />;

  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const claims = data?.claims;
  if (claims?.sub) redirect("/");

  return <AuthPage mode="sign-in" />;
}
