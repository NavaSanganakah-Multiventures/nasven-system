import 'package:flutter/material.dart';
import 'package:url_launcher/url_launcher.dart';

import '../theme/app_theme.dart';

/// Placeholder that opens consult.astro.nasven.com for the full
/// astrologer-consultation experience (separate platform).
class ConsultRedirectScreen extends StatelessWidget {
  const ConsultRedirectScreen({super.key});

  static const _consultUrl = 'https://consult.astro.nasven.com';

  Future<void> _open() async {
    final uri = Uri.parse(_consultUrl);
    if (await canLaunchUrl(uri)) {
      await launchUrl(uri, mode: LaunchMode.externalApplication);
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(title: const Text('ज्योतिषी परामर्श')),
      body: Center(
        child: Padding(
          padding: const EdgeInsets.all(24),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              const Text('🧑‍🧓', style: TextStyle(fontSize: 64)),
              const SizedBox(height: 12),
              const Text(
                'सत्यापित ज्योतिषी से परामर्श',
                style: TextStyle(fontSize: 22, fontWeight: FontWeight.w800),
              ),
              const SizedBox(height: 8),
              const Text(
                'NASVEN Consult पर ज्योतिषी खोजें, समय-स्लॉट चुनें और बुक करें।',
                textAlign: TextAlign.center,
                style: TextStyle(fontSize: 13, color: AppColors.textSecondary),
              ),
              const SizedBox(height: 24),
              FilledButton.icon(
                icon: const Icon(Icons.open_in_new, size: 16),
                label: const Text('NASVEN Consult खोलें'),
                onPressed: _open,
              ),
            ],
          ),
        ),
      ),
    );
  }
}
