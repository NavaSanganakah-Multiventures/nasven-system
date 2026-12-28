import 'dart:convert';

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';

import 'package:dio/dio.dart';

import 'package:nasven_astrology/api/api_client.dart';
import 'package:nasven_astrology/models/birth_details.dart';
import 'package:nasven_astrology/providers/auth_provider.dart';
import 'package:nasven_astrology/screens/astrologer_detail_screen.dart';
import 'package:nasven_astrology/screens/calc_tool_screen.dart';
import 'package:nasven_astrology/screens/notifications_screen.dart';
import 'package:nasven_astrology/screens/numerology_screen.dart';
import 'package:nasven_astrology/screens/otp_screen.dart';
import 'package:nasven_astrology/screens/paya_rashi_screen.dart';
import 'package:nasven_astrology/screens/register_screen.dart';
import 'package:nasven_astrology/theme/app_theme.dart';

/// Widget smoke tests for the screens polished in the 0.7.8 pass: each one
/// must render its hero/header, key fields and (where applicable) mock-data
/// driven content without overflow or exceptions. Golden PNGs for these
/// screens are generated on the Windows workstation, so this file verifies
/// structure instead of pixels.
void main() {
  TestWidgetsFlutterBinding.ensureInitialized();

  setUp(() {
    _StorageStub.install();
  });

  void useMocks(String mode) {
    ApiClient.dio.httpClientAdapter = _MockAdapter(mode);
  }

  Future<void> tallSurface(WidgetTester tester) async {
    tester.view.physicalSize = const Size(800, 3200);
    tester.view.devicePixelRatio = 1.0;
    addTearDown(() {
      tester.view.resetPhysicalSize();
      tester.view.resetDevicePixelRatio();
    });
  }

  Widget app(Widget home) => MaterialApp(
        theme: buildNasvenTheme(),
        home: home,
      );

  /// Auth screens pump under a container with the [_SignedInAuth] double.
  /// The base constructor starts async `_restore()` (stubbed storage reads
  /// null, so it settles on signedOut) — any signed-in state set before
  /// that settles would be overwritten, so this helper first pumps until
  /// restore leaves `checking`, and only then marks signed-in.
  Future<void> pumpAuthScreen(WidgetTester tester, Widget home) async {
    final container = ProviderContainer(
      overrides: [
        authProvider.overrideWith((ref) => _SignedInAuth()),
      ],
    );
    addTearDown(container.dispose);
    await tester.pumpWidget(
      UncontrolledProviderScope(
        container: container,
        child: MaterialApp(
          theme: buildNasvenTheme(),
          home: home,
        ),
      ),
    );
    for (var i = 0;
        i < 20 && container.read(authProvider).status == AuthStatus.checking;
        i++) {
      await tester.pump(const Duration(milliseconds: 10));
    }
    (container.read(authProvider.notifier) as _SignedInAuth).markSignedIn();
    await tester.pump();
    expect(container.read(authProvider).status, AuthStatus.signedIn);
  }

  testWidgets('Numerology hero renders with a single name field',
      (tester) async {
    await tallSurface(tester);
    await tester.pumpWidget(app(const NumerologyScreen()));
    await tester.pump();

    expect(find.text('अंक ज्योतिष'), findsWidgets);
    expect(find.text('नामांक व जन्मांक'), findsOneWidget);
    // The duplicate top name field is gone; the birth form owns the name.
    expect(find.text('पूरा नाम'), findsNothing);
    expect(find.text('नाम'), findsOneWidget);
    expect(find.text('अंक गणना करें'), findsOneWidget);
    expect(tester.takeException(), isNull);
  });

  testWidgets('Register card matches login pattern with password toggle',
      (tester) async {
    await tallSurface(tester);
    await pumpAuthScreen(tester, const RegisterScreen());

    expect(find.text('खाता बनाएं'), findsWidgets);
    expect(find.text('पूरा नाम'), findsOneWidget);
    expect(find.text('ईमेल'), findsOneWidget);
    expect(find.byTooltip('पासवर्ड दिखाएँ'), findsOneWidget);
    expect(tester.takeException(), isNull);
  });

  testWidgets('OTP email mode shows hint and code field', (tester) async {
    await tallSurface(tester);
    await pumpAuthScreen(
      tester,
      const OtpScreen(isTwoFactor: false, email: 'me@example.com'),
    );

    expect(find.text('ईमेल सत्यापन'), findsOneWidget);
    expect(find.textContaining('me@example.com'), findsOneWidget);
    expect(find.text('OTP कोड'), findsOneWidget);
    expect(find.text('OTP दोबारा भेजें'), findsNothing);
    expect(tester.takeException(), isNull);
  });

  testWidgets('OTP 2FA mode offers resend', (tester) async {
    await tallSurface(tester);
    await pumpAuthScreen(tester, const OtpScreen(isTwoFactor: true));

    expect(find.text('दो-सौतिय सत्यापन (2FA)'), findsOneWidget);
    expect(find.text('OTP दोबारा भेजें'), findsOneWidget);
    expect(tester.takeException(), isNull);
  });

  testWidgets('CalcTool hero shows the tool title and form', (tester) async {
    await tallSurface(tester);
    await tester.pumpWidget(app(
      const CalcToolScreen(title: 'परीक्षण गणना', path: '/test-calc'),
    ));
    await tester.pump();

    expect(find.text('वैदिक गणना'), findsOneWidget);
    expect(find.text('परीक्षण गणना'), findsWidgets);
    expect(find.text('परिणाम'), findsNothing);
    expect(tester.takeException(), isNull);
  });

  testWidgets('Notifications empty state renders', (tester) async {
    await tallSurface(tester);
    useMocks('empty-feed');
    await tester.pumpWidget(app(const NotificationsScreen()));
    await tester.pumpAndSettle(const Duration(milliseconds: 100));

    expect(find.text('अभी कोई सूचना नहीं है'), findsOneWidget);
    expect(tester.takeException(), isNull);
  });

  testWidgets('Notifications unread strip and card render', (tester) async {
    await tallSurface(tester);
    useMocks('unread-feed');
    await tester.pumpWidget(app(const NotificationsScreen()));
    await tester.pumpAndSettle(const Duration(milliseconds: 100));

    expect(find.textContaining('अपठित सूचनाएँ'), findsOneWidget);
    expect(find.text('परीक्षण सूचना'), findsOneWidget);
    expect(tester.takeException(), isNull);
  });

  testWidgets('AstrologerDetail hero, badges and slots render',
      (tester) async {
    await tallSurface(tester);
    useMocks('astrologer');
    await tester.pumpWidget(app(const AstrologerDetailScreen(astrologerId: 'a1')));
    await tester.pumpAndSettle(const Duration(milliseconds: 100));

    expect(find.text('पं. वेदांत शास्त्री'), findsWidgets);
    expect(find.text('सत्यापित ज्योतिषी'), findsOneWidget);
    expect(find.text('विवाह एवं मिलान'), findsOneWidget);
    expect(find.text('सेवा चुनें'), findsOneWidget);
    expect(find.text('10:30'), findsOneWidget);
    expect(tester.takeException(), isNull);
  });

  testWidgets('PayaRashi summary chips render from initial astro',
      (tester) async {
    await tallSurface(tester);
    const birth = BirthDetails(
      name: 'परीक्षण जातक',
      date: '1995-06-15',
      time: '10:30',
      city: City('Ujjain', 'उज्जैन', 23.1765, 75.7885, 5.5),
    );
    Map<String, dynamic> body(int rashi, String name) => <String, dynamic>{
          'rashi': rashi,
          'rashiName': name,
          'nirayana': 100.0,
        };
    final astro = <String, dynamic>{
      'planets': <String, dynamic>{
        'lagna': body(4, 'कर्क'),
        'sun': body(6, 'कन्या'),
        'moon': <String, dynamic>{
          'rashi': 5,
          'rashiName': 'सिंह',
          'nirayana': 170.0,
          'nakshatra': 14,
          'nakshatraName': 'चित्रा',
          'nakshatra_swami': 'मंगल',
        },
        'mars': body(6, 'कन्या'),
        'mercury': body(6, 'कन्या'),
        'jupiter': body(6, 'कन्या'),
        'venus': body(4, 'कर्क'),
        'saturn': body(4, 'कर्क'),
        'rahu': body(1, 'मेष'),
        'ketu': body(7, 'तुला'),
      },
    };

    await tester.pumpWidget(app(
      PayaRashiScreen(initialBirth: birth, initialAstro: astro),
    ));
    await tester.pump();

    expect(find.text('सिंह राशि'), findsWidgets);
    expect(find.text('पाया: '), findsOneWidget);
    expect(find.text('गांडमूल: '), findsOneWidget);
    expect(find.text('मंगल दोष: '), findsOneWidget);
    expect(find.text('काल सर्प: '), findsOneWidget);
    expect(tester.takeException(), isNull);
  });
}

