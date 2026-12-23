import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";

export const runtime = "nodejs";

type InvitationRequest = {
  email?: unknown;
  displayName?: unknown;
};

export async function POST(request: Request) {
  const origin = request.headers.get("origin");
  if (!origin || new URL(origin).origin !== new URL(request.url).origin) {
    return Response.json({ error: "Request origin was not accepted." }, { status: 403 });
  }

  const supabase = await createClient();
  const { data: claimsData, error: claimsError } = await supabase.auth.getClaims();
  if (claimsError || !claimsData?.claims?.sub) {
    return Response.json({ error: "Sign in with a platform administrator account first." }, { status: 401 });
  }

  const { data: isPlatformAdmin, error: adminCheckError } = await supabase.rpc("is_platform_admin");
  if (adminCheckError) {
    return Response.json({ error: "Platform administrator access could not be verified." }, { status: 503 });
  }
  if (!isPlatformAdmin) {
    return Response.json({ error: "Platform administrator access required." }, { status: 403 });
  }

  const admin = createAdminClient();
  if (!admin) {
    return Response.json({ error: "User invitations need the server-only SUPABASE_SERVICE_ROLE_KEY setting." }, { status: 503 });
  }

  let body: InvitationRequest;
  try {
    body = await request.json() as InvitationRequest;
  } catch {
    return Response.json({ error: "A valid JSON invitation request is required." }, { status: 400 });
  }

  const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
  const displayName = typeof body.displayName === "string" ? body.displayName.trim() : "";
  if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return Response.json({ error: "Enter a valid work email address." }, { status: 400 });
  }
  if (displayName.length > 120) {
    return Response.json({ error: "Display name must be 120 characters or fewer." }, { status: 400 });
  }

  const appUrl = process.env.HSE_APP_URL?.trim()
    || (process.env.NODE_ENV === "production" ? "" : "http://localhost:3000");
  if (!appUrl) {
    return Response.json({ error: "Set HSE_APP_URL to the application origin before sending invitations." }, { status: 503 });
  }

  const { data, error } = await admin.auth.admin.inviteUserByEmail(email, {
    redirectTo: new URL("/login", appUrl).toString(),
    data: displayName ? { full_name: displayName } : undefined,
  });

  if (error) {
    const alreadyRegistered = /already.*(registered|exists)|user.*exists/i.test(error.message);
    return Response.json(
      { error: alreadyRegistered ? "This email already has an Auth account. Select it below and assign a role." : "Supabase could not send the user invitation." },
      { status: alreadyRegistered ? 409 : 502 },
    );
  }

  return Response.json({ userId: data.user.id, email: data.user.email }, { status: 201 });
}
