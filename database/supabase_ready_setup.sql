-- ==============================================================================
-- SHASHWAT GROUP SAAS CRM - 1-CLICK SUPABASE SETUP SCRIPT (OPTION A)
-- Copy and paste this entire script into your Supabase SQL Editor and click "RUN"
-- ==============================================================================

-- 1. Enable UUID Extension
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- 2. Organizations Table (Multi-tenant SaaS)
CREATE TABLE IF NOT EXISTS organizations (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    name VARCHAR(255) NOT NULL DEFAULT 'Shashwat Group HQ',
    slug VARCHAR(100) UNIQUE NOT NULL DEFAULT 'shashwat-group',
    plan VARCHAR(50) DEFAULT 'pro',
    status VARCHAR(50) DEFAULT 'active',
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- Insert Default Organization
INSERT INTO organizations (id, name, slug)
VALUES ('a0000000-0000-0000-0000-000000000001', 'Shashwat Group HQ', 'shashwat-group')
ON CONFLICT (slug) DO NOTHING;

-- 3. Inventory & Stock Master Table (Wood & Timber Sizing)
CREATE TABLE IF NOT EXISTS inventory_items (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    organization_id UUID NOT NULL DEFAULT 'a0000000-0000-0000-0000-000000000001',
    sku VARCHAR(100) NOT NULL,
    name VARCHAR(255) NOT NULL,
    description TEXT,
    length NUMERIC(10, 2) DEFAULT 0.00,
    width NUMERIC(10, 2) DEFAULT 0.00,
    thickness NUMERIC(10, 2) DEFAULT 0.00,
    cft NUMERIC(10, 3) DEFAULT 0.000,
    category VARCHAR(100) DEFAULT 'Teak Wood',
    item_type VARCHAR(50) DEFAULT 'finished_good', -- 'raw_material', 'finished_good', 'consumable'
    unit VARCHAR(50) DEFAULT 'CFT', -- 'CFT', 'pcs', 'sqft', 'meter'
    cost_price NUMERIC(12, 2) NOT NULL DEFAULT 0.00,
    selling_price NUMERIC(12, 2) NOT NULL DEFAULT 0.00,
    current_stock NUMERIC(12, 2) NOT NULL DEFAULT 0.00,
    min_reorder_level NUMERIC(12, 2) NOT NULL DEFAULT 10.00,
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- Quick Alter for existing databases
ALTER TABLE inventory_items ADD COLUMN IF NOT EXISTS length NUMERIC(10, 2) DEFAULT 0.00;
ALTER TABLE inventory_items ADD COLUMN IF NOT EXISTS width NUMERIC(10, 2) DEFAULT 0.00;
ALTER TABLE inventory_items ADD COLUMN IF NOT EXISTS thickness NUMERIC(10, 2) DEFAULT 0.00;
ALTER TABLE inventory_items ADD COLUMN IF NOT EXISTS cft NUMERIC(10, 3) DEFAULT 0.000;

-- 4. Stock In / Stock Out Movement Logs
CREATE TABLE IF NOT EXISTS stock_transactions (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    organization_id UUID NOT NULL DEFAULT 'a0000000-0000-0000-0000-000000000001',
    item_id UUID REFERENCES inventory_items(id) ON DELETE CASCADE,
    transaction_type VARCHAR(50) NOT NULL, -- 'STOCK_IN', 'STOCK_OUT', 'INPUT', 'OUTPUT'
    quantity NUMERIC(12, 2) NOT NULL,
    unit_cost NUMERIC(12, 2) NOT NULL DEFAULT 0.00,
    total_cost NUMERIC(12, 2) NOT NULL DEFAULT 0.00,
    balance_after NUMERIC(12, 2) NOT NULL DEFAULT 0.00,
    reference_number VARCHAR(100),
    party_name VARCHAR(255),
    notes TEXT,
    transaction_date TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- 5. Invoices & Billing Table
CREATE TABLE IF NOT EXISTS invoices (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    organization_id UUID NOT NULL DEFAULT 'a0000000-0000-0000-0000-000000000001',
    invoice_number VARCHAR(100) NOT NULL,
    customer_name VARCHAR(255) NOT NULL,
    customer_email VARCHAR(255),
    customer_phone VARCHAR(50),
    customer_address TEXT,
    invoice_date DATE NOT NULL DEFAULT CURRENT_DATE,
    due_date DATE,
    subtotal NUMERIC(12, 2) NOT NULL DEFAULT 0.00,
    tax_rate NUMERIC(5, 2) DEFAULT 18.00,
    tax_amount NUMERIC(12, 2) DEFAULT 0.00,
    discount_amount NUMERIC(12, 2) DEFAULT 0.00,
    total_amount NUMERIC(12, 2) NOT NULL DEFAULT 0.00,
    amount_paid NUMERIC(12, 2) DEFAULT 0.00,
    balance_due NUMERIC(12, 2) NOT NULL DEFAULT 0.00,
    status VARCHAR(50) DEFAULT 'ISSUED', -- 'ISSUED', 'PARTIALLY_PAID', 'PAID', 'OVERDUE'
    payment_method VARCHAR(50) DEFAULT 'Bank Transfer',
    notes TEXT,
    cloud_drive_file_id VARCHAR(255),
    cloud_drive_url TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- 6. Invoice Line Items Table (Wood Pieces & CFT)
CREATE TABLE IF NOT EXISTS invoice_items (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    invoice_id UUID NOT NULL REFERENCES invoices(id) ON DELETE CASCADE,
    item_id UUID REFERENCES inventory_items(id) ON DELETE SET NULL,
    item_name VARCHAR(255) NOT NULL,
    item_description TEXT,
    length NUMERIC(10, 2) DEFAULT 0.00,
    width NUMERIC(10, 2) DEFAULT 0.00,
    thickness NUMERIC(10, 2) DEFAULT 0.00,
    cft NUMERIC(10, 3) DEFAULT 0.000,
    pieces NUMERIC(10, 2) DEFAULT 1.00,
    total_cft NUMERIC(12, 3) DEFAULT 0.000,
    quantity NUMERIC(12, 2) NOT NULL DEFAULT 1.00,
    unit_price NUMERIC(12, 2) NOT NULL DEFAULT 0.00,
    total_price NUMERIC(12, 2) NOT NULL DEFAULT 0.00,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- Quick Alter for existing databases
ALTER TABLE invoices ADD COLUMN IF NOT EXISTS vehicle_no VARCHAR(100);
ALTER TABLE invoices ADD COLUMN IF NOT EXISTS transport VARCHAR(100);
ALTER TABLE invoices ADD COLUMN IF NOT EXISTS whatsapp_no VARCHAR(50);
ALTER TABLE invoices ALTER COLUMN due_date DROP NOT NULL;
ALTER TABLE invoices ALTER COLUMN tax_rate TYPE NUMERIC(10, 2);
ALTER TABLE invoices ALTER COLUMN subtotal TYPE NUMERIC(14, 2);
ALTER TABLE invoices ALTER COLUMN tax_amount TYPE NUMERIC(14, 2);
ALTER TABLE invoices ALTER COLUMN discount_amount TYPE NUMERIC(14, 2);
ALTER TABLE invoices ALTER COLUMN total_amount TYPE NUMERIC(14, 2);
ALTER TABLE invoices ALTER COLUMN amount_paid TYPE NUMERIC(14, 2);
ALTER TABLE invoices ALTER COLUMN balance_due TYPE NUMERIC(14, 2);

ALTER TABLE invoice_items ADD COLUMN IF NOT EXISTS vehicle_no VARCHAR(100);
ALTER TABLE invoice_items ADD COLUMN IF NOT EXISTS item_description TEXT;
ALTER TABLE invoice_items ADD COLUMN IF NOT EXISTS length NUMERIC(10, 2) DEFAULT 0.00;
ALTER TABLE invoice_items ADD COLUMN IF NOT EXISTS width NUMERIC(10, 2) DEFAULT 0.00;
ALTER TABLE invoice_items ADD COLUMN IF NOT EXISTS thickness NUMERIC(10, 2) DEFAULT 0.00;
ALTER TABLE invoice_items ADD COLUMN IF NOT EXISTS cft NUMERIC(10, 3) DEFAULT 0.000;
ALTER TABLE invoice_items ADD COLUMN IF NOT EXISTS pieces NUMERIC(10, 2) DEFAULT 1.00;
ALTER TABLE invoice_items ADD COLUMN IF NOT EXISTS total_cft NUMERIC(12, 3) DEFAULT 0.000;
ALTER TABLE invoice_items ALTER COLUMN quantity TYPE NUMERIC(14, 3);
ALTER TABLE invoice_items ALTER COLUMN unit_price TYPE NUMERIC(14, 2);
ALTER TABLE invoice_items ALTER COLUMN total_price TYPE NUMERIC(14, 2);

-- 7. Cloud Drive Documents Metadata Table
CREATE TABLE IF NOT EXISTS drive_files (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    organization_id UUID NOT NULL DEFAULT 'a0000000-0000-0000-0000-000000000001',
    file_name VARCHAR(255) NOT NULL,
    folder_category VARCHAR(100) DEFAULT 'invoices',
    drive_provider VARCHAR(50) DEFAULT 'google_drive',
    drive_file_id VARCHAR(255),
    web_view_link TEXT,
    file_size_bytes BIGINT DEFAULT 5000,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- 8. Vehicle & Fleet Management Table
CREATE TABLE IF NOT EXISTS vehicles (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    organization_id UUID NOT NULL DEFAULT 'a0000000-0000-0000-0000-000000000001',
    vehicle_number VARCHAR(100) NOT NULL,
    vehicle_type VARCHAR(50) DEFAULT 'Truck',
    driver_name VARCHAR(150),
    driver_phone VARCHAR(50),
    capacity_kg NUMERIC(10, 2) DEFAULT 1500.00,
    status VARCHAR(50) DEFAULT 'available', -- 'available', 'on_delivery', 'maintenance'
    current_destination TEXT,
    notes TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- ==============================================================================
-- 9. SHARED CROSS-DEVICE TABLES (previously missing from this 1-click script)
--    Client services query these: crm_users, work_activity_logs,
--    wood_categories, pending_orders_sync (see client/src/services/*)
-- ==============================================================================

CREATE TABLE IF NOT EXISTS crm_users (
    id TEXT PRIMARY KEY,
    email VARCHAR(255) UNIQUE NOT NULL,
    password TEXT NOT NULL,
    first_name VARCHAR(100),
    last_name VARCHAR(100),
    name VARCHAR(200),
    phone VARCHAR(50),
    role VARCHAR(100) DEFAULT 'Worker / Data Entry Operator',
    account_type VARCHAR(30) DEFAULT 'worker',
    approved_by_email VARCHAR(255),
    firm_id VARCHAR(100) DEFAULT 'shashwat_woods',
    firm_name VARCHAR(200) DEFAULT 'Shashwat Woods',
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS work_activity_logs (
    id TEXT PRIMARY KEY,
    user_email VARCHAR(255) NOT NULL,
    user_name VARCHAR(200),
    user_role VARCHAR(100),
    account_type VARCHAR(30) DEFAULT 'worker',
    module VARCHAR(100) NOT NULL,
    action VARCHAR(100) NOT NULL,
    item_title TEXT,
    details TEXT,
    firm_id VARCHAR(100),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS wood_categories (
    id TEXT PRIMARY KEY,
    name VARCHAR(200) NOT NULL,
    nature VARCHAR(50) DEFAULT 'wood',
    kept BOOLEAN DEFAULT TRUE,
    is_custom BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS pending_orders_sync (
    id TEXT PRIMARY KEY,
    record_type VARCHAR(50) NOT NULL,
    firm_id VARCHAR(100),
    payload JSONB NOT NULL,
    created_by_email VARCHAR(255),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_work_logs_user ON work_activity_logs(user_email);
CREATE INDEX IF NOT EXISTS idx_pending_sync_type ON pending_orders_sync(record_type);

-- Extra columns the live client writes (safe for databases created by older scripts)
ALTER TABLE drive_files ADD COLUMN IF NOT EXISTS title TEXT;
ALTER TABLE drive_files ADD COLUMN IF NOT EXISTS drive_id TEXT DEFAULT 'drive_a';
ALTER TABLE drive_files ADD COLUMN IF NOT EXISTS is_deleted BOOLEAN DEFAULT FALSE;
ALTER TABLE drive_files ADD COLUMN IF NOT EXISTS deleted_at TIMESTAMP WITH TIME ZONE;
ALTER TABLE drive_files ADD COLUMN IF NOT EXISTS original_drive TEXT;
ALTER TABLE drive_files ADD COLUMN IF NOT EXISTS uploaded_by TEXT;
ALTER TABLE drive_files ADD COLUMN IF NOT EXISTS created_by_email TEXT;
ALTER TABLE drive_files ADD COLUMN IF NOT EXISTS file_size_kb NUMERIC(12, 2) DEFAULT 0;
ALTER TABLE drive_files ADD COLUMN IF NOT EXISTS download_link TEXT;
ALTER TABLE inventory_items ADD COLUMN IF NOT EXISTS firm_id VARCHAR(100) DEFAULT 'shashwat_woods';
ALTER TABLE inventory_items ADD COLUMN IF NOT EXISTS peace NUMERIC(12, 2) DEFAULT 1;
ALTER TABLE inventory_items ADD COLUMN IF NOT EXISTS sqft NUMERIC(12, 2) DEFAULT 0;
ALTER TABLE invoices ADD COLUMN IF NOT EXISTS firm_id VARCHAR(100) DEFAULT 'shashwat_woods';
ALTER TABLE vehicles ADD COLUMN IF NOT EXISTS firm_id VARCHAR(100) DEFAULT 'shashwat_woods';
ALTER TABLE stock_transactions ADD COLUMN IF NOT EXISTS firm_id VARCHAR(100) DEFAULT 'shashwat_woods';

-- ==============================================================================
-- 10. ROW LEVEL SECURITY (RLS)
--    FIXED: RLS is enabled on EVERY table and policies are scoped to the
--    `anon` + `authenticated` roles only (no longer PUBLIC/true-for-everyone).
--    NOTE (honest limit): the current client logs in with its own app-level
--    accounts and calls Supabase with the public anon key, so anon must keep
--    CRUD until the planned factory-reset migration to Supabase Auth.
--    Never expose the service_role key in the website/GitHub.
-- ==============================================================================

ALTER TABLE organizations ENABLE ROW LEVEL SECURITY;
ALTER TABLE inventory_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE stock_transactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE invoices ENABLE ROW LEVEL SECURITY;
ALTER TABLE invoice_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE drive_files ENABLE ROW LEVEL SECURITY;
ALTER TABLE vehicles ENABLE ROW LEVEL SECURITY;
ALTER TABLE crm_users ENABLE ROW LEVEL SECURITY;
ALTER TABLE work_activity_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE wood_categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE pending_orders_sync ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Allow all operations on organizations" ON organizations;
DROP POLICY IF EXISTS "Allow all operations on inventory_items" ON inventory_items;
DROP POLICY IF EXISTS "Allow all operations on stock_transactions" ON stock_transactions;
DROP POLICY IF EXISTS "Allow all operations on invoices" ON invoices;
DROP POLICY IF EXISTS "Allow all operations on invoice_items" ON invoice_items;
DROP POLICY IF EXISTS "Allow all operations on drive_files" ON drive_files;
DROP POLICY IF EXISTS "Allow all operations on vehicles" ON vehicles;
DROP POLICY IF EXISTS "crm_app_all_organizations" ON organizations;
DROP POLICY IF EXISTS "crm_app_all_inventory_items" ON inventory_items;
DROP POLICY IF EXISTS "crm_app_all_stock_transactions" ON stock_transactions;
DROP POLICY IF EXISTS "crm_app_all_invoices" ON invoices;
DROP POLICY IF EXISTS "crm_app_all_invoice_items" ON invoice_items;
DROP POLICY IF EXISTS "crm_app_all_drive_files" ON drive_files;
DROP POLICY IF EXISTS "crm_app_all_vehicles" ON vehicles;
DROP POLICY IF EXISTS "crm_app_all_crm_users" ON crm_users;
DROP POLICY IF EXISTS "crm_app_all_work_activity_logs" ON work_activity_logs;
DROP POLICY IF EXISTS "crm_app_all_wood_categories" ON wood_categories;
DROP POLICY IF EXISTS "crm_app_all_pending_orders_sync" ON pending_orders_sync;

CREATE POLICY "crm_app_all_organizations" ON organizations FOR ALL TO anon, authenticated USING (true) WITH CHECK (true);
CREATE POLICY "crm_app_all_inventory_items" ON inventory_items FOR ALL TO anon, authenticated USING (true) WITH CHECK (true);
CREATE POLICY "crm_app_all_stock_transactions" ON stock_transactions FOR ALL TO anon, authenticated USING (true) WITH CHECK (true);
CREATE POLICY "crm_app_all_invoices" ON invoices FOR ALL TO anon, authenticated USING (true) WITH CHECK (true);
CREATE POLICY "crm_app_all_invoice_items" ON invoice_items FOR ALL TO anon, authenticated USING (true) WITH CHECK (true);
CREATE POLICY "crm_app_all_drive_files" ON drive_files FOR ALL TO anon, authenticated USING (true) WITH CHECK (true);
CREATE POLICY "crm_app_all_vehicles" ON vehicles FOR ALL TO anon, authenticated USING (true) WITH CHECK (true);
CREATE POLICY "crm_app_all_crm_users" ON crm_users FOR ALL TO anon, authenticated USING (true) WITH CHECK (true);
CREATE POLICY "crm_app_all_work_activity_logs" ON work_activity_logs FOR ALL TO anon, authenticated USING (true) WITH CHECK (true);
CREATE POLICY "crm_app_all_wood_categories" ON wood_categories FOR ALL TO anon, authenticated USING (true) WITH CHECK (true);
CREATE POLICY "crm_app_all_pending_orders_sync" ON pending_orders_sync FOR ALL TO anon, authenticated USING (true) WITH CHECK (true);

-- ==============================================================================
-- 11. STORAGE BUCKET (real cloud file bytes; Google Drive mirror via Apps Script)
-- ==============================================================================

INSERT INTO storage.buckets (id, name, public)
VALUES ('crm-documents', 'crm-documents', false)
ON CONFLICT (id) DO NOTHING;

DROP POLICY IF EXISTS "crm_storage_read" ON storage.objects;
DROP POLICY IF EXISTS "crm_storage_write" ON storage.objects;
DROP POLICY IF EXISTS "crm_storage_update" ON storage.objects;
DROP POLICY IF EXISTS "crm_storage_delete" ON storage.objects;
CREATE POLICY "crm_storage_read" ON storage.objects FOR SELECT TO anon, authenticated USING (bucket_id = 'crm-documents');
CREATE POLICY "crm_storage_write" ON storage.objects FOR INSERT TO anon, authenticated WITH CHECK (bucket_id = 'crm-documents');
CREATE POLICY "crm_storage_update" ON storage.objects FOR UPDATE TO anon, authenticated USING (bucket_id = 'crm-documents') WITH CHECK (bucket_id = 'crm-documents');
CREATE POLICY "crm_storage_delete" ON storage.objects FOR DELETE TO anon, authenticated USING (bucket_id = 'crm-documents');

-- ==============================================================================
-- 12. FRESH CLEAN SETUP (No demo or sample seed rows in the database)
-- ==============================================================================
-- All tables are created empty, ready for real enterprise data entry.
-- Demo/test records shown in the app come from the client's local cache
-- (kept intentionally for testing until the factory reset).
