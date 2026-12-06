import { NextResponse } from "next/server";
import crypto from "crypto";
import { createServerSupabaseClient, createServiceRoleClient } from "@/lib/supabase/server";
import { getIntegrationStatus, getServerEnv } from "@/lib/env";
import {
  CUSTOMER_DESIGN_MIME_TYPES,
  validateUploadFile,
} from "@/lib/security/file-validation";
import { checkRateLimit, getClientIp } from "@/lib/security/rate-limit";

export async function POST(request: Request) {
  const ip = getClientIp(request);
  const limit = checkRateLimit(`upload:${ip}`, 20, 60_000);
  if (!limit.allowed) {
    return NextResponse.json({ error: "Too many upload requests. Try again shortly." }, { status: 429 });
  }

  const status = getIntegrationStatus();
  if (!status.supabaseAdmin) {
    return NextResponse.json(
      {
        error: "Supabase storage is awaiting credentials in .env.local.",
        awaitingCredentials: true,
      },
      { status: 503 }
    );
  }

  const supabase = await createServerSupabaseClient();
  const { data: authData } = (await supabase?.auth.getUser()) ?? { data: { user: null } };
  if (!authData.user) {
    return NextResponse.json(
      { error: "Please sign in to upload design files securely." },
      { status: 401 }
    );
  }

  const formData = await request.formData();
  const file = formData.get("file");
  const fileKind = String(formData.get("fileKind") || "logo");

  if (!(file instanceof File)) {
    return NextResponse.json({ error: "File payload missing." }, { status: 400 });
  }

  const maxSizeMb = getServerEnv().maxUploadFileSizeMb;
  const check = validateUploadFile(
    { name: file.name, type: file.type, size: file.size },
    { allowedMimeTypes: CUSTOMER_DESIGN_MIME_TYPES, maxSizeMb }
  );

  if (!check.valid || !check.sanitizedFileName) {
    return NextResponse.json({ error: check.error || "Invalid file" }, { status: 400 });
  }

  const storagePath = `${authData.user.id}/${crypto.randomUUID()}_${check.sanitizedFileName}`;
  const buffer = Buffer.from(await file.arrayBuffer());

  const adminClient = createServiceRoleClient();
  if (!adminClient) {
    return NextResponse.json({ error: "Storage service unavailable" }, { status: 503 });
  }

  const { error: uploadError } = await adminClient.storage
    .from("customer-designs")
    .upload(storagePath, buffer, {
      contentType: file.type,
      upsert: false,
    });

  if (uploadError) {
    return NextResponse.json({ error: uploadError.message }, { status: 500 });
  }

  return NextResponse.json({
    storagePath,
    fileName: check.sanitizedFileName,
    mimeType: file.type,
    sizeBytes: file.size,
    fileKind,
  });
}
