import { NextResponse } from "next/server";
import { createServerSupabaseClient, createServiceRoleClient } from "@/lib/supabase/server";
import { isSupabaseAdminConfigured } from "@/lib/env";
import { getClientIp } from "@/lib/security/rate-limit";

export async function POST(request: Request) {
  if (!isSupabaseAdminConfigured()) {
    return NextResponse.json({ synced: false });
  }

  const supabase = await createServerSupabaseClient();
  const { data: authData } = (await supabase?.auth.getUser()) ?? { data: { user: null } };
  if (!authData.user) {
    return NextResponse.json({ error: "Authentication required" }, { status: 401 });
  }

  const db = createServiceRoleClient()!;
  const body = (await request.json().catch(() => ({}))) as {
    fullName?: string;
    businessName?: string;
    phone?: string;
  };

  const user = authData.user;
  const fullName =
    body.fullName?.trim() ||
    (user.user_metadata?.full_name as string | undefined)?.trim() ||
    user.email?.split("@")[0] ||
    "User";
  const businessName =
    body.businessName?.trim() ||
    (user.user_metadata?.business_name as string | undefined)?.trim() ||
    null;
  const phone =
    body.phone?.trim() ||
    user.phone ||
    (user.user_metadata?.phone as string | undefined)?.trim() ||
    null;

  // Check if user holds an active admin role
  const { data: membership } = await db
    .from("admin_memberships")
    .select("is_active, admin_roles(slug)")
    .eq("user_id", user.id)
    .eq("is_active", true)
    .maybeSingle();

  const roleObj = membership?.admin_roles
    ? Array.isArray(membership.admin_roles)
      ? membership.admin_roles[0]
      : membership.admin_roles
    : null;
  const roleSlug = roleObj?.slug || "customer";

  await db.from("profiles").upsert(
    {
      id: user.id,
      full_name: fullName,
      business_name: businessName,
      email: user.email ?? null,
      phone,
    },
    { onConflict: "id" }
  );

  // Update public.users if migration 0007 has been applied
  const ip = getClientIp(request);
  const { data: existingUser } = await db
    .from("users")
    .select("login_count")
    .eq("id", user.id)
    .maybeSingle();

  const { error: usersErr } = await db.from("users").upsert(
    {
      id: user.id,
      email: user.email ?? null,
      full_name: fullName,
      business_name: businessName,
      phone,
      role: roleSlug,
      auth_provider: (user.app_metadata?.provider as string) || "email",
      email_verified: Boolean(user.email_confirmed_at),
      last_sign_in_at: user.last_sign_in_at || new Date().toISOString(),
      last_login_ip: ip,
      login_count: existingUser ? existingUser.login_count + 1 : 1,
    },
    { onConflict: "id" }
  );

  return NextResponse.json({
    synced: !usersErr,
    role: roleSlug,
    error: usersErr ? usersErr.message : undefined,
  });
}
