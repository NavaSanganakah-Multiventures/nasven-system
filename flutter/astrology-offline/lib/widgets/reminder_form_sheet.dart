// Sheet to create a reminder — the reminders tab could only list and tick them.
//
// Writes through ConsultationClientRepository, then asks ReminderSync to schedule the local
// notification, so a reminder created here behaves exactly like one created from
// a client's page.

import 'package:flutter/material.dart';

import '../data/client.dart';
import '../data/client_repository.dart';
import '../data/consultation_client_repository.dart';
import '../data/reminder.dart';
import '../notifications/reminder_sync.dart';
import '../theme/design_tokens.dart';

Future<bool> showReminderFormSheet(
  BuildContext context, {
  Client? presetClient,
}) async {
  final bool? saved = await showModalBottomSheet<bool>(
    context: context,
    isScrollControlled: true,
    useSafeArea: true,
    builder: (_) => _ReminderFormSheet(presetClient: presetClient),
  );
  return saved ?? false;
}

class _ReminderFormSheet extends StatefulWidget {
  const _ReminderFormSheet({this.presetClient});

  final Client? presetClient;

  @override
  State<_ReminderFormSheet> createState() => _ReminderFormSheetState();
}

class _ReminderFormSheetState extends State<_ReminderFormSheet> {
  static const List<({String id, String label})> _kinds = <({String id, String label})>[
    (id: 'birthday', label: 'जन्मदिन'),
    (id: 'anniversary', label: 'वर्षगाँठ'),
    (id: 'followup', label: 'परामर्श फ़ॉलो-अप'),
    (id: 'muhurat', label: 'शुभ मुहूर्त'),
    (id: 'custom', label: 'अन्य'),
  ];

  final ConsultationClientRepository _repository = ConsultationClientRepository();
  final TextEditingController _note = TextEditingController();

  String _kind = 'followup';
  DateTime _due = DateTime.now().add(const Duration(days: 7));
  List<Client> _clients = <Client>[];
  int? _clientId;
  bool _saving = false;
  bool _loadingClients = true;

  @override
  void initState() {
    super.initState();
    _clientId = widget.presetClient?.id;
    _loadClients();
  }

  @override
  void dispose() {
    _note.dispose();
    super.dispose();
  }

  Future<void> _loadClients() async {
    try {
      final List<Client> list =
          await ClientRepository().getClients(search: '', showArchived: false);
      if (!mounted) return;
      setState(() {
        _clients = list;
        _loadingClients = false;
      });
    } catch (_) {
      if (mounted) setState(() => _loadingClients = false);
    }
  }

  String get _dueOn =>
      '${_due.year.toString().padLeft(4, '0')}-${_due.month.toString().padLeft(2, '0')}-'
      '${_due.day.toString().padLeft(2, '0')}';

  Future<void> _pickDate() async {
    final DateTime? picked = await showDatePicker(
      context: context,
      initialDate: _due,
      firstDate: DateTime.now().subtract(const Duration(days: 365)),
      lastDate: DateTime.now().add(const Duration(days: 365 * 5)),
    );
    if (picked != null) setState(() => _due = picked);
  }

  Future<void> _save() async {
    setState(() => _saving = true);
    try {
      await _repository.insertReminder(Reminder(
        clientId: _clientId,
        dueOn: _dueOn,
        kind: _kind,
        note: _note.text.trim().isEmpty ? null : _note.text.trim(),
        createdAt: DateTime.now().toIso8601String(),
      ));
      await ReminderSync().run();
      if (!mounted) return;
      Navigator.of(context).pop(true);
    } catch (e) {
      if (!mounted) return;
      setState(() => _saving = false);
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text('स्मरण सहेजा नहीं गया: $e')),
      );
    }
  }

  @override
  Widget build(BuildContext context) {
    final ColorScheme colors = Theme.of(context).colorScheme;

    return Padding(
      padding: EdgeInsets.only(bottom: MediaQuery.of(context).viewInsets.bottom),
      child: SingleChildScrollView(
        padding: const EdgeInsets.fromLTRB(AppSpace.md, 0, AppSpace.md, AppSpace.md),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.start,
          children: <Widget>[
            Row(
              children: <Widget>[
                Expanded(child: Text('नया स्मरण', style: AppType.text.titleLarge)),
                IconButton(
                  tooltip: 'बंद करें',
                  icon: const Icon(Icons.close),
                  onPressed: () => Navigator.of(context).pop(false),
                ),
              ],
            ),
            const SizedBox(height: AppSpace.xs),
            Text('किस बात का स्मरण?',
                style: AppType.text.labelSmall?.copyWith(color: colors.onSurfaceVariant)),
            const SizedBox(height: AppSpace.xs),
            Wrap(
              spacing: AppSpace.xs,
              runSpacing: AppSpace.xs,
              children: <Widget>[
                for (final ({String id, String label}) k in _kinds)
                  ChoiceChip(
                    label: Text(k.label),
                    selected: _kind == k.id,
                    onSelected: (_) => setState(() => _kind = k.id),
                  ),
              ],
            ),
            const SizedBox(height: AppSpace.md),
            Text('तारीख़',
                style: AppType.text.labelSmall?.copyWith(color: colors.onSurfaceVariant)),
            const SizedBox(height: AppSpace.xs),
            OutlinedButton.icon(
              onPressed: _pickDate,
              icon: const Icon(Icons.event_outlined),
              label: Text('${_due.day}/${_due.month}/${_due.year}'),
            ),
            const SizedBox(height: AppSpace.md),
            Text('जातक (वैकल्पिक)',
                style: AppType.text.labelSmall?.copyWith(color: colors.onSurfaceVariant)),
            const SizedBox(height: AppSpace.xs),
            if (_loadingClients)
              const LinearProgressIndicator()
            else
              DropdownButtonFormField<int?>(
                initialValue: _clientId,
                isExpanded: true,
                decoration: const InputDecoration(labelText: 'जातक चुनें'),
                items: <DropdownMenuItem<int?>>[
                  const DropdownMenuItem<int?>(value: null, child: Text('किसी जातक से जोड़े बिना')),
                  for (final Client c in _clients)
                    DropdownMenuItem<int?>(
                      value: c.id,
                      child: Text('${c.name} · ${c.dob}', overflow: TextOverflow.ellipsis),
                    ),
                ],
                onChanged: (int? id) => setState(() => _clientId = id),
              ),
            const SizedBox(height: AppSpace.md),
            TextField(
              controller: _note,
              maxLines: 2,
              decoration: const InputDecoration(labelText: 'टिप्पणी (वैकल्पिक)'),
            ),
            const SizedBox(height: AppSpace.md),
            FilledButton(
              onPressed: _saving ? null : _save,
              child: _saving
                  ? const SizedBox(
                      height: 20, width: 20, child: CircularProgressIndicator(strokeWidth: 2))
                  : const Text('स्मरण जोड़ें'),
            ),
          ],
        ),
      ),
    );
  }
}
