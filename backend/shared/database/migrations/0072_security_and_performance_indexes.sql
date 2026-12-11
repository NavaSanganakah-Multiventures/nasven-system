-- NASVEN Additive Security & Performance Indexes Migration (0072)
-- Rule 04 compliant: pure additive IF NOT EXISTS statements, no internal BEGIN/COMMIT.

CREATE INDEX IF NOT EXISTS idx_astro_calc_history_ip_created
  ON astrology_calculation_history (ip_address, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_astro_api_keys_user_status
  ON astrology_api_keys (user_id, status);

CREATE INDEX IF NOT EXISTS idx_razorpay_subs_user_created
  ON razorpay_subscriptions (user_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_razorpay_orders_user_prod_status
  ON razorpay_orders (user_id, product_ref, status);

CREATE INDEX IF NOT EXISTS idx_razorpay_payments_rzp_order
  ON razorpay_payments (razorpay_order_id);

CREATE INDEX IF NOT EXISTS idx_astro_appointments_org_status_created
  ON astrology_appointments (org_id, status, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_astro_appointments_astrologer_slot
  ON astrology_appointments (org_id, astrologer_id, status, preferred_date, preferred_slot);

CREATE INDEX IF NOT EXISTS idx_astrologers_org_created
  ON astrologers (org_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_yagya_services_active_order
  ON yagya_services (is_active, sort_order ASC, name ASC);

CREATE INDEX IF NOT EXISTS idx_yagya_testimonials_approved_created
  ON yagya_testimonials (is_approved, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_ashram_seva_org_created
  ON ashram_seva_bookings (org_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_org_subs_org_created
  ON organization_subscriptions (org_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_astro_notifications_org_created
  ON astrology_notifications (org_id, created_at DESC);
