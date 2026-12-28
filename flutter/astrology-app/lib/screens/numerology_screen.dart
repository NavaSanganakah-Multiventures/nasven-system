import 'package:flutter/material.dart';

import '../api/astrology_api.dart';
import '../models/birth_details.dart';
import '../theme/app_theme.dart';
import '../widgets/birth_details_form.dart';
import '../widgets/result_view.dart';

/// अंक ज्योतिष (numerology) needs the person's name alongside birth data.
/// The name entered in the birth-details form is the same name sent for the
/// numerology calculation — there is intentionally no second name field.
class NumerologyScreen extends StatefulWidget {
  const NumerologyScreen({super.key});

  @override
  State<NumerologyScreen> createState() => _NumerologyScreenState();
}

class _NumerologyScreenState extends State<NumerologyScreen> {
  bool _busy = false;
  String? _error;
  Map<String, dynamic>? _result;

  Future<void> _calculate(BirthDetails birth) async {
    final name = birth.name.trim();
    if (name.isEmpty) {
      setState(() => _error = 'नाम दर्ज करें');
      return;
    }
    setState(() {
      _busy = true;
      _error = null;
    });
    try {
      final res = await AstrologyApi.calculateNumerology(birth, name);
      setState(() => _result = res);
    } catch (e) {
      setState(() => _error = e.toString());
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(title: const Text('अंक ज्योतिष')),
      body: SafeArea(
        child: ListView(
          padding: const EdgeInsets.fromLTRB(16, 8, 16, 24),
          children: [
            Container(
              padding: const EdgeInsets.all(18),
              decoration: BoxDecoration(
                gradient: const LinearGradient(
                  colors: [Color(0xFF131D33), Color(0xFF0B1120)],
                  begin: Alignment.topLeft,
                  end: Alignment.bottomRight,
                ),
                borderRadius: BorderRadius.circular(20),
                border: Border.all(color: AppColors.amber.withValues(alpha: 0.35)),
              ),
              child: Row(
                children: [
                  Container(
                    width: 48,
                    height: 48,
                    decoration: BoxDecoration(
                      color: AppColors.amberTint,
                      borderRadius: BorderRadius.circular(14),
                    ),
                    child: const Icon(
                      Icons.pin_outlined,
                      color: AppColors.amber,
                      size: 26,
                    ),
                  ),
                  const SizedBox(width: 14),
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        const Text(
                          'नामांक व जन्मांक',
                          style: const TextStyle(fontSize: 12, color: AppColors.textSecondary),
                        ),
                        const SizedBox(height: 2),
                        const Text(
                          'अंक ज्योतिष',
                          style: const TextStyle(
                            fontSize: 22,
                            fontWeight: FontWeight.w900,
                            color: AppColors.amber,
                          ),
                        ),
                      ],
                    ),
                  ),
                ],
              ),
            ),
            const SizedBox(height: 14),
            Card(
              child: Padding(
                padding: const EdgeInsets.all(16),
                child: BirthDetailsForm(
                  onSubmitted: _calculate,
                  submitLabel: 'अंक गणना करें',
                  buttonIcon: Icons.pin_outlined,
                ),
              ),
            ),
            const SizedBox(height: 10),
            Container(
              padding: const EdgeInsets.all(12),
              decoration: BoxDecoration(
                color: AppColors.surfaceRaised,
                borderRadius: BorderRadius.circular(12),
                border: Border.all(color: AppColors.border),
              ),
              child: const Text(
                'ऊपर दर्ज किया गया नाम ही अंक गणना में प्रयोग होता है — नाम बदलने से नामांक बदल सकता है।',
                style: TextStyle(fontSize: 12, height: 1.4, color: AppColors.textSecondary),
              ),
            ),
            if (_busy)
              const Padding(
                padding: EdgeInsets.all(24),
                child: Center(child: CircularProgressIndicator(strokeWidth: 2)),
              ),
            if (_error != null)
              Container(
                margin: const EdgeInsets.only(top: 12),
                padding: const EdgeInsets.all(12),
                decoration: BoxDecoration(
                  color: AppColors.dangerTint,
                  borderRadius: BorderRadius.circular(12),
                  border: Border.all(color: AppColors.danger.withValues(alpha: 0.45)),
                ),
                child: Row(
                  children: [
                    const Icon(Icons.error_outline, color: AppColors.danger, size: 18),
                    const SizedBox(width: 8),
                    Expanded(
                      child: Text(
                        _error!,
                        style: const TextStyle(color: AppColors.danger, fontSize: 12.5),
                      ),
                    ),
                  ],
                ),
              ),
            if (_result != null && !_busy) ...[
              const SizedBox(height: 16),
              const Text(
                'परिणाम',
                style: TextStyle(fontWeight: FontWeight.w800, fontSize: 16),
              ),
              const SizedBox(height: 8),
              ResultView(data: _result!),
            ],
          ],
        ),
      ),
    );
  }
}
