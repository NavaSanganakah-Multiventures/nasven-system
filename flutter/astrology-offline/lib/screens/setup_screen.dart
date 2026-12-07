// First run: who is this astrologer?
//
// The app is NASVEN. The astrologer's own name, firm and letterhead details are
// set here once and printed on every report. No account, no password, no server.

import 'package:flutter/material.dart';

import '../data/app_database.dart';
import '../theme/design_tokens.dart';
import '../widgets/sky_line_art.dart';

class SetupScreen extends StatefulWidget {
  const SetupScreen({super.key});

  @override
  State<SetupScreen> createState() => _SetupScreenState();
}

class _SetupScreenState extends State<SetupScreen> {
  final _formKey = GlobalKey<FormState>();
  final _name = TextEditingController();
  final _firm = TextEditingController();
  final _phone = TextEditingController();
  final _email = TextEditingController();
  final _address = TextEditingController();
  bool _saving = false;

  @override
  void dispose() {
    _name.dispose();
    _firm.dispose();
    _phone.dispose();
    _email.dispose();
    _address.dispose();
    super.dispose();
  }

  Future<void> _save() async {
    if (!(_formKey.currentState?.validate() ?? false)) return;
    setState(() => _saving = true);
    try {
      await AppDatabase.instance.saveProfile(
        AstrologerProfile(
          name: _name.text.trim(),
          firmName: _emptyToNull(_firm.text),
          phone: _emptyToNull(_phone.text),
          email: _emptyToNull(_email.text),
          address: _emptyToNull(_address.text),
        ),
      );
      if (!mounted) return;
      await Navigator.of(context).pushReplacementNamed('/home');
    } finally {
      if (mounted) setState(() => _saving = false);
    }
  }

  static String? _emptyToNull(String value) {
    final trimmed = value.trim();
    return trimmed.isEmpty ? null : trimmed;
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(title: const Text('आपका विवरण')),
      body: SafeArea(
        child: Form(
          key: _formKey,
          child: ListView(
            padding: const EdgeInsets.all(20),
            children: [
              const Center(child: SkyLineArt()),
              const SizedBox(height: 16),
              Text(
                'ये जानकारी हर रिपोर्ट के शीर्ष पर छपेगी।',
                style: AppType.text.bodyMedium?.copyWith(color: Theme.of(context).colorScheme.onSurfaceVariant),
                textAlign: TextAlign.center,
              ),
              const SizedBox(height: 20),
              _field(_name, 'आपका नाम', isRequired: true),
              _field(_firm, 'संस्थान का नाम'),
              _field(_phone, 'दूरभाष', keyboard: TextInputType.phone),
              _field(_email, 'ईमेल', keyboard: TextInputType.emailAddress),
              _field(_address, 'पता', maxLines: 3),
              const SizedBox(height: 28),
              const Center(child: OmDivider()),
              const SizedBox(height: 20),
              FilledButton(
                onPressed: _saving ? null : _save,
                child: Padding(
                  padding: const EdgeInsets.symmetric(vertical: 12),
                  child: _saving
                      ? const SizedBox(
                          height: 20,
                          width: 20,
                          child: CircularProgressIndicator(strokeWidth: 2),
                        )
                      : const Text('सुरक्षित करें'),
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }

  Widget _field(
    TextEditingController controller,
    String label, {
    bool isRequired = false,
    TextInputType? keyboard,
    int maxLines = 1,
  }) {
    return Padding(
      padding: const EdgeInsets.only(bottom: 16),
      child: TextFormField(
        controller: controller,
        keyboardType: keyboard,
        maxLines: maxLines,
        decoration: InputDecoration(
          labelText: label,
          border: const OutlineInputBorder(),
        ),
        validator: isRequired
            ? (value) => (value == null || value.trim().isEmpty)
                  ? 'यह जानकारी आवश्यक है'
                  : null
            : null,
      ),
    );
  }
}
