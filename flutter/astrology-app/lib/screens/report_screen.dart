import 'dart:async';

import 'package:flutter/material.dart';
import 'package:url_launcher/url_launcher.dart';

import '../api/astrology_api.dart';
import '../models/birth_details.dart';
import '../theme/app_theme.dart';
import '../widgets/birth_details_form.dart';

/// गहरी रिपोर्ट: single birth form -> PDF job -> live 3-step progress -> download.
/// The heavy-worker renders the PDF; this screen polls the job endpoint.
class ReportScreen extends StatefulWidget {
  const ReportScreen({super.key});

  @override
  State<ReportScreen> createState() => _ReportScreenState();
}

class _ReportScreenState extends State<ReportScreen> {
  bool _busy = false;
  String? _error;
  String? _jobId;
  String _status = '';
  String? _downloadUrl;
  Timer? _poller;

  static const _statusLabels = {
    'PENDING': 'रिपोर्ट कतार में है…',
    'PROCESSING': 'आपका PDF तैयार हो रहा है…',
    'COMPLETED': 'रिपोर्ट तैयार है!',
    'FAILED': 'रिपोर्ट तैयार नहीं हो सकी।',
    'TIMEOUT': 'प्रतीक्षा समय समाप्त हो गया।',
  };

  static const _includedItems = [
    (Icons.grid_view_rounded, 'लग्न व नवांश कुंडली', 'सटीक ग्रह स्थिति व भाव विश्लेषण'),
    (Icons.analytics_rounded, 'षड्बल व अष्टकवर्ग', 'ग्रहों की शक्ति और शुभ-अशुभ बल'),
    (Icons.timeline_rounded, 'विंशोत्तरी महादशा', 'प्रमुख कालखंड और आगामी प्रभाव'),
    (Icons.auto_awesome_rounded, 'योग, दोष व उपाय', 'सरल व प्रामाणिक वैदिक मार्गदर्शन'),
  ];

