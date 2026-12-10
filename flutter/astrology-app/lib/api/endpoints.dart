/// NASVEN online API endpoints (api.nasven.com) - single source of truth.
/// API_BASE override is only for local UI testing (screenshots); the
/// shipped Android app always talks to production.
class Endpoints {
  Endpoints._();

  static const String baseUrl =
      String.fromEnvironment('API_BASE', defaultValue: 'https://api.nasven.com');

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

  // Push notifications & in-app feed
  static const String notifications = '/api/v1/astrology/notifications';
  static const String notificationsReadAll =
      '/api/v1/astrology/notifications/read-all';
  static const String pushToken = '/api/v1/astrology/notifications/token';
  static String notificationRead(String id) =>
      '/api/v1/astrology/notifications/$id/read';

  // Extended calculation services (same birth-details shape)
  static const _calc = '/api/v1/astrology';
  static const String yogas = '$_calc/yogas';
  static const String doshas = '$_calc/doshas';
  static const String sadesati = '$_calc/sadesati';
  static const String varshphal = '$_calc/varshphal';
  static const String gochar = '$_calc/gochar';
  static const String ashtakvarga = '$_calc/ashtakvarga';
  static const String shadbala = '$_calc/shadbala';
  static const String bhavachalit = '$_calc/bhavachalit';
  static const String varga = '$_calc/varga';
  static const String jaimini = '$_calc/jaimini';
  static const String kp = '$_calc/kp';
  static const String lalkitab = '$_calc/lalkitab';
  static const String prashna = '$_calc/prashna';
  static const String sankranti = '$_calc/sankranti';
  static const String mandochch = '$_calc/mandochch';
  static const String reverse = '$_calc/reverse';
  static const String numerology = '$_calc/numerology';
  static const String choghadiya = '$_calc/muhurat/choghadiya';
  static const String vivahMuhurat = '$_calc/muhurat/vivah';
  static const String deepReport = '$_calc/reports/deep';
  static const String reviews = '$_calc/astrologers/reviews';

  static String reportStatus(String jobId) => '$_calc/reports/$jobId';
}
