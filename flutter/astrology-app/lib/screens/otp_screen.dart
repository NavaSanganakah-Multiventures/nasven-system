import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../api/auth_api.dart';
import '../providers/auth_provider.dart';

/// One screen, two OTP purposes:
/// - email verification right after registration (`isTwoFactor == false`)
/// - the 2FA login challenge (`isTwoFactor == true`)
class OtpScreen extends ConsumerStatefulWidget {
  const OtpScreen({super.key, required this.isTwoFactor, this.email});

  final bool isTwoFactor;
  final String? email;

  @override
  ConsumerState<OtpScreen> createState() => _OtpScreenState();
}

class _OtpScreenState extends ConsumerState<OtpScreen> {
  final _otp = TextEditingController();
  bool _busy = false;
  String? _error;

  String get _title => widget.isTwoFactor
      ? 'दो-सौतिय सत्यापन (2FA)'
      : 'ईमेल सत्यापन';
  String get _hint => widget.isTwoFactor
      ? 'आपके ईमेल पर भेजा गया 6-अंकीय OTP दर्ज करें'
      : '${widget.email ?? 'आपके ईमेल'} पर भेजा गया 6-अंकीय OTP दर्ज करें';

  Future<void> _submit() async {
    final code = _otp.text.trim();
    if (code.length < 4) return;
    setState(() {
      _busy = true;
      _error = null;
    });
    try {
      final auth = ref.read(authProvider.notifier);
      if (widget.isTwoFactor) {
        await auth.verifyTwoFactor(code);
      } else {
        await auth.verifyEmail(code);
      }
    } catch (e) {
      setState(() => _error = e.toString());
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  Future<void> _resend() async {
    final auth = ref.read(authProvider);
    try {
      if (widget.isTwoFactor && auth.twoFactorToken != null) {
        await AuthApi.resendTwoFactor(auth.twoFactorToken!);
      }
    } catch (_) {}
  }

  @override
  void dispose() {
    _otp.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(title: Text(_title)),
      body: SafeArea(
        child: Padding(
          padding: const EdgeInsets.all(24),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              const SizedBox(height: 8),
              Text(_hint, style: Theme.of(context).textTheme.bodyLarge),
              const SizedBox(height: 24),
              TextField(
                controller: _otp,
                keyboardType: TextInputType.number,
                maxLength: 6,
                textAlign: TextAlign.center,
                style: const TextStyle(
                    fontSize: 26, letterSpacing: 10, fontWeight: FontWeight.w700),
                decoration: const InputDecoration(counterText: '', hintText: '••••••'),
              ),
              const SizedBox(height: 18),
              if (_error != null)
                Padding(
                  padding: const EdgeInsets.only(bottom: 14),
                  child: Text(
                    _error!,
                    style: const TextStyle(color: Color(0xFFef4444)),
                  ),
                ),
              FilledButton(
                onPressed: _busy ? null : () => _submit(),
                child: _busy
                    ? const SizedBox(
                        height: 20,
                        width: 20,
                        child: CircularProgressIndicator(strokeWidth: 2),
                      )
                    : const Text('सत्यापित करें'),
              ),
              if (widget.isTwoFactor)
                TextButton(
                  onPressed: _busy ? null : () => _resend(),
                  child: const Text('OTP दोबारा भेजें'),
                ),
            ],
          ),
        ),
      ),
    );
  }
}
