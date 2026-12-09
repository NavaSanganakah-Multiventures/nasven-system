import 'package:flutter/material.dart';

import '../api/astrology_api.dart';
import '../models/birth_details.dart';
import '../theme/app_theme.dart';
import '../widgets/birth_details_form.dart';
import '../widgets/result_view.dart';

/// अंक ज्योतिष (numerology) needs the person's name alongside birth data.
class NumerologyScreen extends StatefulWidget {
  const NumerologyScreen({super.key});

  @override
  State<NumerologyScreen> createState() => _NumerologyScreenState();
}

class _NumerologyScreenState extends State<NumerologyScreen> {
  bool _busy = false;
  String? _error;
  Map<String, dynamic>? _result;
  String _name = '';

  Future<void> _calculate(BirthDetails birth) async {
    if (_name.trim().isEmpty) {
      setState(() => _error = 'नाम दर्ज करें');
      return;
    }
    setState(() {
      _busy = true;
      _error = null;
    });
    try {
      final res = await AstrologyApi.calculateNumerology(birth, _name.trim());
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
          padding: const EdgeInsets.all(16),
          children: [
            Card(
              child: Padding(
                padding: const EdgeInsets.all(16),
                child: Column(
                  children: [
                    TextFormField(
                      decoration: const InputDecoration(labelText: 'पूरा नाम'),
                      onChanged: (v) => _name = v,
                    ),
                    const SizedBox(height: 14),
                    BirthDetailsForm(onSubmitted: _calculate),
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
            if (_result != null && !_busy) ...[
              const SizedBox(height: 8),
              ResultView(data: _result!),
            ],
          ],
        ),
      ),
    );
  }
}
