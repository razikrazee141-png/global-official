# GLOBAL CREATIONS – Database Schema & Architecture

## Overview
All 24 core tables live in PostgreSQL (`public` schema) with UUID primary keys, strict foreign-key constraints, `NUMERIC(12,2)` monetary columns, `JSONB` for flexible customization payloads, `TIMESTAMPTZ` timestamps, and Row Level Security (RLS) enabled on every exposed table.

## Entity Relationship Diagram

```mermaid
erDiagram
    profiles ||--o{ addresses : has
    profiles ||--o| admin_memberships : holds
    admin_roles ||--o{ admin_memberships : assigns
    admin_roles ||--o{ role_permissions : grants
    permissions ||--o{ role_permissions : maps
    categories ||--o{ products : contains
    products ||--o{ product_images : displays
    profiles ||--o| carts : owns
    carts ||--o{ cart_items : holds
    products ||--o{ cart_items : references
    profiles ||--o{ orders : places
    orders ||--o{ order_items : contains
    orders ||--o{ order_status_history : logs
    orders ||--o{ order_files : attaches
    orders ||--o{ order_media : showcases
    orders ||--o{ payments : collects
    payments ||--o{ refunds : reverses
    orders ||--o{ whatsapp_logs : notifies
    orders ||--o| delivery_records : tracks
```

## Atomic Unique Order ID (`GC-2026-00001`)
- Implemented via `public.order_sequences` + `public.generate_gc_order_number(year)` (`INSERT ... ON CONFLICT DO UPDATE`).
- Executed automatically inside PostgreSQL `BEFORE INSERT` trigger (`trg_assign_order_identifiers`) for both `online` and `offline` orders.
- Protected against mutation via `BEFORE UPDATE` trigger (`trg_immutable_order_number`).

## Storage Buckets
| Bucket | Access | Purpose |
| --- | --- | --- |
| `product-images` | Public Read / Admin Write | Storefront product catalog galleries |
| `customer-designs` | Private (Signed URLs) | Customer logos, artwork & reference images |
| `order-media` | Private (Signed URLs) | Production & ready-product images/videos |
| `invoices` | Private (Signed URLs) | Generated order PDF invoices |
| `profile-images` | Private | User avatar uploads |
