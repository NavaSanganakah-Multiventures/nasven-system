// Passphrase prompt for sealed backups.
//
// Extracted from the backup screen so that screen stays inside the Rule 12
// line budget, and so the "minimum length" rule lives in one place.

import 'package:flutter/material.dart';

import '../data/backup_crypto.dart';

Future<String?> askPassphrase(
  BuildContext context, {
  required String title,
  required String actionLabel,
  bool confirm = false,
}) {
  return showDialog<String>(
    context: context,
    builder: (ctx) => _PassphraseDialog(
      title: title,
      actionLabel: actionLabel,
      confirm: confirm,
    ),
  );
}

class _PassphraseDialog extends StatefulWidget {
  const _PassphraseDialog({
    required this.title,
    required this.actionLabel,
    required this.confirm,
  });

  final String title;
  final String actionLabel;
  final bool confirm;

  @override
  State<_PassphraseDialog> createState() => _PassphraseDialogState();
}

class _PassphraseDialogState extends State<_PassphraseDialog> {
  final _first = TextEditingController();
  final _second = TextEditingController();
  String? _error;

  @override
  void dispose() {
    _first.dispose();
    _second.dispose();
    super.dispose();
  }

  void _submit() {
    final value = _first.text;
    if (value.length < BackupCrypto.minPassphraseLength) {
      setState(() => _error = 'कम से कम ${BackupCrypto.minPassphraseLength} अक्षर चाहिए');
      return;
    }
    if (widget.confirm && value != _second.text) {
      setState(() => _error = 'दोनों पासफ़्रेज़ मेल नहीं खाते');
      return;
    }
    Navigator.pop(context, value);
  }

  @override
  Widget build(BuildContext context) {
    return AlertDialog(
      title: Text(widget.title),
      content: Column(
        mainAxisSize: MainAxisSize.min,
        children: [
          TextField(
            controller: _first,
            autofocus: true,
            obscureText: true,
            decoration: const InputDecoration(labelText: 'पासफ़्रेज़'),
          ),
          if (widget.confirm) ...[
            const SizedBox(height: 8),
            TextField(
              controller: _second,
              obscureText: true,
              decoration: const InputDecoration(labelText: 'पासफ़्रेज़ दोबारा'),
            ),
          ],
          if (_error != null) ...[
            const SizedBox(height: 8),
            Text(
              _error!,
              style: TextStyle(color: Theme.of(context).colorScheme.error, fontSize: 12),
            ),
          ],
          const SizedBox(height: 12),
          const Text(
            'यह पासफ़्रेज़ कहीं सुरक्षित रखें — इसके बिना बैकअप नहीं खुलेगा।',
            style: TextStyle(fontSize: 11),
          ),
        ],
      ),
      actions: [
        TextButton(onPressed: () => Navigator.pop(context), child: const Text('रद्द करें')),
        ElevatedButton(onPressed: _submit, child: Text(widget.actionLabel)),
      ],
    );
  }
}
