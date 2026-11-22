// The report action buttons, split out of the preview screen so that screen
// stays inside the Rule 12 line budget.

import 'package:flutter/material.dart';

class ReportActions extends StatelessWidget {
  const ReportActions({
    super.key,
    required this.onPrint,
    required this.onSharePdf,
    required this.onSaveHtml,
  });

  final VoidCallback onPrint;
  final VoidCallback onSharePdf;
  final VoidCallback onSaveHtml;

  @override
  Widget build(BuildContext context) {
    final colors = Theme.of(context).colorScheme;
    return Column(
      children: [
        ElevatedButton.icon(
          onPressed: onPrint,
          icon: const Icon(Icons.print),
          label: const Text('प्रिंट करें / PDF सहेजें (Print / Save PDF)'),
          style: ElevatedButton.styleFrom(
            minimumSize: const Size.fromHeight(48),
            backgroundColor: colors.primary,
            foregroundColor: colors.onPrimary,
            shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
          ),
        ),
        const SizedBox(height: 8),
        OutlinedButton.icon(
          onPressed: onSharePdf,
          icon: const Icon(Icons.share),
          label: const Text('PDF शेयर करें (WhatsApp)'),
          style: OutlinedButton.styleFrom(
            minimumSize: const Size.fromHeight(48),
            shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
          ),
        ),
        const SizedBox(height: 8),
        OutlinedButton.icon(
          onPressed: onSaveHtml,
          icon: const Icon(Icons.save_alt),
          label: const Text('HTML फ़ाइल सहेजें (Save HTML)'),
          style: OutlinedButton.styleFrom(
            minimumSize: const Size.fromHeight(48),
            shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
          ),
        ),
      ],
    );
  }
}
