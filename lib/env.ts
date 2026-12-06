export function getPublicEnv() {
  return {
    appUrl: process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000",
    supabaseUrl: process.env.NEXT_PUBLIC_SUPABASE_URL || "",
    supabaseAnonKey: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || "",
    razorpayKeyId: process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID || "",
  };
}

export function getServerEnv() {
  return {
    ...getPublicEnv(),
    supabaseServiceRoleKey: process.env.SUPABASE_SERVICE_ROLE_KEY || "",
    razorpayKeySecret: process.env.RAZORPAY_KEY_SECRET || "",
    razorpayWebhookSecret: process.env.RAZORPAY_WEBHOOK_SECRET || "",
    whatsappApiVersion: process.env.WHATSAPP_API_VERSION || "v21.0",
    whatsappPhoneNumberId: process.env.WHATSAPP_PHONE_NUMBER_ID || "",
    whatsappAccessToken: process.env.WHATSAPP_ACCESS_TOKEN || "",
    whatsappBusinessAccountId: process.env.WHATSAPP_BUSINESS_ACCOUNT_ID || "",
    whatsappDefaultCountryCode: process.env.WHATSAPP_DEFAULT_COUNTRY_CODE || "91",
    maxUploadFileSizeMb: Number(process.env.MAX_UPLOAD_FILE_SIZE_MB || "5"),
    trackingOtpSecret: process.env.TRACKING_OTP_SECRET || "dev-tracking-secret-change-in-prod",
  };
}

export function isSupabaseConfigured(): boolean {
  const env = getPublicEnv();
  return Boolean(env.supabaseUrl && env.supabaseAnonKey);
}

export function isSupabaseAdminConfigured(): boolean {
  const env = getServerEnv();
  return Boolean(env.supabaseUrl && env.supabaseAnonKey && env.supabaseServiceRoleKey);
}

export function isRazorpayConfigured(): boolean {
  const env = getServerEnv();
  return Boolean(env.razorpayKeyId && env.razorpayKeySecret);
}

export function isWhatsAppConfigured(): boolean {
  const env = getServerEnv();
  return Boolean(env.whatsappPhoneNumberId && env.whatsappAccessToken);
}

export function getIntegrationStatus() {
  return {
    supabase: isSupabaseConfigured(),
    supabaseAdmin: isSupabaseAdminConfigured(),
    razorpay: isRazorpayConfigured(),
    razorpayWebhook: Boolean(process.env.RAZORPAY_WEBHOOK_SECRET),
    whatsapp: isWhatsAppConfigured(),
  };
}
