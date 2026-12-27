import 'package:flutter/material.dart';

import '../api/astrology_api.dart';
import '../models/birth_details.dart';
import '../theme/app_theme.dart';
import '../widgets/birth_details_form.dart';

/// 36-guna Ashtakoot matching: वर + वधू birth details -> score + breakdown.
class MatchmakingScreen extends StatefulWidget {
  const MatchmakingScreen({super.key});

  @override
  State<MatchmakingScreen> createState() => _MatchmakingScreenState();
}

class _MatchmakingScreenState extends State<MatchmakingScreen> {
  BirthDetails? _boy;
  BirthDetails? _girl;
  bool _busy = false;
  int _matchReqId = 0;
  String? _error;
  Map<String, dynamic>? _result;

  Future<void> _maybeMatch() async {
    if (_boy == null || _girl == null) {
      if (mounted) setState(() {});
      return;
    }
    final reqId = ++_matchReqId;
    setState(() {
      _busy = true;
      _error = null;
      _result = null;
    });
    try {
      final res = await AstrologyApi.matchAshtakoot(_boy!, _girl!);
      if (!mounted || reqId != _matchReqId) return;
      setState(() => _result = res);
    } catch (_) {
      if (!mounted || reqId != _matchReqId) return;
      setState(() => _error =
          'कुंडली मिलान अभी पूरा नहीं हो सका। कृपया जन्म विवरण जाँचकर पुनः प्रयास करें।');
    } finally {
      if (mounted && reqId == _matchReqId) setState(() => _busy = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final pendingHint = _boy != null && _girl == null
        ? 'वर का विवरण सुरक्षित है — अब वधू का विवरण भरकर सुरक्षित करें।'
        : _girl != null && _boy == null
            ? 'वधू का विवरण सुरक्षित है — अब वर का विवरण भरकर सुरक्षित करें।'
            : null;

    return Scaffold(
      appBar: AppBar(title: const Text('कुंडली मिलान — 36 गुण')),
      body: SafeArea(
        child: ListView(
          padding: const EdgeInsets.all(16),
          children: [
            _heroBanner(),
            const SizedBox(height: 14),
            _personCard(
              step: '1',
              title: 'वर का विवरण',
              accent: AppColors.info,
              saved: _boy,
              submitLabel: _boy == null ? 'वर विवरण सुरक्षित करें' : 'वर विवरण अपडेट करें',
              onSaved: (b) {
                _boy = b;
                _maybeMatch();
              },
            ),
            const SizedBox(height: 14),
            _personCard(
              step: '2',
              title: 'वधू का विवरण',
              accent: AppColors.venus,
              saved: _girl,
              submitLabel: _girl == null ? 'वधू विवरण सुरक्षित करें' : 'वधू विवरण अपडेट करें',
              onSaved: (b) {
                _girl = b;
                _maybeMatch();
              },
            ),
            if (pendingHint != null && !_busy) ...[
              const SizedBox(height: 12),
              _statusBanner(pendingHint, AppColors.amber, AppColors.amberTint),
            ],
            if (_busy)
              const Padding(
                padding: EdgeInsets.all(24),
                child: Column(
                  children: [
                    CircularProgressIndicator(strokeWidth: 2),
                    SizedBox(height: 10),
                    Text(
                      'अष्टकूट गुणों की गणना हो रही है…',
                      style: TextStyle(fontSize: 13, color: AppColors.textSecondary),
                    ),
                  ],
                ),
              ),
            if (_error != null) ...[
              const SizedBox(height: 12),
              _statusBanner(
                _error!,
                AppColors.danger,
                AppColors.dangerTint,
                icon: Icons.error_outline_rounded,
              ),
            ],
            if (_result != null && !_busy) ..._resultWidgets(_result!),
          ],
        ),
      ),
    );
  }

  Widget _heroBanner() {
    return Container(
      padding: const EdgeInsets.all(18),
      decoration: BoxDecoration(
        borderRadius: BorderRadius.circular(20),
        border: Border.all(color: AppColors.amber.withValues(alpha: 0.35)),
        gradient: const LinearGradient(
          colors: [Color(0xFF1A1426), AppColors.surface],
          begin: Alignment.topLeft,
          end: Alignment.bottomRight,
        ),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          const Row(
            children: [
              Icon(Icons.favorite_rounded, color: AppColors.amber, size: 22),
              SizedBox(width: 8),
              Expanded(
                child: Text(
                  'वैदिक अष्टकूट गुण मिलान',
                  style: TextStyle(fontSize: 16, fontWeight: FontWeight.w800),
                ),
              ),
            ],
          ),
          const SizedBox(height: 6),
          const Text(
            'वर और वधू दोनों का जन्म विवरण सुरक्षित करें; आठों कूटों (वर्ण, वश्य, तारा, योनि, ग्रह मैत्री, गण, भकूट, नाड़ी) के आधार पर 36 गुणों का परिणाम तुरंत दिखेगा।',
            style: TextStyle(fontSize: 12.5, height: 1.45, color: AppColors.textSecondary),
          ),
          const SizedBox(height: 12),
          Wrap(
            spacing: 8,
            runSpacing: 8,
            children: [
              _guidePill('18–24 शुभ', AppColors.amber),
              _guidePill('25–31 उत्तम', AppColors.success),
              _guidePill('32–36 उत्कृष्ट', AppColors.info),
            ],
          ),
        ],
      ),
    );
  }

  Widget _guidePill(String label, Color color) {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 5),
      decoration: BoxDecoration(
        color: color.withValues(alpha: 0.14),
        borderRadius: BorderRadius.circular(999),
        border: Border.all(color: color.withValues(alpha: 0.45)),
      ),
      child: Text(
        label,
        style: TextStyle(fontSize: 11, fontWeight: FontWeight.w700, color: color),
      ),
    );
  }

  Widget _statusBanner(
    String text,
    Color color,
    Color bg, {
    IconData icon = Icons.info_outline_rounded,
  }) {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 12),
      decoration: BoxDecoration(
        color: bg,
        borderRadius: BorderRadius.circular(14),
        border: Border.all(color: color.withValues(alpha: 0.4)),
      ),
      child: Row(
        children: [
          Icon(icon, color: color, size: 18),
          const SizedBox(width: 10),
          Expanded(
            child: Text(text, style: TextStyle(fontSize: 12.5, color: color)),
          ),
        ],
      ),
    );
  }

  Widget _personCard({
    required String step,
    required String title,
    required Color accent,
    required BirthDetails? saved,
    required String submitLabel,
    required ValueChanged<BirthDetails> onSaved,
  }) {
    return Card(
      child: Padding(
        padding: const EdgeInsets.fromLTRB(16, 14, 16, 16),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Row(
              children: [
                Container(
                  width: 26,
                  height: 26,
                  alignment: Alignment.center,
                  decoration: BoxDecoration(
                    color: accent.withValues(alpha: 0.16),
                    shape: BoxShape.circle,
                    border: Border.all(color: accent.withValues(alpha: 0.5)),
                  ),
                  child: Text(
                    step,
                    style: TextStyle(
                      fontSize: 12,
                      fontWeight: FontWeight.w800,
                      color: accent,
                    ),
                  ),
                ),
                const SizedBox(width: 10),
                Expanded(
                  child: Text(
                    title,
                    style: const TextStyle(fontWeight: FontWeight.w800, fontSize: 15),
                  ),
                ),
                if (saved != null)
                  Container(
                    padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 4),
                    decoration: BoxDecoration(
                      color: AppColors.success.withValues(alpha: 0.16),
                      borderRadius: BorderRadius.circular(999),
                      border: Border.all(color: AppColors.success.withValues(alpha: 0.45)),
                    ),
                    child: const Text(
                      'सुरक्षित ✓',
                      style: TextStyle(
                        fontSize: 11,
                        fontWeight: FontWeight.w700,
                        color: AppColors.success,
                      ),
                    ),
                  ),
              ],
            ),
            if (saved != null) ...[
              const SizedBox(height: 6),
              Text(
                '${saved.name} • ${saved.date} ${saved.time} • ${saved.city.nameHindi}',
                style: const TextStyle(fontSize: 11.5, color: AppColors.textSecondary),
              ),
            ],
            const SizedBox(height: 12),
            BirthDetailsForm(
              onSubmitted: onSaved,
              submitLabel: submitLabel,
              buttonIcon: Icons.check_rounded,
            ),
          ],
        ),
      ),
    );
  }

  List<Widget> _resultWidgets(Map<String, dynamic> r) {
    final total = (r['totalScore'] as num?) ?? 0;
    final ratio = (total / 36).clamp(0.0, 1.0);
    final verdictColor = total >= 25
        ? AppColors.success
        : total >= 18
            ? AppColors.amber
            : AppColors.danger;
    final verdictLabel = total >= 32
        ? 'उत्कृष्ट मिलान'
        : total >= 25
            ? 'उत्तम मिलान'
            : total >= 18
                ? 'मध्यम / शुभ'
                : 'विचारणीय';
    final conclusion = r['finalConclusion'] as String? ?? '';
    final boy = (r['boyDetails'] as Map?)?.cast<String, dynamic>() ?? const {};
    final girl = (r['girlDetails'] as Map?)?.cast<String, dynamic>() ?? const {};
    final kootas = (r['ashtakootScore'] as Map?)?.cast<String, dynamic>() ?? const {};

    return [
      const SizedBox(height: 14),
      Card(
        child: Padding(
          padding: const EdgeInsets.all(20),
          child: Column(
            children: [
              _guidePill(verdictLabel, verdictColor),
              const SizedBox(height: 10),
              Text(
                '$total / 36',
                style: TextStyle(
                  fontSize: 40,
                  fontWeight: FontWeight.w900,
                  color: verdictColor,
                ),
              ),
              const SizedBox(height: 10),
              ClipRRect(
                borderRadius: BorderRadius.circular(999),
                child: LinearProgressIndicator(
                  value: ratio,
                  minHeight: 8,
                  color: verdictColor,
                  backgroundColor: AppColors.surfaceRaised,
                ),
              ),
              if (conclusion.isNotEmpty) ...[
                const SizedBox(height: 12),
                Text(
                  conclusion,
                  textAlign: TextAlign.center,
                  style: const TextStyle(
                    fontSize: 13,
                    height: 1.4,
                    color: AppColors.textPrimary,
                  ),
                ),
              ],
              const SizedBox(height: 14),
              const Divider(),
              const SizedBox(height: 10),
              Wrap(
                spacing: 12,
                runSpacing: 8,
                alignment: WrapAlignment.center,
                children: [
                  Text('वर: ${_moonLine(boy)}',
                      style: const TextStyle(fontSize: 12, color: AppColors.textSecondary)),
                  Text('वधू: ${_moonLine(girl)}',
                      style: const TextStyle(fontSize: 12, color: AppColors.textSecondary)),
                ],
              ),
            ],
          ),
        ),
      ),
      const SizedBox(height: 14),
      const Text(
        'अष्टकूट विवरण',
        style: TextStyle(fontSize: 15, fontWeight: FontWeight.w800),
      ),
      const SizedBox(height: 8),
      for (final entry in kootas.entries)
        _kootaRow(
          entry.key,
          (entry.value as Map?)?.cast<String, dynamic>() ?? const {},
        ),
    ];
  }

  String _moonLine(Map<String, dynamic> details) =>
      '${details['moonSign'] ?? '-'} / ${details['nakshatra'] ?? '-'} पद ${details['pada'] ?? '-'}';

  Widget _kootaRow(String name, Map<String, dynamic> koota) {
    final score = (koota['score'] as num?) ?? 0;
    final maxScore = (koota['max'] as num?) ?? 8;
    final ratio = maxScore > 0 ? (score / maxScore).clamp(0.0, 1.0) : 0.0;
    final note = (koota['note'] as String?) ?? '';
    final hasDosha = koota['hasDosha'] == true;
    final barColor = hasDosha
        ? AppColors.danger
        : ratio >= 0.75
            ? AppColors.success
            : AppColors.amber;

    return Padding(
      padding: const EdgeInsets.only(bottom: 10),
      child: Card(
        child: Padding(
          padding: const EdgeInsets.fromLTRB(14, 12, 14, 12),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Row(
                children: [
                  Expanded(
                    child: Text(
                      name,
                      style: const TextStyle(fontSize: 13.5, fontWeight: FontWeight.w700),
                    ),
                  ),
                  if (hasDosha) ...[
                    Container(
                      padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 2),
                      decoration: BoxDecoration(
                        color: AppColors.dangerTint,
                        borderRadius: BorderRadius.circular(999),
                        border: Border.all(color: AppColors.danger.withValues(alpha: 0.45)),
                      ),
                      child: const Text(
                        'दोष',
                        style: TextStyle(
                          fontSize: 10.5,
                          color: AppColors.danger,
                          fontWeight: FontWeight.w700,
                        ),
                      ),
                    ),
                    const SizedBox(width: 8),
                  ],
                  Text(
                    '$score / $maxScore',
                    style: TextStyle(
                      fontWeight: FontWeight.w800,
                      color: barColor,
                      fontSize: 13.5,
                    ),
                  ),
                ],
              ),
              const SizedBox(height: 8),
              ClipRRect(
                borderRadius: BorderRadius.circular(999),
                child: LinearProgressIndicator(
                  value: ratio,
                  minHeight: 5,
                  color: barColor,
                  backgroundColor: AppColors.surfaceRaised,
                ),
              ),
              if (note.isNotEmpty) ...[
                const SizedBox(height: 6),
                Text(
                  note,
                  style: const TextStyle(fontSize: 11.5, color: AppColors.textSecondary),
                ),
              ],
            ],
          ),
        ),
      ),
    );
  }
}
