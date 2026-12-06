import { NextResponse } from "next/server";
import crypto from "crypto";
import { requireAdminPermission } from "@/lib/auth/permissions";
import { createServiceRoleClient } from "@/lib/supabase/server";
import { getIntegrationStatus, getServerEnv } from "@/lib/env";
import {
  PRODUCT_IMAGE_MIME_TYPES,
  validateUploadFile,
} from "@/lib/security/file-validation";
import { checkRateLimit, getClientIp } from "@/lib/security/rate-limit";

export async function POST(request: Request) {
  const ip = getClientIp(request);
  const limit = checkRateLimit(`admin-product-upload:${ip}`, 30, 60_000);
  if (!limit.allowed) {
    return NextResponse.json({ error: "Too many upload requests. Please wait." }, { status: 429 });
  }

  const auth = await requireAdminPermission("products.manage");
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const status = getIntegrationStatus();
  if (!status.supabaseAdmin) {
    return NextResponse.json(
      {
        error: "Supabase Storage credentials are not configured in .env.local.",
        awaitingCredentials: true,
      },
      { status: 503 }
    );
  }

  const formData = await request.formData();
  const files = formData
    .getAll("files")
    .filter((entry): entry is File => entry instanceof File);

  if (files.length === 0) {
    return NextResponse.json({ error: "Please select at least one image file." }, { status: 400 });
  }

  if (files.length > 10) {
    return NextResponse.json({ error: "Maximum 10 images per upload batch." }, { status: 400 });
  }

  const db = createServiceRoleClient();
  if (!db) {
    return NextResponse.json({ error: "Storage client unavailable." }, { status: 503 });
  }

  const maxSizeMb = getServerEnv().maxUploadFileSizeMb;
  const uploaded: Array<{ publicUrl: string; storagePath: string; fileName: string }> = [];

  for (const file of files) {
    const check = validateUploadFile(
      { name: file.name, type: file.type, size: file.size },
      { allowedMimeTypes: PRODUCT_IMAGE_MIME_TYPES, maxSizeMb }
    );

    if (!check.valid || !check.sanitizedFileName) {
      return NextResponse.json(
        { error: `${file.name}: ${check.error || "Invalid image file"}` },
        { status: 400 }
      );
    }

    const storagePath = `products/${crypto.randomUUID()}_${check.sanitizedFileName}`;
    const buffer = Buffer.from(await file.arrayBuffer());

    const { error: uploadErr } = await db.storage
      .from("product-images")
      .upload(storagePath, buffer, {
        contentType: file.type,
        upsert: false,
      });

    if (uploadErr) {
      return NextResponse.json({ error: uploadErr.message }, { status: 500 });
    }

    const { data: urlData } = db.storage.from("product-images").getPublicUrl(storagePath);
    uploaded.push({
      publicUrl: urlData.publicUrl,
      storagePath,
      fileName: check.sanitizedFileName,
    });
  }

  return NextResponse.json({ uploaded }, { status: 201 });
}
