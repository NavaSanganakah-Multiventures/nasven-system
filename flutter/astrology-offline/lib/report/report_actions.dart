// The report action buttons, split out of the preview screen so that screen
// stays inside the Rule 12 line budget.

import 'package:flutter/material.dart';

class ReportActions extends StatelessWidget {
  const ReportActions({
    super.key,
    required this.onPrint,
    required this.onSharePdf,
    required this.onSaveHtml,
    this.enabled = true,
  });

  final VoidCallback onPrint;
  final VoidCallback onSharePdf;
  final VoidCallback onSaveHtml;

  /// False while a print/PDF job is running, so a double tap cannot start two
  /// renders (the native bridge now rejects them, but disabled UI is clearer).
  final bool enabled;

  @override
  Widget build(BuildContext context) {
    final colors = Theme.of(context).colorScheme;
    return Column(
      children: [
        ElevatedButton.icon(
          onPressed: enabled ? onPrint : null,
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
          onPressed: enabled ? onSharePdf : null,
          icon: const Icon(Icons.share),
          label: const Text('PDF शेयर करें (WhatsApp)'),
          style: OutlinedButton.styleFrom(
            minimumSize: const Size.fromHeight(48),
            shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
          ),
        ),
        const SizedBox(height: 8),
        OutlinedButton.icon(
          onPressed: enabled ? onSaveHtml : null,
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
