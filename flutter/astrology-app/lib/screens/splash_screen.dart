import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../providers/auth_provider.dart';
import 'login_screen.dart';
import 'otp_screen.dart';
import 'shell_screen.dart';

/// Root gate: watches the session state and shows the matching screen.
/// No manual navigation for the auth flow - the state drives the screen.
class AuthGate extends ConsumerWidget {
  const AuthGate({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final auth = ref.watch(authProvider);

    switch (auth.status) {
      case AuthStatus.checking:
        return const _SplashView();
      case AuthStatus.signedIn:
        return const ShellScreen();
      case AuthStatus.needsOtp:
        return OtpScreen(
          isTwoFactor: auth.twoFactorToken != null,
          email: auth.email,
        );
      case AuthStatus.signedOut:
        return auth.needsEmailVerification
            ? OtpScreen(isTwoFactor: false, email: auth.email)
            : const LoginScreen();
    }
  }
}

/// Brand splash shown only while the stored session is being restored.
class _SplashView extends StatelessWidget {
  const _SplashView();

  @override
  Widget build(BuildContext context) {
    return const Scaffold(
      body: Center(
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            Text('🕉️', style: TextStyle(fontSize: 56)),
            SizedBox(height: 12),
            Text(
              'NASVEN Jyotish',
              style: TextStyle(fontSize: 26, fontWeight: FontWeight.w800),
            ),
            SizedBox(height: 8),
            Text('वैदिक ज्योतिष — शास्त्रीय व शुद्ध', style: TextStyle(fontSize: 13)),
            SizedBox(height: 28),
            CircularProgressIndicator(strokeWidth: 2),
          ],
        ),
      ),
    );
  }
}
