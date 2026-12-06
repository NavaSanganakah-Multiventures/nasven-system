// Reminders Hub for NASVEN Jyotish.

import 'dart:async';

import 'package:flutter/material.dart';
import '../data/consultation_client_repository.dart';
import '../data/reminder.dart';
import '../widgets/reminder_form_sheet.dart';
import '../notifications/reminder_sync.dart';

class RemindersScreen extends StatefulWidget {
  const RemindersScreen({super.key});

  @override
  State<RemindersScreen> createState() => _RemindersScreenState();
}

class _RemindersScreenState extends State<RemindersScreen> {
  final _repository = ConsultationClientRepository();
  List<Reminder> _reminders = [];
  bool _loading = true;
  bool _showDone = false;

  @override
  void initState() {
    super.initState();
    _loadReminders();
  }

  Future<void> _loadReminders() async {
    setState(() => _loading = true);
    try {
      final list = await _repository.getReminders(showDone: _showDone);
      if (mounted) setState(() => _reminders = list);
      // Anything added, completed or deleted here changes the alarm queue.
      unawaited(ReminderSync().run());
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  Future<void> _toggleDone(Reminder r) async {
    await _repository.setReminderDone(r.id!, !r.isDone);
    await _loadReminders();
  }

  Future<void> _delete(Reminder r) async {
    await _repository.deleteReminder(r.id!);
    await _loadReminders();
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      floatingActionButton: FloatingActionButton.extended(
        onPressed: () async {
          final bool saved = await showReminderFormSheet(context);
          if (saved) await _loadReminders();
        },
        icon: const Icon(Icons.add_alert_outlined),
        label: const Text('नया स्मरण'),
      ),
      appBar: AppBar(
        title: Text(_showDone ? 'पूर्ण स्मरण (Done)' : 'आगामी स्मरण व फ़ॉलो-अप'),
        actions: [
          IconButton(
            icon: Icon(_showDone ? Icons.pending_actions : Icons.task_alt),
            tooltip: _showDone ? 'लंबित देखें' : 'पूर्ण देखें',
            onPressed: () {
              setState(() => _showDone = !_showDone);
              _loadReminders();
            },
          ),
        ],
      ),
      body: _loading
          ? const Center(child: CircularProgressIndicator())
          : _reminders.isEmpty
              ? _buildEmptyState()
              : ListView.separated(
                  padding: const EdgeInsets.fromLTRB(12, 12, 12, 96),
                  itemCount: _reminders.length,
                  separatorBuilder: (_, __) => const SizedBox(height: 8),
                  itemBuilder: (context, index) {
                    final r = _reminders[index];
                    return _buildReminderTile(r);
                  },
                ),
    );
  }

  Widget _buildEmptyState() {
    return Center(
      child: Padding(
        padding: const EdgeInsets.all(32),
        child: Column(
          mainAxisAlignment: MainAxisAlignment.center,
          children: [
            Icon(Icons.event_available, size: 64, color: Colors.grey.shade400),
            const SizedBox(height: 16),
            Text(
              _showDone ? 'कोई पूर्ण स्मरण नहीं है' : 'कोई लंबित स्मरण या फ़ॉलो-अप नहीं है',
              style: const TextStyle(fontSize: 16, fontWeight: FontWeight.bold),
            ),
          ],
        ),
      ),
    );
  }

  Widget _buildReminderTile(Reminder r) {
    final colors = Theme.of(context).colorScheme;
    return Card(
      elevation: 0,
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.circular(12),
        side: BorderSide(color: colors.outline),
      ),
      child: ListTile(
        leading: Checkbox(
          value: r.isDone,
          activeColor: colors.primary,
          onChanged: (_) async => await _toggleDone(r),
        ),
        title: Text(
          r.note ?? r.kindHindi,
          style: TextStyle(
            fontWeight: FontWeight.w600,
            decoration: r.isDone ? TextDecoration.lineThrough : null,
          ),
        ),
        subtitle: Text(
          '${r.kindHindi} · नियत तिथि: ${r.dueOn}',
          style: TextStyle(fontSize: 12, color: colors.onSurfaceVariant),
        ),
        trailing: IconButton(
          icon: const Icon(Icons.delete_outline, size: 20, color: Colors.redAccent),
          onPressed: () async => await _delete(r),
        ),
      ),
    );
  }
}
