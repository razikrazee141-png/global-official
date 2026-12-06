# GLOBAL CREATIONS – E-Commerce & Order Management Platform

Full-stack production application for **Global Creations (Customized Keychains & Promotional Products)** built with Next.js App Router, TypeScript, Tailwind CSS, Supabase (PostgreSQL, Auth, Storage, RLS), Razorpay, Meta WhatsApp Business Cloud API, and PDF Invoice generation.

## Architecture & Modules
- **Public Customer Storefront** (`/`, `/products`, `/products/[slug]`, `/categories`, `/cart`, `/checkout`, `/login`, `/register`, `/account`, `/orders`, `/orders/[id]`, `/track-order`, `/about`, `/contact`, and policy pages).
- **Secure Admin Dashboard** (`/admin`, `/admin/orders`, `/admin/orders/offline/new`, `/admin/products`, `/admin/payments`, `/admin/whatsapp`, `/admin/reports`, `/admin/roles`, `/admin/settings`).
- **Database Migrations** (`supabase/migrations/0001_initial_schema.sql`, `0002_rls_and_storage.sql`, `0003_seed_defaults.sql`, and ER diagram in `supabase/SCHEMA.md`).

## Setup Instructions (Credentials Required)
External integrations (Supabase, Razorpay, Meta WhatsApp Cloud API) require credentials before live execution:

1. Copy `.env.example` to `.env.local` and supply:
   - `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`
   - `NEXT_PUBLIC_RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET`
   - `WHATSAPP_PHONE_NUMBER_ID`, `WHATSAPP_ACCESS_TOKEN`, `WHATSAPP_BUSINESS_ACCOUNT_ID`
   - `TRACKING_OTP_SECRET`
2. Run the 3 SQL migrations in `supabase/migrations/` in order via Supabase SQL Editor or Supabase CLI (`supabase db push`).
3. Create your first user in Supabase Auth and assign them `super_admin` in `public.admin_memberships`.
4. Configure Razorpay webhook pointing to `https://<your-domain>/api/webhooks/razorpay`.

## Commands
```bash
pnpm install
pnpm typecheck
pnpm test
pnpm build
pnpm dev
```