class _SignedInAuth extends AuthNotifier {
  /// Sets signed-in state. Callers must invoke this only after the base
  /// constructor's async `_restore()` has settled (see pumpAuthScreen),
  /// otherwise restore overwrites it with signedOut.
  void markSignedIn() {
    state = const AuthState(status: AuthStatus.signedIn, email: 'jyotish@nasven.com');
  }
}

/// Screens that touch tokens hit flutter_secure_storage, which has no test
/// implementation; stub the channel (same pattern as the screenshot suite).
/// Reads return null, so auth restore settles on signedOut first.
class _StorageStub {
  static void install() {
    TestDefaultBinaryMessengerBinding.instance.defaultBinaryMessenger
        .setMockMethodCallHandler(
      const MethodChannel('plugins.it_nomads.com/flutter_secure_storage'),
      (call) async => null,
    );
  }
}

class _MockAdapter implements HttpClientAdapter {
  _MockAdapter(this._mode);

  final String _mode;

  @override
  Future<ResponseBody> fetch(
    RequestOptions options,
    Stream<Uint8List>? dataStream,
    Future<void>? cancelFuture,
  ) async {
    final data = _respond(options.path);
    final bytes = utf8.encode(json.encode({'success': true, 'data': data}));
    return ResponseBody(
      Stream.value(Uint8List.fromList(bytes)),
      200,
      headers: {
        'content-type': ['application/json'],
      },
    );
  }