  Future<void> _start(BirthDetails birth) async {
    if (_busy) return;
    _poller?.cancel();
    _poller = null;
    setState(() {
      _busy = true;
      _error = null;
      _jobId = null;
      _downloadUrl = null;
      _status = 'PENDING';
    });
    try {
      final res = await AstrologyApi.generateDeepReport(birth, birth.name);
      final jobId = res['jobId'] as String?;
      if (!mounted) return;
      if (jobId == null || jobId.isEmpty) {
        setState(() {
          _status = 'FAILED';
          _error = 'रिपोर्ट अनुरोध प्रारंभ नहीं हो सका। कृपया पुनः प्रयास करें।';
        });
        return;
      }
      setState(() => _jobId = jobId);
      _startPolling(jobId);
    } catch (_) {
      if (!mounted) return;
      setState(() {
        _status = 'FAILED';
        _error = 'रिपोर्ट अनुरोध अभी पूरा नहीं हो सका। कृपया कुछ देर बाद प्रयास करें।';
      });
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  void _startPolling(String activeJobId) {
    _poller?.cancel();
    var attempts = 0;
    _poller = Timer.periodic(const Duration(seconds: 3), (timer) async {
      if (!mounted || _jobId != activeJobId) {
        timer.cancel();
        return;
      }
      attempts++;
      if (attempts > 60) {
        timer.cancel();
        if (!mounted || _jobId != activeJobId) return;
        setState(() {
          _status = 'TIMEOUT';
          _error =
              'रिपोर्ट बनने में अपेक्षित समय से अधिक लग रहा है। कृपया कुछ देर बाद पुनः प्रयास करें।';
        });
        return;
      }
      try {
        final res = await AstrologyApi.fetchReportStatus(activeJobId);
        if (!mounted || _jobId != activeJobId) {
          timer.cancel();
          return;
        }
        final status = res['status'] as String? ?? 'PENDING';
        if (status == 'COMPLETED') {
          final rawUrl = (res['downloadUrl'] as String?)?.trim() ?? '';
          timer.cancel();
          if (rawUrl.isEmpty) {
            setState(() {
              _status = 'FAILED';
              _error =
                  'रिपोर्ट तैयार हुई, लेकिन डाउनलोड लिंक उपलब्ध नहीं हुआ। कृपया पुनः प्रयास करें।';
            });
          } else {
            setState(() {
              _status = status;
              _downloadUrl = rawUrl;
            });
          }
        } else if (status == 'FAILED') {
          timer.cancel();
          setState(() {
            _status = status;
            _error = (res['error'] as String?) ?? 'रिपोर्ट तैयार करते समय त्रुटि हुई।';
          });
        } else {
          setState(() => _status = status);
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
    if (uri != null && !uri.hasScheme) {
      uri = Uri.parse('https://api.nasven.com$url');
    }
    final launched = uri != null &&
        await canLaunchUrl(uri) &&
        await launchUrl(uri, mode: LaunchMode.externalApplication);
    if (!launched && mounted) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('PDF लिंक नहीं खुल सका। कृपया पुनः प्रयास करें।')),
      );
    }
  }

  @override
  void dispose() {
    _poller?.cancel();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final waiting = _jobId != null &&
        _downloadUrl == null &&
        _status != 'FAILED' &&
        _status != 'TIMEOUT';

    return Scaffold(
      appBar: AppBar(title: const Text('गहरी रिपोर्ट (PDF)')),
      body: SafeArea(
        child: ListView(
          padding: const EdgeInsets.all(16),
          children: [
            _heroCard(),
            const SizedBox(height: 14),
            Card(
              child: Padding(
                padding: const EdgeInsets.fromLTRB(16, 14, 16, 16),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    const Text(
                      'जन्म विवरण दर्ज करें',
                      style: TextStyle(fontSize: 15, fontWeight: FontWeight.w800),
                    ),
                    const SizedBox(height: 4),
                    const Text(
                      'रिपोर्ट में यही नाम और जन्म जानकारी उपयोग होगी।',
                      style: TextStyle(fontSize: 12, color: AppColors.textSecondary),
                    ),
                    const SizedBox(height: 12),
                    BirthDetailsForm(
                      onSubmitted: _start,
                      nameLabel: 'आपका पूरा नाम',
                      submitLabel: 'PDF रिपोर्ट तैयार करें',
                      buttonIcon: Icons.picture_as_pdf_rounded,
                    ),
                  ],
                ),
              ),
            ),
            if (_busy)
              const Padding(
                padding: EdgeInsets.all(24),
                child: Center(child: CircularProgressIndicator(strokeWidth: 2)),
              ),
            if (_error != null) ...[
              const SizedBox(height: 12),
              Container(
                padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 12),
                decoration: BoxDecoration(
                  color: AppColors.dangerTint,
                  borderRadius: BorderRadius.circular(14),
                  border: Border.all(color: AppColors.danger.withValues(alpha: 0.45)),
                ),
                child: Row(
                  children: [
                    const Icon(Icons.error_outline_rounded,
                        color: AppColors.danger, size: 18),
                    const SizedBox(width: 10),
                    Expanded(
                      child: Text(
                        _error!,
                        style: const TextStyle(fontSize: 12.5, color: AppColors.danger),
                      ),
                    ),
                  ],
                ),
              ),
            ],
            if (waiting) ...[
              const SizedBox(height: 14),
              _progressCard(),
            ],
            if (_downloadUrl != null) ...[
              const SizedBox(height: 14),
              _readyCard(),
            ],
            const SizedBox(height: 16),
            _includedCard(),
          ],
        ),
      ),
    );
  }

