-- =========================================================================
-- FHA PLATFORM: MIGRATION V3 — PAYMENT GATEWAYS GOVERNANCE SCHEMA
-- =========================================================================

CREATE TABLE IF NOT EXISTS payment_gateways (
  id VARCHAR(64) PRIMARY KEY,
  name VARCHAR(100) NOT NULL,
  code VARCHAR(50) UNIQUE NOT NULL,
  description TEXT,
  is_enabled BOOLEAN DEFAULT TRUE NOT NULL,
  environment VARCHAR(20) DEFAULT 'TEST' NOT NULL, -- 'TEST' or 'LIVE'
  is_default BOOLEAN DEFAULT FALSE NOT NULL,
  supported_currencies TEXT[] DEFAULT ARRAY['NGN', 'USD'],
  public_key VARCHAR(255),
  webhook_secret VARCHAR(255),
  updated_by VARCHAR(64),
  updated_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL
);

-- Seed initial standard Payment Gateways
INSERT INTO payment_gateways (id, name, code, description, is_enabled, environment, is_default, supported_currencies, public_key, webhook_secret)
VALUES 
  (
    'gw-paystack',
    'Paystack Payment Gateway',
    'PAYSTACK',
    'Primary payment infrastructure supporting Mastercard, Visa, Verve, Direct Bank Transfer, and USSD for automated milestone disbursements.',
    TRUE,
    'TEST',
    TRUE,
    ARRAY['NGN', 'USD', 'GHS'],
    'pk_test_paystack_fha_master_demo',
    'sk_test_paystack_secret_key_mock'
  ),
  (
    'gw-flutterwave',
    'Flutterwave Enterprise Engine',
    'FLUTTERWAVE',
    'Multi-currency processing engine for diaspora housing subscriptions, corporate remittance, and virtual account collections.',
    TRUE,
    'TEST',
    FALSE,
    ARRAY['NGN', 'USD', 'GBP', 'EUR'],
    'FLWPUBK_TEST-fha-enterprise-demo',
    'fha_flutterwave_secret_hash_2026'
  ),
  (
    'gw-remita',
    'Remita TSA e-Collection Gateway',
    'REMITA',
    'Federal Treasury Single Account (TSA) compliant gateway for government revenue collection, RRR generation, and statutory fees.',
    TRUE,
    'TEST',
    FALSE,
    ARRAY['NGN'],
    'remita_pub_fha_tsa_2026',
    'remita_sec_fha_tsa_2026'
  ),
  (
    'gw-cbn-rtgs',
    'CBN RTGS Central Settlement',
    'CBN_RTGS',
    'Direct interbank gross settlement via Central Bank of Nigeria for high-value contractor certificate disbursements.',
    FALSE,
    'TEST',
    FALSE,
    ARRAY['NGN'],
    'cbn_rtgs_pub_fha_auth',
    'cbn_rtgs_sec_fha_auth'
  )
ON CONFLICT (code) DO UPDATE
SET name = EXCLUDED.name,
    description = EXCLUDED.description,
    supported_currencies = EXCLUDED.supported_currencies;
