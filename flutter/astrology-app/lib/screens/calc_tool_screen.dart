import 'package:flutter/material.dart';

import '../api/api_client.dart';
import '../api/endpoints.dart';
import '../models/birth_details.dart';
import '../theme/app_theme.dart';
import '../widgets/birth_details_form.dart';
import '../widgets/result_view.dart';

/// One template screen drives every birth-details calculation service:
/// form -> POST [path] -> ResultView. Special screens (ashtakavarga bars,
/// choghadiya timings) subclass or build their own presentation on top.
class CalcToolScreen extends StatefulWidget {
  const CalcToolScreen({
    super.key,
    required this.title,
    required this.path,
    this.extra = const {},
    this.topKeys,
  });

  final String title;
  final String path;
  final Map<String, dynamic> extra;
  final List<String>? topKeys;

  @override
  State<CalcToolScreen> createState() => _CalcToolScreenState();
}

class _CalcToolScreenState extends State<CalcToolScreen> {
  bool _busy = false;
  String? _error;
  Map<String, dynamic>? _result;

  Future<void> _calculate(BirthDetails birth) async {
    setState(() {
      _busy = true;
      _error = null;
    });
    try {
      final dio = ApiClient.dio;
      final res = await dio.post(
        widget.path,
        data: {...birth.toApiBody(), ...widget.extra},
      );
      setState(() => _result = ApiClient.unwrap(res) as Map<String, dynamic>);
    } catch (e) {
      setState(() => _error = e.toString());
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(title: Text(widget.title)),
      body: SafeArea(
        child: ListView(
          padding: const EdgeInsets.all(16),
          children: [
            Card(
              child: Padding(
                padding: const EdgeInsets.all(16),
                child: BirthDetailsForm(onSubmitted: _calculate),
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
            if (_result != null && !_busy) ...[
              const SizedBox(height: 8),
              ResultView(data: _result!, topKeys: widget.topKeys),
            ],
          ],
        ),
      ),
    );
  }
}

/// Ashtakavarga gets a real bar row per sign - the SAV totals are the point.
class AshtakvargaScreen extends CalcToolScreen {
  const AshtakvargaScreen({super.key})
      : super(title: 'अष्टकवर्ग', path: Endpoints.ashtakvarga, topKeys: const [
          'sarvashtakavarga',
          'bhinnashtakavarga',
          'ayanamsa',
        ]);

  @override
  State<CalcToolScreen> createState() => _AshtakvargaScreenState();
}

class _AshtakvargaScreenState extends _CalcToolScreenState {
  @override
  Widget build(BuildContext context) {
    final sav = (_result?['sarvashtakavarga'] as Map<String, dynamic>?) ?? const {};
    return Scaffold(
      appBar: AppBar(title: Text(widget.title)),
      body: SafeArea(
        child: ListView(
          padding: const EdgeInsets.all(16),
          children: [
            Card(
              child: Padding(
                padding: const EdgeInsets.all(16),
                child: BirthDetailsForm(onSubmitted: _calculate),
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
            if (_result != null && !_busy) ...[
              const SizedBox(height: 8),
              _SavBars(sav: sav),
              const SizedBox(height: 8),
              ResultView(
                data: _result!,
                topKeys: const ['bhinnashtakavarga', 'ayanamsa'],
              ),
            ],
          ],
        ),
      ),
    );
  }
}

class _SavBars extends StatelessWidget {
  const _SavBars({required this.sav});

  final Map<String, dynamic> sav;

  static const _signs = [
    'मेष', 'वृषभ', 'मिथुन', 'कर्क', 'सिंह', 'कन्या',
    'तुला', 'वृश्चिक', 'धनु', 'मकर', 'कुंभ', 'मीन',
  ];

  /// Backend keys are RASHI_NAMES_EN_HINDI from engine/constants.ts.
  static const _rashiKeys = [
    'Mesha (मेष)', 'Vrishabha (वृषभ)', 'Mithuna (मिथुन)', 'Karka (कर्क)',
    'Simha (सिंह)', 'Kanya (कन्या)', 'Tula (तुला)', 'Vrishchika (वृश्चिक)',
    'Dhanu (धनु)', 'Makara (मकर)', 'Kumbha (कुंभ)', 'Meena (मीन)',
  ];

  @override
  Widget build(BuildContext context) {
    final rows = <Widget>[];
    for (var i = 0; i < 12; i++) {
      final entry = (sav[_rashiKeys[i]] as Map<String, dynamic>?);
      final value = (entry?['points'] as num?) ?? 0;
      rows.add(Padding(
        padding: const EdgeInsets.symmetric(vertical: 3),
        child: Row(
          children: [
            SizedBox(
              width: 52,
              child: Text(_signs[i],
                  style: const TextStyle(fontSize: 12, color: AppColors.textSecondary)),
            ),
            Expanded(
              child: ClipRRect(
                borderRadius: BorderRadius.circular(999),
                child: LinearProgressIndicator(
                  value: (value / 48).clamp(0.0, 1.0),
                  minHeight: 10,
                  backgroundColor: AppColors.surfaceRaised,
                  color: value >= 30
                      ? AppColors.success
                      : value >= 25 ? AppColors.amber : AppColors.danger,
                ),
              ),
            ),
            SizedBox(
              width: 30,
              child: Text('$value',
                  textAlign: TextAlign.right,
                  style: const TextStyle(fontSize: 12, fontWeight: FontWeight.w700)),
            ),
          ],
        ),
      ));
    }
    return Card(
      child: Padding(
        padding: const EdgeInsets.all(14),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            const Text('सर्वाष्टकवर्ग (337 बिंदु)',
                style: TextStyle(fontWeight: FontWeight.w800, fontSize: 14)),
            const SizedBox(height: 10),
            ...rows,
          ],
        ),
      ),
    );
  }
}
