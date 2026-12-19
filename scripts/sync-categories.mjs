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
  const removedSlugs = ["metal-keychains", "pvc-keychains", "ready-made-keychains"];
  const { error: delErr } = await db
    .from("categories")
    .delete()
    .in("slug", removedSlugs);

  if (delErr) {
    console.error("Failed to remove old categories:", delErr.message);
    process.exit(1);
  }

  const additions = [
    {
      name: "Customized Acrylic Keychains",
      slug: "acrylic-keychains",
      description: "Die-cut custom shaped acrylic keychains with high-definition UV print",
      image_url: "/images/categories/acrylic-keychains.jpg",
      display_order: 1,
      is_active: true,
    },
    {
      name: "Lanyard Keychains",
      slug: "lanyard-keychains",
      description: "Custom printed satin & woven lanyards with brushed metal keychain clasps",
      image_url: "/images/categories/lanyard-keychains.jpg",
      display_order: 2,
      is_active: true,
    },
    {
      name: "Magnetic Badge",
      slug: "magnetic-badge",
      description: "Custom printed magnetic name badges and corporate identity pins",
      image_url: "/images/categories/magnetic-badge.jpg",
      display_order: 3,
      is_active: true,
    },
    {
      name: "Mobile Stand",
      slug: "mobile-stand",
      description: "Custom branded desktop acrylic and promotional mobile phone stands",
      image_url: "/images/categories/mobile-stand.jpg",
      display_order: 4,
      is_active: true,
    },
    {
      name: "Customised T-Shirts",
      slug: "customised-t-shirts",
      description: "Custom logo printed corporate, event, and promotional t-shirts",
      image_url: "/images/categories/customised-t-shirts.jpg",
      display_order: 5,
      is_active: true,
    },
  ];

  const { error: upsertErr } = await db
    .from("categories")
    .upsert(additions, { onConflict: "slug" });

  if (upsertErr) {
    console.error("Failed to upsert new categories:", upsertErr.message);
    process.exit(1);
  }

  const { data: current, error: listErr } = await db
    .from("categories")
    .select("id, name, slug, display_order")
    .order("display_order", { ascending: true });

  if (listErr) {
    console.error("Failed to list updated categories:", listErr.message);
    process.exit(1);
  }

  console.log("Live Supabase categories:");
  for (const c of current || []) {
    console.log(`- [${c.display_order}] ${c.name} (${c.slug})`);
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
