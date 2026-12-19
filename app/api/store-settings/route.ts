import { NextResponse } from "next/server";
import { getStoreSettings } from "@/services/catalog.service";

export const dynamic = "force-dynamic";

export async function GET() {
  const { settings } = await getStoreSettings();
  return NextResponse.json({
    business_name: settings.business_name,
    whatsapp_number: settings.whatsapp_number,
    contact_phone: settings.contact_phone,
    business_email: settings.business_email,
  });
}