  Widget _heroCard() {
    return Container(
      padding: const EdgeInsets.all(18),
      decoration: BoxDecoration(
        borderRadius: BorderRadius.circular(20),
        border: Border.all(color: AppColors.amber.withValues(alpha: 0.35)),
        gradient: const LinearGradient(
          colors: [Color(0xFF191528), AppColors.surface],
          begin: Alignment.topLeft,
          end: Alignment.bottomRight,
        ),
      ),
      child: const Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              Icon(Icons.description_rounded, color: AppColors.amber, size: 22),
              SizedBox(width: 8),
              Expanded(
                child: Text(
                  'संपूर्ण वैदिक जन्मपत्रिका PDF',
                  style: TextStyle(fontSize: 16, fontWeight: FontWeight.w800),
                ),
              ),
            ],
          ),
          SizedBox(height: 6),
          Text(
            'डाउनलोड करने योग्य, स्पष्ट हिंदी रिपोर्ट — सामान्यतः 30 से 60 सेकंड में तैयार हो जाती है।',
            style: TextStyle(fontSize: 12.5, height: 1.45, color: AppColors.textSecondary),
          ),
        ],
      ),
    );
  }

  Widget _progressCard() {
    final step = _status == 'PROCESSING' ? 1 : 0;
    return Card(
      child: Padding(
        padding: const EdgeInsets.all(18),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Row(
              children: [
                const SizedBox(
                  width: 18,
                  height: 18,
                  child: CircularProgressIndicator(strokeWidth: 2),
                ),
                const SizedBox(width: 12),
                Expanded(
                  child: Text(
                    _statusLabels[_status] ?? 'प्रक्रिया जारी…',
                    style: const TextStyle(fontSize: 14, fontWeight: FontWeight.w700),
                  ),
                ),
              ],
            ),
            const SizedBox(height: 14),
            Row(
              children: [
                _stepDot('कतार में', step >= 0),
                Expanded(child: Divider(color: step >= 1 ? AppColors.amber : AppColors.border)),
                _stepDot('PDF निर्माण', step >= 1),
                const Expanded(child: Divider(color: AppColors.border)),
                _stepDot('तैयार', false),
              ],
            ),
            const SizedBox(height: 10),
            Text(
              'संदर्भ आईडी: $_jobId',
              style: const TextStyle(fontSize: 11, color: AppColors.textSecondary),
            ),
          ],
        ),
      ),
    );
  }

  Widget _stepDot(String label, bool active) {
    final color = active ? AppColors.amber : AppColors.textSecondary;
    return Column(
      children: [
        Container(
          width: 10,
          height: 10,
          decoration: BoxDecoration(
            shape: BoxShape.circle,
            color: active ? AppColors.amber : AppColors.surfaceRaised,
            border: Border.all(color: color),
          ),
        ),
        const SizedBox(height: 4),
        Text(label, style: TextStyle(fontSize: 10.5, color: color)),
      ],
    );
  }

  Widget _readyCard() {
    return Container(
      padding: const EdgeInsets.all(18),
      decoration: BoxDecoration(
        color: AppColors.success.withValues(alpha: 0.12),
        borderRadius: BorderRadius.circular(20),
        border: Border.all(color: AppColors.success.withValues(alpha: 0.5)),
      ),
      child: Column(
        children: [
          const Icon(Icons.check_circle_rounded, color: AppColors.success, size: 36),
          const SizedBox(height: 8),
          const Text(
            'आपकी गहरी वैदिक रिपोर्ट तैयार है',
            textAlign: TextAlign.center,
            style: TextStyle(fontSize: 15, fontWeight: FontWeight.w800),
          ),
          const SizedBox(height: 14),
          FilledButton.icon(
            icon: const Icon(Icons.picture_as_pdf_rounded, size: 18),
            label: const Text('PDF खोलें / डाउनलोड करें'),
            onPressed: _open,
          ),
        ],
      ),
    );
  }

  Widget _includedCard() {
    return Card(
      child: Padding(
        padding: const EdgeInsets.all(16),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            const Text(
              'इस रिपोर्ट में क्या शामिल है',
              style: TextStyle(fontSize: 14.5, fontWeight: FontWeight.w800),
            ),
            const SizedBox(height: 12),
            for (var i = 0; i < _includedItems.length; i++) ...[
              Row(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Container(
                    padding: const EdgeInsets.all(8),
                    decoration: BoxDecoration(
                      color: AppColors.amberTint,
                      borderRadius: BorderRadius.circular(12),
                    ),
                    child: Icon(_includedItems[i].$1, color: AppColors.amber, size: 18),
                  ),
                  const SizedBox(width: 12),
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(
                          _includedItems[i].$2,
                          style: const TextStyle(
                              fontSize: 13.5, fontWeight: FontWeight.w700),
                        ),
                        const SizedBox(height: 2),
                        Text(
                          _includedItems[i].$3,
                          style: const TextStyle(
                              fontSize: 12, color: AppColors.textSecondary),
                        ),
                      ],
                    ),
                  ),
                ],
              ),
              if (i < _includedItems.length - 1) const SizedBox(height: 12),
            ],
          ],
        ),
      ),
    );
  }
}
