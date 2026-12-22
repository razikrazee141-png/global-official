import { NextResponse } from "next/server";
import { z } from "zod";
import { requireAdminPermission } from "@/lib/auth/permissions";
import { createServiceRoleClient } from "@/lib/supabase/server";
import { logAdminActivity } from "@/services/orders.service";

const createAdminSchema = z.object({
  email: z.string().email(),
  fullName: z.string().min(2),
  password: z.string().min(8),
  roleSlug: z.enum([
    "super_admin",
    "order_manager",
    "production_manager",
    "accounts_manager",
    "product_manager",
    "support_staff",
    "order_status_staff",
  ]),
});

const toggleSchema = z.object({
  membershipId: z.string().uuid(),
  isActive: z.boolean().optional(),
  roleId: z.string().uuid().optional(),
});

export async function GET() {
  const auth = await requireAdminPermission("admins.manage");
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const db = createServiceRoleClient();
  if (!db) {
    return NextResponse.json({ error: "Database unavailable" }, { status: 503 });
  }

  const [{ data: memberships }, { data: roles }] = await Promise.all([
    db
      .from("admin_memberships")
      .select("*, profile:profiles!admin_memberships_user_id_fkey(full_name, email), role:admin_roles(*)")
      .order("created_at", { ascending: false }),
    db.from("admin_roles").select("*").order("name", { ascending: true }),
  ]);

  return NextResponse.json({ memberships: memberships || [], roles: roles || [] });
}

export async function POST(request: Request) {
  const auth = await requireAdminPermission("admins.manage");
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const body = await request.json().catch(() => null);
  const parsed = createAdminSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message || "Invalid admin input" }, { status: 400 });
  }

  const db = createServiceRoleClient();
  if (!db) {
    return NextResponse.json({ error: "Database unavailable" }, { status: 503 });
  }

  const { data: role } = await db
    .from("admin_roles")
    .select("id")
    .eq("slug", parsed.data.roleSlug)
    .single();

  if (!role) {
    return NextResponse.json({ error: "Role not found" }, { status: 404 });
  }

  const { data: createdUser, error: userErr } = await db.auth.admin.createUser({
    email: parsed.data.email,
    password: parsed.data.password,
    email_confirm: true,
    user_metadata: { full_name: parsed.data.fullName },
  });

  if (userErr || !createdUser.user) {
    return NextResponse.json({ error: userErr?.message || "Failed to create admin user" }, { status: 500 });
  }

  await db.from("profiles").upsert({
    id: createdUser.user.id,
    full_name: parsed.data.fullName,
    email: parsed.data.email,
  });

  await db
    .from("users")
    .upsert({
      id: createdUser.user.id,
      email: parsed.data.email,
      full_name: parsed.data.fullName,
      role: parsed.data.roleSlug,
      email_verified: true,
    })
    .then(() => undefined, () => undefined);

  const { data: membership, error: memErr } = await db
    .from("admin_memberships")
    .insert({
      user_id: createdUser.user.id,
      role_id: role.id,
      is_active: true,
      created_by: auth.context.userId,
    })
    .select("*")
    .single();

  if (memErr) {
    return NextResponse.json({ error: memErr.message }, { status: 500 });
  }

  await logAdminActivity({
    adminUserId: auth.context.userId,
    action: "admin.create",
    entityType: "admin_membership",
    entityId: membership.id,
    details: { email: parsed.data.email, roleSlug: parsed.data.roleSlug },
  });

  return NextResponse.json({ membership }, { status: 201 });
}

export async function PATCH(request: Request) {
  const auth = await requireAdminPermission("admins.manage");
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const body = await request.json().catch(() => null);
  const parsed = toggleSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid update payload" }, { status: 400 });
  }

  const db = createServiceRoleClient();
  if (!db) {
    return NextResponse.json({ error: "Database unavailable" }, { status: 503 });
  }

  const patch: Record<string, unknown> = {};
  if (parsed.data.isActive !== undefined) patch.is_active = parsed.data.isActive;
  if (parsed.data.roleId !== undefined) patch.role_id = parsed.data.roleId;

  const { data, error } = await db
    .from("admin_memberships")
    .update(patch)
    .eq("id", parsed.data.membershipId)
    .select("*")
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  await logAdminActivity({
    adminUserId: auth.context.userId,
    action: "admin.update",
    entityType: "admin_membership",
    entityId: parsed.data.membershipId,
    details: patch,
  });

  return NextResponse.json({ membership: data });
}
