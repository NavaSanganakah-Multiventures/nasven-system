// Rule 17 Cloud Sync status & manual Sync Now card for BackupScreen.
// Enforces zero network activity whenever `config.isSyncEnabled` is false.

import 'package:flutter/material.dart';
import '../data/backup_service.dart';
import '../sync/http_sync_transport.dart';
import '../sync/sqlite_sync_queue.dart';
import '../sync/sync_engine.dart';

class CloudSyncCard extends StatefulWidget {
  const CloudSyncCard({
    super.key,
    required this.config,
    required this.onToggleSync,
    required this.onDataSynced,
  });

  final SyncConfig config;
  final ValueChanged<bool> onToggleSync;
  final Future<void> Function() onDataSynced;

  @override
  State<CloudSyncCard> createState() => _CloudSyncCardState();
}

class _CloudSyncCardState extends State<CloudSyncCard> {
  final _queue = SqliteSyncQueue();
  final _emailCtrl = TextEditingController();
  final _passCtrl = TextEditingController();
  SyncQueueSummary _summary = const SyncQueueSummary();
  bool _busy = false;
  bool _showLogin = false;
  String? _statusMsg;

  @override
  void initState() {
    super.initState();
    _refreshSummary();
  }

  @override
  void dispose() {
    _emailCtrl.dispose();
    _passCtrl.dispose();
    super.dispose();
  }

  Future<void> _refreshSummary() async {
    final s = await _queue.summary();
    if (mounted) setState(() => _summary = s);
  }

  Future<void> _connectAndSync() async {
    if (!widget.config.isSyncEnabled) return;
    setState(() { _busy = true; _statusMsg = null; });
    try {
      final creds = await HttpSyncTransport.loginWithPassword(
        baseUrl: widget.config.serverUrl,
        email: _emailCtrl.text,
        password: _passCtrl.text,
      );
      await _queue.bindSession(orgId: creds.orgId, accessToken: creds.accessToken);
      _passCtrl.clear();
      setState(() => _showLogin = false);
      await _runSync();
    } catch (e) {
      if (mounted) setState(() { _busy = false; _statusMsg = '$e'; });
    }
  }

  Future<void> _runSync() async {
    if (!widget.config.isSyncEnabled) {
      setState(() => _statusMsg = 'एयर-गैप मोड सक्रिय है — कोई नेटवर्क कॉल नहीं होगा।');
      return;
    }
    setState(() { _busy = true; _statusMsg = null; });
    try {
      final token = await _queue.getAccessToken();
      if (token == null || token.isEmpty) {
        setState(() { _showLogin = true; _busy = false; _statusMsg = 'सिंक हेतु NASVEN खाता जोड़ें।'; });
        return;
      }
      final deviceId = await _queue.ensureDeviceId();
      final engine = SyncEngine(
        transport: HttpSyncTransport(
          baseUrl: widget.config.serverUrl,
          accessToken: token,
          deviceId: deviceId,
        ),
        queue: _queue,
        config: widget.config,
      );
      final res = await engine.run();
      await widget.onDataSynced();
      await _refreshSummary();
      if (mounted) {
        setState(() {
          _statusMsg = res.error != null
              ? 'सिंक त्रुटि: ${res.error}'
              : 'सिंक पूर्ण: ${res.pushed} भेजे, ${res.pulled} प्राप्त, ${res.conflicts} टकराव।';
        });
      }
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  Future<void> _disconnect() async {
    await _queue.clearSession();
    await _refreshSummary();
    if (mounted) setState(() => _statusMsg = 'क्लाउड सत्र हटाया गया (स्थानीय डेटा सुरक्षित है)।');
  }

  @override
  Widget build(BuildContext context) {
    final colors = Theme.of(context).colorScheme;
    final linked = (_summary.orgId ?? '').isNotEmpty && _summary.hasToken;
    return Card(
      elevation: 0,
      color: colors.primaryContainer.withAlpha(80),
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.circular(16),
        side: BorderSide(color: colors.primary.withAlpha(50)),
      ),
      child: Padding(
        padding: const EdgeInsets.all(16),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Row(children: [
              Icon(Icons.sync_lock, color: colors.primary),
              const SizedBox(width: 8),
              const Text('संप्रभु क्लाउड सिंक (Rule 17)', style: TextStyle(fontWeight: FontWeight.bold, fontSize: 16)),
            ]),
            const SizedBox(height: 8),
            SwitchListTile(
              contentPadding: EdgeInsets.zero,
              title: const Text('क्लाउड सिंक सक्रिय (Cloud Sync)'),
              subtitle: Text(
                widget.config.isSyncEnabled
                    ? 'सिंक डिफ़ॉल्ट सक्रिय है। जब आवश्यक हो तो बंद कर सकते हैं।'
                    : 'सिंक बंद है — 100% एयर-गैप सुरक्षा। कोई डेटा डिवाइस से बाहर नहीं जाएगा।',
                style: const TextStyle(fontSize: 12),
              ),
              value: widget.config.isSyncEnabled,
              onChanged: widget.onToggleSync,
            ),
            const Divider(height: 16),
            Text('सर्वर URL: ${widget.config.serverUrl}', style: TextStyle(fontSize: 12, color: colors.onSurfaceVariant)),
            const SizedBox(height: 4),
            Text(
              'लंबित (Pending): ${_summary.pendingCount} · टकराव: ${_summary.conflictCount}',
              style: TextStyle(fontSize: 12, color: colors.onSurfaceVariant),
            ),
            if (_summary.lastSyncedAt != null)
              Text('अंतिम सिंक: ${_summary.lastSyncedAt}', style: TextStyle(fontSize: 11, color: colors.onSurfaceVariant)),
            if (widget.config.isSyncEnabled) ...[
              const SizedBox(height: 12),
              Row(children: [
                Expanded(
                  child: FilledButton.icon(
                    onPressed: _busy ? null : _runSync,
                    icon: const Icon(Icons.cloud_sync_outlined, size: 18),
                    label: Text(_busy ? 'सिंक जारी…' : 'अभी सिंक करें'),
                  ),
                ),
                if (linked) ...[
                  const SizedBox(width: 8),
                  IconButton(
                    tooltip: 'खाता हटाएँ',
                    onPressed: _busy ? null : _disconnect,
                    icon: const Icon(Icons.link_off),
                  ),
                ],
              ]),
              if (_showLogin) ...[
                const SizedBox(height: 12),
                TextField(controller: _emailCtrl, decoration: const InputDecoration(labelText: 'NASVEN ईमेल', isDense: true)),
                const SizedBox(height: 8),
                TextField(controller: _passCtrl, obscureText: true, decoration: const InputDecoration(labelText: 'पासवर्ड', isDense: true)),
                const SizedBox(height: 8),
                FilledButton(onPressed: _busy ? null : _connectAndSync, child: const Text('लॉगिन व सिंक जोड़ें')),
              ],
            ],
            if (_statusMsg != null) ...[
              const SizedBox(height: 8),
              Text(_statusMsg!, style: TextStyle(fontSize: 12, color: colors.primary)),
            ],
          ],
        ),
      ),
    );
  }
}