  @override
  void close({bool force = false}) {}

  dynamic _respond(String path) {
    if (path.contains('/availability')) {
      return {
        'slots': [
          {'slot': '10:30', 'available': true},
          {'slot': '11:30', 'available': false},
        ],
      };
    }
    if (path.contains('/astrologers/')) {
      return {
        'astrologer': {
          'id': 'a1',
          'display_name': 'पं. वेदांत शास्त्री',
          'bio': 'परीक्षण परिचय',
          'experience_years': 25,
          'languages': ['hi', 'sa'],
          'specialties': ['विवाह एवं मिलान', 'मुहूर्त'],
          'kyc_status': 'VERIFIED',
          'avg_rating': 4.9,
          'review_count': 217,
        },
        'services': [
          {
            'id': 's1',
            'title': 'विवाह परामर्श',
            'duration_minutes': 30,
            'fee_paise': 30000,
          },
        ],
        'reviews': <dynamic>[],
      };
    }
    if (path.contains('/notifications')) {
      if (_mode == 'unread-feed') {
        return {
          'notifications': [
            {
              'id': 'n1',
              'type': 'GENERAL',
              'title': 'परीक्षण सूचना',
              'body': 'परीक्षण विवरण',
              'created_at': '2026-12-28T10:00:00',
              'read_at': null,
            },
          ],
          'unread': 1,
        };
      }
      return {
        'notifications': <dynamic>[],
        'unread': 0,
      };
    }
    return <String, dynamic>{};
  }
}
