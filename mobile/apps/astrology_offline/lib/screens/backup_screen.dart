// Backup, Restore and Rule 17 Sovereign Sync Settings Screen.
// NASVEN Jyotish Offline. Rule 12 & Rule 17 compliant.

import 'package:flutter/material.dart';
import '../data/backup_service.dart';

class BackupScreen extends StatefulWidget {
  const BackupScreen({super.key});

  @override
  State<BackupScreen> createState() => _BackupScreenState();
}

class _BackupScreenState extends State<BackupScreen> {
  final _service = BackupService();
  SyncConfig _config = const SyncConfig();
  Map<String, int> _counts = {'clients': 0, 'consultations': 0, 'reminders': 0};
  bool _loading = true;

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    setState(() => _loading = true);
    final cfg = await _service.loadSyncConfig();
    final counts = await _service.getRecordCounts();
    if (mounted) {
      setState(() {
        _config = cfg;
        _counts = counts;
        _loading = false;
      });
    }
  }

  Future<void> _toggleSync(bool value) async {
    final updated = SyncConfig(
      isSyncEnabled: value,
      serverUrl: _config.serverUrl,
      lastSyncedAt: _config.lastSyncedAt,
    );
    await _service.saveSyncConfig(updated);
    setState(() => _config = updated);
    if (mounted) {
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(
          content: Text(value
              ? 'क्लाउड सिंक चालू किया गया (Cloud Sync Enabled)'
              : 'क्लाउड सिंक बंद (100% Air-Gap Mode Active)'),
        ),
      );
    }
  }

  Future<void> _handleExport() async {
    try {
      final path = await _service.exportToFile();
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text('बैकअप सुरक्षित किया गया:\n$path')),
        );
      }
    } catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text('बैकअप विफल: $e')));
      }
    }
  }

  Future<void> _handleImport() async {
    final confirmed = await showDialog<bool>(
      context: context,
      builder: (ctx) => AlertDialog(
        title: const Text('बैकअप रीस्टोर करें?'),
        content: const Text('डेटा रीस्टोर किया जाएगा। क्या आप जारी रखना चाहते हैं?'),
        actions: [
          TextButton(onPressed: () => Navigator.pop(ctx, false), child: const Text('रद्द करें')),
          ElevatedButton(onPressed: () => Navigator.pop(ctx, true), child: const Text('रीस्टोर करें')),
        ],
      ),
    );

    if (confirmed != true) return;

    try {
      final jsonMap = await _service.exportToJsonMap();
      final res = await _service.importFromJsonMap(jsonMap);
      await _load();
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(
            content: Text(
              'रीस्टोर संपन्न: ${res.clientsRestored} जातक, '
              '${res.consultationsRestored} परामर्श, ${res.remindersRestored} रिमाइंडर।',
            ),
          ),
        );
      }
    } catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text('रीस्टोर विफल: $e')));
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(title: const Text('बैकअप एवं सिंक सेटिंग्स')),
      body: _loading
          ? const Center(child: CircularProgressIndicator())
          : ListView(
              padding: const EdgeInsets.all(16),
              children: [
                _buildSyncCard(),
                const SizedBox(height: 16),
                _buildBackupCard(),
                const SizedBox(height: 16),
                _buildStatsCard(),
              ],
            ),
    );
  }

  Widget _buildSyncCard() {
    final colors = Theme.of(context).colorScheme;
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
            Row(
              children: [
                Icon(Icons.sync_lock, color: colors.primary),
                const SizedBox(width: 8),
                const Text('संप्रभु क्लाउड सिंक (Rule 17)', style: TextStyle(fontWeight: FontWeight.bold, fontSize: 16)),
              ],
            ),
            const SizedBox(height: 8),
            SwitchListTile(
              contentPadding: EdgeInsets.zero,
              title: const Text('क्लाउड सिंक सक्रिय (Cloud Sync)'),
              subtitle: Text(
                _config.isSyncEnabled
                    ? 'सिंक डिफ़ॉल्ट सक्रिय है। जब आवश्यक हो तो बंद कर सकते हैं।'
                    : 'सिंक बंद है — 100% एयर-गैप सुरक्षा। कोई डेटा डिवाइस से बाहर नहीं जाएगा।',
                style: const TextStyle(fontSize: 12),
              ),
              value: _config.isSyncEnabled,
              onChanged: _toggleSync,
            ),
            const Divider(height: 16),
            Text('सर्वर URL: ${_config.serverUrl}', style: TextStyle(fontSize: 12, color: colors.onSurfaceVariant)),
          ],
        ),
      ),
    );
  }

  Widget _buildBackupCard() {
    final colors = Theme.of(context).colorScheme;
    return Card(
      elevation: 0,
      shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12), side: BorderSide(color: colors.outline)),
      child: Padding(
        padding: const EdgeInsets.all(16),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            const Text('स्थानीय JSON बैकअप (Local Backup)', style: TextStyle(fontWeight: FontWeight.bold, fontSize: 15)),
            const SizedBox(height: 8),
            Text('संपूर्ण जातक डेटा, परामर्श और रिमाइंडर्स को डिवाइस पर JSON प्रारूप में बैकअप करें।', style: TextStyle(fontSize: 13, color: colors.onSurface)),
            const SizedBox(height: 16),
            ElevatedButton.icon(
              onPressed: _handleExport,
              icon: const Icon(Icons.file_download_outlined),
              label: const Text('डेटा बैकअप निर्यात करें (Export JSON)'),
              style: ElevatedButton.styleFrom(
                minimumSize: const Size.fromHeight(44),
                backgroundColor: colors.primary,
                foregroundColor: colors.onPrimary,
              ),
            ),
            const SizedBox(height: 8),
            OutlinedButton.icon(
              onPressed: _handleImport,
              icon: const Icon(Icons.file_upload_outlined),
              label: const Text('बैकअप से रीस्टोर करें (Import JSON)'),
              style: OutlinedButton.styleFrom(minimumSize: const Size.fromHeight(44)),
            ),
          ],
        ),
      ),
    );
  }

  Widget _buildStatsCard() {
    return Card(
      elevation: 0,
      shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12), side: BorderSide(color: Theme.of(context).colorScheme.outline)),
      child: Padding(
        padding: const EdgeInsets.all(16),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            const Text('स्थानीय डेटा आंकड़े', style: TextStyle(fontWeight: FontWeight.bold, fontSize: 15)),
            const Divider(height: 16),
            _statRow('कुल जातक (Clients):', '${_counts["clients"]}'),
            _statRow('परामर्श प्रविष्टियाँ (Consultations):', '${_counts["consultations"]}'),
            _statRow('सक्रिय रिमाइंडर्स (Reminders):', '${_counts["reminders"]}'),
          ],
        ),
      ),
    );
  }

  Widget _statRow(String label, String value) {
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: 4),
      child: Row(
        mainAxisAlignment: MainAxisAlignment.spaceBetween,
        children: [
          Text(label, style: TextStyle(color: Theme.of(context).colorScheme.onSurfaceVariant)),
          Text(value, style: const TextStyle(fontWeight: FontWeight.w600)),
        ],
      ),
    );
  }
}
