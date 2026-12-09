/// NASVEN online API endpoints (api.nasven.com) - single source of truth.
class Endpoints {
  Endpoints._();

  static const String baseUrl = 'https://api.nasven.com';

  // Central SSO auth
  static const String register = '/api/v1/auth/register';
  static const String login = '/api/v1/auth/login';
  static const String twoFactorVerify = '/api/v1/auth/2fa/verify';
  static const String twoFactorResend = '/api/v1/auth/2fa/resend';
  static const String verifyEmail = '/api/v1/auth/verify-email';
  static const String verifyEmailResend = '/api/v1/auth/verify-email/resend';
  static const String refresh = '/api/v1/auth/refresh';

  // Astrology account
  static const String profile = '/api/v1/astrology/profile';
  static const String plans = '/api/v1/astrology/plans';

  // Calculations (Phase 2 tools)
  static const String astro = '/api/v1/astrology/astro';
  static const String chartSvg = '/api/v1/astrology/chart/svg';
  static const String panchang = '/api/v1/astrology/panchang';
  static const String matchmaking = '/api/v1/astrology/matchmaking/ashtakoot';
  static const String dasha = '/api/v1/astrology/dasha';

  // Astrologer marketplace (Phase 4)
  static const String astrologers = '/api/v1/astrology/astrologers';
  static const String consultations = '/api/v1/astrology/consultations';
  static const String myConsultations = '/api/v1/astrology/consultations/mine';
}
