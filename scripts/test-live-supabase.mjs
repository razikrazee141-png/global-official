import fs from "node:fs";
import path from "node:path";
import { createClient } from "@supabase/supabase-js";

function loadEnvLocal() {
  const envPath = path.join(process.cwd(), ".env.local");
  const lines = fs.readFileSync(envPath, "utf8").split(/\r?\n/);
  for (const line of lines) {
    const t = line.trim();
    if (!t || t.startsWith("#")) continue;
    const i = t.indexOf("=");
    if (i > 0) process.env[t.slice(0, i).trim()] = t.slice(i + 1).trim();
  }
}

loadEnvLocal();

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const secretKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

const anon = createClient(url, anonKey);
const admin = createClient(url, secretKey, {
  auth: { autoRefreshToken: false, persistSession: false },
});

async function run() {
  // 1. Verify anon catalog read works and private tables are blocked
  const { data: pubProds, error: pubErr } = await anon.from("products").select("id, slug, is_archived");
  if (pubErr) throw new Error("Anon catalog read failed: " + pubErr.message);
  console.log("1. Anon public products count:", pubProds.length);

  const { data: privOrders, error: privErr } = await anon.from("orders").select("id");
  if (!privErr && privOrders && privOrders.length > 0) {
    throw new Error("SECURITY FAIL: anon could read orders");
  }
  console.log("2. Anon orders access properly blocked:", privErr ? privErr.message : "0 rows");

  // 2. Upload test image to product-images bucket
  const logoBytes = fs.readFileSync(path.join(process.cwd(), "public", "images", "logo.png"));
  const testStoragePath = `products/verify_${Date.now()}.png`;
  const { error: upErr } = await admin.storage
    .from("product-images")
    .upload(testStoragePath, logoBytes, { contentType: "image/png" });
  if (upErr) throw new Error("Storage upload failed: " + upErr.message);
  const { data: urlObj } = admin.storage.from("product-images").getPublicUrl(testStoragePath);
  console.log("3. Storage upload OK:", urlObj.publicUrl);

  // 3. Create product -> link image -> edit -> archive -> verify hidden from anon -> cleanup
  const testSlug = `verify-keychain-${Date.now()}`;
  const { data: created, error: cErr } = await admin
    .from("products")
    .insert({
      sku: `GC-TEST-${Date.now()}`,
      name: "Verification Test Keychain",
      slug: testSlug,
      product_type: "ready_made",
      base_price: 199,
      min_quantity: 1,
      max_quantity: 100,
      stock_quantity: 50,
      is_active: true,
      is_archived: false,
    })
    .select("*")
    .single();
  if (cErr || !created) throw new Error("Product insert failed: " + cErr?.message);

  await admin.from("product_images").insert({
    product_id: created.id,
    storage_path: urlObj.publicUrl,
    alt_text: created.name,
    is_primary: true,
    sort_order: 0,
  });

  // Visible to anon when active
  const { data: visibleRow } = await anon
    .from("products")
    .select("id")
    .eq("id", created.id)
    .maybeSingle();
  if (!visibleRow) throw new Error("Active product not visible to anon");
  console.log("4. Created product visible on public anon query:", created.slug);

  // Edit price
  const { data: updated, error: uErr } = await admin
    .from("products")
    .update({ base_price: 249 })
    .eq("id", created.id)
    .select("base_price")
    .single();
  if (uErr || Number(updated?.base_price) !== 249) throw new Error("Product update failed");
  console.log("5. Product update OK: base_price =", updated.base_price);

  // Archive & verify hidden from anon
  await admin.from("products").update({ is_archived: true, is_active: false }).eq("id", created.id);
  const { data: hiddenRow } = await anon
    .from("products")
    .select("id")
    .eq("id", created.id)
    .maybeSingle();
  if (hiddenRow) throw new Error("Archived product still visible to anon!");
  console.log("6. Archived product hidden from public anon query: OK");

  // Cleanup test product & test storage file
  await admin.from("product_images").delete().eq("product_id", created.id);
  await admin.from("products").delete().eq("id", created.id);
  await admin.storage.from("product-images").remove([testStoragePath]);
  console.log("7. Test product & storage object cleaned up cleanly.");
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
