import 'dart:async';

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:shared_preferences/shared_preferences.dart';

import '../api/api_client.dart';
import '../api/auth_api.dart';
import '../api/astrology_api.dart';
import '../api/notifications_api.dart';
import '../services/push_service.dart';

/// Session state shared by every screen.
class AuthState {
  const AuthState({
    this.status = AuthStatus.checking,
    this.email,
    this.needsEmailVerification = false,
    this.twoFactorToken,
  });

  final AuthStatus status;
  final String? email;
  final bool needsEmailVerification;
  final String? twoFactorToken;
}

enum AuthStatus { checking, signedOut, needsOtp, signedIn }

class AuthNotifier extends StateNotifier<AuthState> {
  AuthNotifier([this._ref]) : super(const AuthState()) {
    ApiClient.onSessionExpired = () {
      unawaited(PushService.reset(deleteToken: true));
      state = const AuthState(status: AuthStatus.signedOut);
      _ref?.invalidate(profileProvider);
    };
    _restore();
  }

  final Ref? _ref;

  Future<void> _restore() async {
    final token = await ApiClient.getAccessToken();
    state = AuthState(
      status: token == null ? AuthStatus.signedOut : AuthStatus.signedIn,
    );
    if (token != null) {
      unawaited(PushService.syncToken());
    }
  }

  Future<String?> login(String email, String password) async {
    final data = await AuthApi.login(email, password);
    if (data['requiresTwoFactor'] == true) {
      state = AuthState(
        status: AuthStatus.needsOtp,
        email: email,
        twoFactorToken: data['twoFactorToken'] as String?,
      );
      return 'twoFactor';
    }
    await _finishLogin(data);
    return null;
  }

  Future<void> register(String fullName, String email, String password) async {
    await AuthApi.register(fullName, email, password);
    state = AuthState(
      status: AuthStatus.signedOut,
      email: email,
      needsEmailVerification: true,
    );
  }

  Future<void> verifyEmail(String otp) async {
    final email = state.email;
    if (email == null) return;
    await AuthApi.verifyEmail(email, otp);
    state = AuthState(status: AuthStatus.signedOut, email: email);
  }

  Future<void> verifyTwoFactor(String code) async {
    final token = state.twoFactorToken;
    if (token == null) return;
    final data = await AuthApi.verifyTwoFactor(token, code);
    await _finishLogin(data);
  }

  Future<void> logout() async {
    await PushService.reset(deleteToken: true);
    await ApiClient.clearTokens();
    _ref?.invalidate(profileProvider);
    state = const AuthState(status: AuthStatus.signedOut);
  }

  Future<void> _finishLogin(Map<String, dynamic> data) async {
    final tokens = data['tokens'] as Map<String, dynamic>?;
    if (tokens == null) return;
    await ApiClient.saveTokens(
      tokens['accessToken'] as String,
      tokens['refreshToken'] as String,
    );
    _ref?.invalidate(profileProvider);
    state = AuthState(
      status: AuthStatus.signedIn,
      email: (data['user'] as Map<String, dynamic>?)?['email'] as String?,
    );
    unawaited(PushService.syncToken());
  }
}

final authProvider =
    StateNotifierProvider<AuthNotifier, AuthState>((ref) => AuthNotifier(ref));

/// Home dashboard data (profile + quota), refreshed on demand.
final profileProvider = FutureProvider<Map<String, dynamic>>(
  (ref) async => AstrologyApi.fetchProfile(),
);

/// Cached unread notification count so rebuilds never spam /notifications.
/// Errors surface through AsyncValue instead of being cached as zero.
final unreadNotificationsProvider = FutureProvider.autoDispose<int>(
  (ref) async => NotificationsApi.fetchUnreadCount(),
);

/// Selected calculation tradition preference synced with nasven-astrology.
/// `drik` runs live on api.nasven.com; `grahalaghava` stays transparently marked
/// as syncing until the Gregorian civil-time solver endpoint is deployed.
enum CalculationTradition { drik, grahalaghava }

class CalculationTraditionNotifier extends StateNotifier<CalculationTradition> {
  CalculationTraditionNotifier() : super(CalculationTradition.drik) {
    _restore();
  }

  static const _prefKey = 'nasven_calc_tradition';
  bool _userSelected = false;

  Future<void> _restore() async {
    try {
      final prefs = await SharedPreferences.getInstance();
      final saved = prefs.getString(_prefKey);
      if (!_userSelected && mounted && saved == CalculationTradition.grahalaghava.name) {
        state = CalculationTradition.grahalaghava;
      }
    } catch (_) {
      // Keep default Drik when storage is unavailable (e.g. unit tests).
    }
  }

  Future<void> select(CalculationTradition next) async {
    _userSelected = true;
    state = next;
    try {
      final prefs = await SharedPreferences.getInstance();
      await prefs.setString(_prefKey, next.name);
    } catch (_) {
      // Ignore storage persistence errors gracefully.
    }
  }
}

final calculationTraditionProvider =
    StateNotifierProvider<CalculationTraditionNotifier, CalculationTradition>(
  (ref) => CalculationTraditionNotifier(),
);
