import fs from "node:fs";
import path from "node:path";
import { createClient } from "@supabase/supabase-js";

function loadEnvLocal() {
  const envPath = path.join(process.cwd(), ".env.local");
  if (!fs.existsSync(envPath)) return;
  const lines = fs.readFileSync(envPath, "utf8").split(/\r?\n/);
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const idx = trimmed.indexOf("=");
    if (idx <= 0) continue;
    const key = trimmed.slice(0, idx).trim();
    const val = trimmed.slice(idx + 1).trim();
    if (!process.env[key]) process.env[key] = val;
  }
}

loadEnvLocal();

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const secretKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!url || !secretKey) {
  console.error("Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY in .env.local");
  process.exit(1);
}

const db = createClient(url, secretKey, {
  auth: { autoRefreshToken: false, persistSession: false },
});

async function main() {
  const tables = [
    "users",
    "profiles",
    "addresses",
    "admin_roles",
    "permissions",
    "role_permissions",
    "admin_memberships",
    "categories",
    "products",
    "product_images",
    "carts",
    "cart_items",
    "orders",
    "order_items",
    "order_status_history",
    "order_files",
    "order_media",
    "payments",
    "refunds",
    "payment_events",
    "whatsapp_logs",
    "notification_templates",
    "delivery_records",
    "admin_activity_logs",
    "store_settings",
  ];

  let missing = 0;
  for (const t of tables) {
    const { error } = await db.from(t).select("*").limit(1);
    if (error) {
      console.log(`[MISSING/ERROR] public.${t}: ${error.message}`);
      missing += 1;
    }
  }

  const { data: buckets, error: bucketErr } = await db.storage.listBuckets();
  const bucketIds = (buckets || []).map((b) => b.id);
  const expectedBuckets = [
    "product-images",
    "customer-designs",
    "order-media",
    "invoices",
    "profile-images",
  ];
  const missingBuckets = expectedBuckets.filter((b) => !bucketIds.includes(b));

  console.log(`Tables verified: ${tables.length - missing}/${tables.length}`);
  if (bucketErr) {
    console.log("Storage check error:", bucketErr.message);
  } else {
    console.log(`Buckets present (${bucketIds.length}):`, bucketIds.join(", ") || "none");
    if (missingBuckets.length > 0) {
      console.log("Missing buckets:", missingBuckets.join(", "));
    }
  }

  if (missing === 0) {
    const [{ data: cats }, { data: prods }, { data: roles }] = await Promise.all([
      db.from("categories").select("id"),
      db.from("products").select("id"),
      db.from("admin_roles").select("slug"),
    ]);
    console.log(
      `Seed check -> categories: ${cats?.length ?? 0}, products: ${prods?.length ?? 0}, roles: ${roles?.length ?? 0}`
    );

    // Optional super admin bootstrap via env vars: BOOTSTRAP_ADMIN_EMAIL & BOOTSTRAP_ADMIN_PASSWORD
    const adminEmail = process.env.BOOTSTRAP_ADMIN_EMAIL;
    const adminPassword = process.env.BOOTSTRAP_ADMIN_PASSWORD;
    const adminName = process.env.BOOTSTRAP_ADMIN_NAME || "Super Admin";
    if (adminEmail && adminPassword) {
      const { data: role } = await db
        .from("admin_roles")
        .select("id")
        .eq("slug", "super_admin")
        .single();

      const { data: usersData } = await db.auth.admin.listUsers();
      let user = usersData?.users.find((u) => u.email?.toLowerCase() === adminEmail.toLowerCase());
      if (!user) {
        const { data: created, error: createErr } = await db.auth.admin.createUser({
          email: adminEmail,
          password: adminPassword,
          email_confirm: true,
          user_metadata: { full_name: adminName },
        });
        if (createErr) throw createErr;
        user = created.user;
      }

      if (user && role) {
        await db.from("profiles").upsert({
          id: user.id,
          full_name: adminName,
          email: adminEmail,
        });
        await db.from("admin_memberships").upsert(
          {
            user_id: user.id,
            role_id: role.id,
            is_active: true,
          },
          { onConflict: "user_id" }
        );
        console.log(`Super Admin ready: ${adminEmail}`);
      }
    }
  } else {
    process.exitCode = 1;
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
