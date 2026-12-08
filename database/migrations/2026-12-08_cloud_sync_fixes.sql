-- ==============================================================================
-- SHASHWAT GROUP CRM - CLOUD SYNC FIXES (2026-12-08)
-- Run this ONCE in Supabase Dashboard > SQL Editor if you ever rebuild the
-- database or see sync failures. It is idempotent (safe to re-run).
--
-- NOTE (verified live 2026-12-08): the current production project
-- ymunsylwdfyswbppsnux already has these tables/columns and permits the
-- app's anon-key CRUD + FK cascades, so this file is a safety net for
-- fresh/rebuilt projects, not a required live change.
--
-- SECURITY POSTURE: the web app ships the Supabase anon (public) key and
-- uses its own in-app login (crm_users). The policies below therefore
-- grant the anon role full CRUD on app tables - the same posture the live
-- project already runs. Tighten later by moving to Supabase Auth + RLS
-- per-user policies; never put the service_role key in the browser.
-- ==============================================================================

CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- ------------------------------------------------------------------------------
-- 1. Columns the web client sends (fresh projects built from older schema.sql)
-- ------------------------------------------------------------------------------
ALTER TABLE IF EXISTS inventory_items
  ADD COLUMN IF NOT EXISTS length NUMERIC(12,2) DEFAULT 0,
  ADD COLUMN IF NOT EXISTS width NUMERIC(12,2) DEFAULT 0,
  ADD COLUMN IF NOT EXISTS thickness NUMERIC(12,2) DEFAULT 0,
  ADD COLUMN IF NOT EXISTS cft NUMERIC(12,3) DEFAULT 0,
  ADD COLUMN IF NOT EXISTS peace NUMERIC(12,2) DEFAULT 1,
  ADD COLUMN IF NOT EXISTS sqft NUMERIC(12,2) DEFAULT 0,
  ADD COLUMN IF NOT EXISTS firm_id VARCHAR(100) DEFAULT 'shashwat_woods';

ALTER TABLE IF EXISTS invoices
  ADD COLUMN IF NOT EXISTS vehicle_no VARCHAR(100),
  ADD COLUMN IF NOT EXISTS transport VARCHAR(50),
  ADD COLUMN IF NOT EXISTS whatsapp_no VARCHAR(50),
  ADD COLUMN IF NOT EXISTS firm_id VARCHAR(100) DEFAULT 'shashwat_woods';

ALTER TABLE IF EXISTS invoice_items
  ADD COLUMN IF NOT EXISTS item_description TEXT,
  ADD COLUMN IF NOT EXISTS length NUMERIC(12,2) DEFAULT 0,
  ADD COLUMN IF NOT EXISTS width NUMERIC(12,2) DEFAULT 0,
  ADD COLUMN IF NOT EXISTS thickness NUMERIC(12,2) DEFAULT 0,
  ADD COLUMN IF NOT EXISTS total_cft NUMERIC(12,3) DEFAULT 0,
  ADD COLUMN IF NOT EXISTS vehicle_no VARCHAR(100);

ALTER TABLE IF EXISTS stock_transactions
  ADD COLUMN IF NOT EXISTS firm_id VARCHAR(100) DEFAULT 'shashwat_woods';

ALTER TABLE IF EXISTS vehicles
  ADD COLUMN IF NOT EXISTS firm_id VARCHAR(100) DEFAULT 'shashwat_woods';

ALTER TABLE IF EXISTS drive_files
  ADD COLUMN IF NOT EXISTS title VARCHAR(255),
  ADD COLUMN IF NOT EXISTS file_size_kb NUMERIC(12,2) DEFAULT 0,
  ADD COLUMN IF NOT EXISTS drive_id VARCHAR(50) DEFAULT 'drive_a',
  ADD COLUMN IF NOT EXISTS is_deleted BOOLEAN DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS deleted_at TIMESTAMP WITH TIME ZONE,
  ADD COLUMN IF NOT EXISTS original_drive VARCHAR(50),
  ADD COLUMN IF NOT EXISTS uploaded_by VARCHAR(255),
  ADD COLUMN IF NOT EXISTS created_by_email VARCHAR(255),
  ADD COLUMN IF NOT EXISTS firm_id VARCHAR(100) DEFAULT 'shashwat_woods';

ALTER TABLE IF EXISTS wood_categories
  ADD COLUMN IF NOT EXISTS updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP;

-- ------------------------------------------------------------------------------
-- 2. Row Level Security: enable + permissive anon/authenticated policies
--    (matches the live project's verified-working posture)
-- ------------------------------------------------------------------------------
DO $$
DECLARE t TEXT;
BEGIN
  FOREACH t IN ARRAY ARRAY[
    'inventory_items','stock_transactions','invoices','invoice_items',
    'vehicles','drive_files','crm_users','work_activity_logs',
    'pending_orders_sync','wood_categories'
  ] LOOP
    IF to_regclass('public.' || t) IS NOT NULL THEN
      EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', t);
      EXECUTE format('DROP POLICY IF EXISTS "shashwat_all_anon" ON public.%I', t);
      EXECUTE format(
        'CREATE POLICY "shashwat_all_anon" ON public.%I FOR ALL TO anon, authenticated USING (true) WITH CHECK (true)', t);
    END IF;
  END LOOP;
END $$;

-- ------------------------------------------------------------------------------
-- 3. Storage bucket used by the DATA module (private bucket + signed URLs)
-- ------------------------------------------------------------------------------
INSERT INTO storage.buckets (id, name, public)
VALUES ('crm-documents', 'crm-documents', false)
ON CONFLICT (id) DO NOTHING;

DROP POLICY IF EXISTS "shashwat_storage_all_anon" ON storage.objects;
CREATE POLICY "shashwat_storage_all_anon" ON storage.objects
  FOR ALL TO anon, authenticated
  USING (bucket_id = 'crm-documents')
  WITH CHECK (bucket_id = 'crm-documents');

-- ------------------------------------------------------------------------------
-- 4. Helpful indexes (idempotent)
-- ------------------------------------------------------------------------------
CREATE INDEX IF NOT EXISTS idx_pending_sync_updated ON pending_orders_sync(updated_at);
CREATE INDEX IF NOT EXISTS idx_work_logs_created ON work_activity_logs(created_at);
CREATE INDEX IF NOT EXISTS idx_drive_files_drive ON drive_files(drive_id);
