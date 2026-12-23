-- Run only against a disposable PostgreSQL database after all migrations.
-- psql -X -v ON_ERROR_STOP=1 -f backend/tests/test-report-catalogue.sql
BEGIN;
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM payment_products
    WHERE product_code = 'astro_deep_report' AND product_kind = 'astrology_report'
      AND currency = 'INR' AND amount_paise = 50000 AND status = 'ACTIVE'
  ) THEN RAISE EXCEPTION 'Missing or incorrect deep report product'; END IF;

  IF (SELECT count(*) FROM payment_products WHERE product_code IN
      ('astro_consult_kundli', 'astro_consult_vivah', 'astro_consult_deep')) <> 3
  THEN RAISE EXCEPTION 'Missing consultation products'; END IF;

  IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema = 'public'
      AND table_name = 'astrology_api_keys' AND column_name = 'api_key')
  THEN RAISE EXCEPTION 'Legacy API key column remains after replay'; END IF;
END $$;

UPDATE payment_products SET status = 'ARCHIVED', amount_paise = 12345
WHERE product_code = 'astro_deep_report';
\ir ../shared/database/migrations/0106_astro_deep_report_product.sql
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM payment_products WHERE product_code = 'astro_deep_report'
      AND status = 'ARCHIVED' AND amount_paise = 12345)
  THEN RAISE EXCEPTION 'Replaying 0106 changed a configured product'; END IF;
END $$;
ROLLBACK;
