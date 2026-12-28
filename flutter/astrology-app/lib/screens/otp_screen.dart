import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../api/auth_api.dart';
import '../providers/auth_provider.dart';
import '../theme/app_theme.dart';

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
        child: ListView(
          padding: const EdgeInsets.fromLTRB(20, 16, 20, 24),
          children: [
            Center(
              child: Container(
                width: 64,
                height: 64,
                decoration: BoxDecoration(
                  color: AppColors.amberTint,
                  shape: BoxShape.circle,
                  border: Border.all(
                    color: AppColors.amber.withValues(alpha: 0.55),
                    width: 1.5,
                  ),
                ),
                child: Icon(
                  widget.isTwoFactor ? Icons.shield_outlined : Icons.mail_outline,
                  color: AppColors.amber,
                  size: 30,
                ),
              ),
            ),
            const SizedBox(height: 16),
            Text(
              _hint,
              textAlign: TextAlign.center,
              style: Theme.of(context).textTheme.bodyLarge?.copyWith(height: 1.4),
            ),
            const SizedBox(height: 24),
            TextField(
              controller: _otp,
              keyboardType: TextInputType.number,
              textInputAction: TextInputAction.done,
              autofillHints: const [AutofillHints.oneTimeCode],
              onSubmitted: (_) => _busy ? null : _submit(),
              maxLength: 6,
              textAlign: TextAlign.center,
              style: const TextStyle(
                  fontSize: 26, letterSpacing: 10, fontWeight: FontWeight.w700),
              decoration: const InputDecoration(
                counterText: '',
                hintText: '••••••',
                labelText: 'OTP कोड',
                prefixIcon: Icon(Icons.pin_outlined, color: AppColors.textMuted),
              ),
            ),
            const SizedBox(height: 18),
            if (_error != null)
              Container(
                margin: const EdgeInsets.only(bottom: 14),
                padding: const EdgeInsets.all(12),
                decoration: BoxDecoration(
                  color: AppColors.dangerTint,
                  borderRadius: BorderRadius.circular(12),
                  border: Border.all(color: AppColors.danger.withValues(alpha: 0.45)),
                ),
                child: Row(
                  children: [
                    const Icon(Icons.error_outline, color: AppColors.danger, size: 18),
                    const SizedBox(width: 8),
                    Expanded(
                      child: Text(
                        _error!,
                        style: const TextStyle(color: AppColors.danger, fontSize: 12.5),
                      ),
                    ),
                  ],
                ),
              ),
            FilledButton(
              onPressed: _busy ? null : () => _submit(),
              child: _busy
                  ? const SizedBox(
                      height: 20,
                      width: 20,
                      child: CircularProgressIndicator(
                        strokeWidth: 2,
                        color: Colors.black,
                      ),
                    )
                  : const Text('सत्यापित करें'),
            ),
            if (widget.isTwoFactor)
              TextButton.icon(
                onPressed: _busy ? null : () => _resend(),
                icon: const Icon(Icons.refresh, size: 16),
                label: const Text('OTP दोबारा भेजें'),
              ),
            const SizedBox(height: 10),
            const Text(
              'कोड केवल आपके ईमेल पर भेजा गया है — किसी के साथ साझा न करें।',
              textAlign: TextAlign.center,
              style: TextStyle(fontSize: 12, color: AppColors.textSecondary),
            ),
          ],
        ),
      ),
    );
  }
}
