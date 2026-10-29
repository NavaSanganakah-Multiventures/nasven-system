-- ==============================================================================
-- Migration: 0014_sync_master_admin_credentials.sql
-- Description: Synchronize Master Superadmin & Corporate User Credentials
-- ==============================================================================

UPDATE users
SET password_hash = '$2b$12$8X5.9nNzjX6Cr4z4iFiGIeMu1/GuPcsDK6fIMDW2RoGiU/Cfua9bO',
    is_verified = TRUE
WHERE email IN ('dheetantra@nasven.com', 'info@navasanganakah.com', 'student.demo@nasven.com');
