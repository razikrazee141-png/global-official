import { NextResponse } from "next/server";
import crypto from "crypto";
import { requireAdminPermission } from "@/lib/auth/permissions";
import { createServiceRoleClient } from "@/lib/supabase/server";
import { ADMIN_MEDIA_MIME_TYPES, validateUploadFile } from "@/lib/security/file-validation";
import { logAdminActivity } from "@/services/orders.service";

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const authPrimary = await requireAdminPermission("production.media");
  const auth = authPrimary.ok ? authPrimary : await requireAdminPermission("orders.update");
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const { id } = await context.params;
  const formData = await request.formData();
  const file = formData.get("file");
  const caption = String(formData.get("caption") || "Ready Product Preview");

  if (!(file instanceof File)) {
    return NextResponse.json({ error: "Media file is required" }, { status: 400 });
  }

  const check = validateUploadFile(
    { name: file.name, type: file.type, size: file.size },
    { allowedMimeTypes: ADMIN_MEDIA_MIME_TYPES, maxSizeMb: 25 }
  );
  if (!check.valid || !check.sanitizedFileName) {
    return NextResponse.json({ error: check.error || "Invalid media file" }, { status: 400 });
  }

  const db = createServiceRoleClient();
  if (!db) {
    return NextResponse.json({ error: "Database unavailable" }, { status: 503 });
  }

  const storagePath = `${id}/${crypto.randomUUID()}_${check.sanitizedFileName}`;
  const buffer = Buffer.from(await file.arrayBuffer());

  const { error: uploadErr } = await db.storage
    .from("order-media")
    .upload(storagePath, buffer, { contentType: file.type });

  if (uploadErr) {
    return NextResponse.json({ error: uploadErr.message }, { status: 500 });
  }

  const mediaType = file.type.startsWith("video/") ? "video" : "image";
  const { data: mediaRow, error: dbErr } = await db
    .from("order_media")
    .insert({
      order_id: id,
      uploaded_by: auth.context.userId,
      media_type: mediaType,
      caption,
      storage_bucket: "order-media",
      storage_path: storagePath,
      is_customer_visible: true,
    })
    .select("*")
    .single();

  if (dbErr) {
    return NextResponse.json({ error: dbErr.message }, { status: 500 });
  }

  await logAdminActivity({
    adminUserId: auth.context.userId,
    action: "order.upload_media",
    entityType: "order",
    entityId: id,
    details: { mediaType, storagePath },
  });

  return NextResponse.json({ media: mediaRow }, { status: 201 });
}
