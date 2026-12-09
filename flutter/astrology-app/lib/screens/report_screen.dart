import 'dart:async';

import 'package:flutter/material.dart';
import 'package:url_launcher/url_launcher.dart';

import '../api/astrology_api.dart';
import '../models/birth_details.dart';
import '../theme/app_theme.dart';
import '../widgets/birth_details_form.dart';

/// गहरी रिपोर्ट: birth form -> PDF job -> live progress -> download.
/// The heavy-worker renders the PDF; this screen polls the job endpoint.
class ReportScreen extends StatefulWidget {
  const ReportScreen({super.key});

  @override
  State<ReportScreen> createState() => _ReportScreenState();
}

class _ReportScreenState extends State<ReportScreen> {
  final _name = TextEditingController();
  bool _busy = false;
  String? _error;
  String? _jobId;
  String _status = '';
  String? _downloadUrl;
  Timer? _poller;

  static const _statusLabels = {
    'PENDING': 'रिपोर्ट कतार में है…',
    'PROCESSING': 'PDF बन रहा है…',
    'COMPLETED': 'रिपोर्ट तैयार! 🎉',
    'FAILED': 'रिपोर्ट बन नहीं सकी।',
  };

  Future<void> _start(BirthDetails birth) async {
    if (_name.text.trim().isEmpty) {
      setState(() => _error = 'अपना नाम दर्ज करें');
      return;
    }
    setState(() {
      _busy = true;
      _error = null;
      _jobId = null;
      _downloadUrl = null;
      _status = 'PENDING';
    });
    try {
      final res = await AstrologyApi.generateDeepReport(birth, _name.text.trim());
      setState(() => _jobId = res['jobId'] as String?);
      _startPolling();
    } catch (e) {
      setState(() => _error = e.toString());
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  void _startPolling() {
    _poller?.cancel();
    var attempts = 0;
    _poller = Timer.periodic(const Duration(seconds: 3), (timer) async {
      attempts++;
      if (attempts > 60) {
        timer.cancel();
        return;
      }
      try {
        final res = await AstrologyApi.fetchReportStatus(_jobId!);
        final status = res['status'] as String? ?? 'PENDING';
        setState(() => _status = status);
        if (status == 'COMPLETED') {
          setState(() => _downloadUrl = res['downloadUrl'] as String?);
          timer.cancel();
        } else if (status == 'FAILED') {
          setState(() => _error = res['error'] as String? ?? 'जॉब विफल');
          timer.cancel();
        }
      } catch (_) {
        // transient network blip - keep polling
      }
    });
  }

  Future<void> _open() async {
    final url = _downloadUrl;
    if (url == null) return;
    var uri = Uri.tryParse(url);
    if (uri != null && uri.hasScheme == false) {
      uri = Uri.parse('https://api.nasven.com$url');
    }
    if (uri != null && await canLaunchUrl(uri)) {
      await launchUrl(uri, mode: LaunchMode.externalApplication);
    }
  }

  @override
  void dispose() {
    _poller?.cancel();
    _name.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final waiting = _jobId != null && _downloadUrl == null && _status != 'FAILED';
    return Scaffold(
      appBar: AppBar(title: const Text('गहरी रिपोर्ट (PDF)')),
      body: SafeArea(
        child: ListView(
          padding: const EdgeInsets.all(16),
          children: [
            Card(
              child: Padding(
                padding: const EdgeInsets.all(16),
                child: Column(
                  children: [
                    TextFormField(
                      controller: _name,
                      decoration: const InputDecoration(labelText: 'आपका नाम'),
                    ),
                    const SizedBox(height: 14),
                    BirthDetailsForm(onSubmitted: _start),
                  ],
                ),
              ),
            ),
            if (_busy)
              const Padding(
                padding: EdgeInsets.all(24),
                child: Center(child: CircularProgressIndicator(strokeWidth: 2)),
              ),
            if (_error != null)
              Padding(
                padding: const EdgeInsets.all(12),
                child: Text(_error!, style: const TextStyle(color: AppColors.danger)),
              ),
            if (waiting)
              Padding(
                padding: const EdgeInsets.all(18),
                child: Column(
                  children: [
                    const CircularProgressIndicator(strokeWidth: 2),
                    const SizedBox(height: 14),
                    Text(
                      _statusLabels[_status] ?? 'प्रक्रिया जारी…',
                      style: const TextStyle(
                          fontSize: 14, color: AppColors.textSecondary),
                    ),
                    const SizedBox(height: 4),
                    Text('जॉब: $_jobId',
                        style: const TextStyle(
                            fontSize: 11, color: AppColors.textSecondary)),
                  ],
                ),
              ),
            if (_downloadUrl != null)
              Padding(
                padding: const EdgeInsets.all(8),
                child: Card(
                  color: AppColors.success,
                  child: Padding(
                    padding: const EdgeInsets.all(16),
                    child: Column(
                      children: [
                        const Text('आपकी गहरी वैदिक रिपोर्ट तैयार है',
                            style: TextStyle(
                                fontWeight: FontWeight.w800, color: Colors.black)),
                        const SizedBox(height: 10),
                        OutlinedButton.icon(
                          icon: const Icon(Icons.picture_as_pdf, size: 18),
                          label: const Text('PDF खोलें / डाउनलोड करें'),
                          style: OutlinedButton.styleFrom(
                            foregroundColor: Colors.black,
                            side: const BorderSide(color: Colors.black),
                          ),
                          onPressed: _open,
                        ),
                      ],
                    ),
                  ),
                ),
              ),
          ],
        ),
      ),
    );
  }
}
