-- =====================================================================
-- MIGRATION: Credo payments
-- =====================================================================
-- Run this once in Supabase's SQL Editor.
--
-- When a customer starts a Credo payment, the booking details (trip,
-- seats, passenger, promo code...) are saved here first. When Credo
-- confirms the payment, the real booking is created from this saved
-- copy. Rows here are only "payments in progress" — the real bookings
-- still live in the bookings table as before.
-- =====================================================================

CREATE TABLE IF NOT EXISTS pending_payments (
    reference          VARCHAR(100) PRIMARY KEY,      -- our own CRD-... reference
    gateway            VARCHAR(20)  NOT NULL DEFAULT 'credo',
    gateway_reference  VARCHAR(100),                  -- Credo's own vs_... reference
    expected_kobo      BIGINT       NOT NULL,         -- what the customer should be charged
    details            JSONB        NOT NULL,         -- the booking details to create on success
    created_at         TIMESTAMPTZ  NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_pending_payments_gateway_reference
    ON pending_payments (gateway_reference);

-- Locked down: only the backend (which connects directly) uses this
-- table. Nothing should reach it through Supabase's public Data API.
ALTER TABLE pending_payments ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON pending_payments FROM anon, authenticated;
