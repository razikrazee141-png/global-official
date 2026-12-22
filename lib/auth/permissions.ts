import type { AdminRoleSlug, PermissionCode } from "@/types/database";
import { createServerSupabaseClient, createServiceRoleClient } from "@/lib/supabase/server";

export const ROLE_PERMISSION_MAP: Record<AdminRoleSlug, PermissionCode[]> = {
  super_admin: [
    "orders.read",
    "orders.create_offline",
    "orders.update",
    "orders.status_only",
    "production.update",
    "production.media",
    "products.read",
    "products.manage",
    "products.delete_permanent",
    "payments.read",
    "payments.manage",
    "payments.refund",
    "invoices.generate",
    "whatsapp.send",
    "whatsapp.manage",
    "reports.view",
    "reports.export",
    "admins.manage",
    "settings.manage",
  ],
  order_manager: [
    "orders.read",
    "orders.create_offline",
    "orders.update",
    "products.read",
    "whatsapp.send",
    "invoices.generate",
  ],
  production_manager: [
    "orders.read",
    "products.read",
    "production.update",
    "production.media",
  ],
  accounts_manager: [
    "orders.read",
    "products.read",
    "payments.read",
    "payments.manage",
    "payments.refund",
    "invoices.generate",
    "reports.view",
    "reports.export",
  ],
  product_manager: ["products.read", "products.manage"],
  support_staff: ["orders.read", "products.read", "whatsapp.send"],
  order_status_staff: ["orders.read", "orders.status_only"],
};

export function roleHasPermission(role: AdminRoleSlug, permission: PermissionCode): boolean {
  const list = ROLE_PERMISSION_MAP[role];
  return Array.isArray(list) && list.includes(permission);
}

export interface AdminSessionContext {
  userId: string;
  email: string | null;
  fullName: string;
  roleSlug: AdminRoleSlug;
  roleName: string;
  permissions: PermissionCode[];
}

export async function getAuthenticatedUser() {
  const supabase = await createServerSupabaseClient();
  if (!supabase) return null;
  const { data, error } = await supabase.auth.getUser();
  if (error || !data.user) return null;
  return data.user;
}

export async function getAdminSessionContext(): Promise<AdminSessionContext | null> {
  const user = await getAuthenticatedUser();
  if (!user) return null;

  const adminDb = createServiceRoleClient();
  const client = adminDb ?? (await createServerSupabaseClient());
  if (!client) return null;

  const { data: membership, error } = await client
    .from("admin_memberships")
    .select(
      `
      is_active,
      admin_roles (
        id,
        slug,
        name
      )
    `
    )
    .eq("user_id", user.id)
    .eq("is_active", true)
    .maybeSingle();

  if (error || !membership || !membership.admin_roles) {
    return null;
  }

  const roleObj = Array.isArray(membership.admin_roles)
    ? membership.admin_roles[0]
    : membership.admin_roles;

  if (!roleObj) return null;
  const roleSlug = roleObj.slug as AdminRoleSlug;

  // Fetch permissions assigned in DB; fall back to canonical map if empty
  const { data: rolePerms } = await client
    .from("role_permissions")
    .select("permissions(code)")
    .eq("role_id", roleObj.id);

  const dbPermissions =
    rolePerms
      ?.map((row) => {
        const perm = Array.isArray(row.permissions) ? row.permissions[0] : row.permissions;
        return perm?.code as PermissionCode | undefined;
      })
      .filter((c): c is PermissionCode => Boolean(c)) ?? [];

  const permissions =
    roleSlug === "super_admin"
      ? ROLE_PERMISSION_MAP.super_admin
      : dbPermissions.length > 0
      ? dbPermissions
      : ROLE_PERMISSION_MAP[roleSlug] ?? [];

  const { data: profile } = await client
    .from("profiles")
    .select("full_name")
    .eq("id", user.id)
    .maybeSingle();

  return {
    userId: user.id,
    email: user.email ?? null,
    fullName: profile?.full_name || user.email || "Admin",
    roleSlug,
    roleName: roleObj.name,
    permissions,
  };
}

export async function requireAdminPermission(
  requiredPermission: PermissionCode
): Promise<{ ok: true; context: AdminSessionContext } | { ok: false; status: number; error: string }> {
  const user = await getAuthenticatedUser();
  if (!user) {
    return { ok: false, status: 401, error: "Authentication required" };
  }

  const context = await getAdminSessionContext();
  if (!context) {
    return { ok: false, status: 403, error: "Admin membership required" };
  }

  if (context.roleSlug !== "super_admin" && !context.permissions.includes(requiredPermission)) {
    return {
      ok: false,
      status: 403,
      error: `Missing required permission: ${requiredPermission}`,
    };
  }

  return { ok: true, context };
}
