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
  String? _error;
  Map<String, dynamic>? _result;

  Future<void> _maybeMatch() async {
    if (_boy == null || _girl == null) return;
    setState(() {
      _busy = true;
      _error = null;
    });
    try {
      final res = await AstrologyApi.matchAshtakoot(_boy!, _girl!);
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
      appBar: AppBar(title: const Text('कुंडली मिलान — 36 गुण')),
      body: SafeArea(
        child: ListView(
          padding: const EdgeInsets.all(16),
          children: [
            _personCard('वर (Boy)', (b) {
              _boy = b;
              _maybeMatch();
            }),
            const SizedBox(height: 12),
            _personCard('वधू (Girl)', (b) {
              _girl = b;
              _maybeMatch();
            }),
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
            if (_result != null && !_busy) ..._resultWidgets(_result!),
          ],
        ),
      ),
    );
  }

  Widget _personCard(String title, ValueChanged<BirthDetails> onSaved) {
    return Card(
      child: Padding(
        padding: const EdgeInsets.fromLTRB(16, 12, 16, 16),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(title,
                style: const TextStyle(fontWeight: FontWeight.w800, fontSize: 15)),
            const SizedBox(height: 8),
            BirthDetailsForm(onSubmitted: onSaved),
          ],
        ),
      ),
    );
  }

  List<Widget> _resultWidgets(Map<String, dynamic> r) {
    final total = (r['totalScore'] as num?) ?? 0;
    final conclusion = r['finalConclusion'] as String? ?? '';
    final boy =
        (r['boyDetails'] as Map<String, dynamic>?) ?? const {};
    final girl =
        (r['girlDetails'] as Map<String, dynamic>?) ?? const {};
    final kootas = (r['ashtakootScore'] as Map<String, dynamic>?) ?? {};

    return [
      const SizedBox(height: 6),
      Card(
        child: Padding(
          padding: const EdgeInsets.all(18),
          child: Column(
            children: [
              Text('$total / 36',
                  style: const TextStyle(
                      fontSize: 40, fontWeight: FontWeight.w900, color: AppColors.amber)),
              const SizedBox(height: 4),
              Text(conclusion,
                  textAlign: TextAlign.center,
                  style: const TextStyle(fontSize: 13, color: AppColors.textSecondary)),
              const SizedBox(height: 12),
              Text(
                'वर: ${_moonLine(boy)}   •   वधू: ${_moonLine(girl)}',
                textAlign: TextAlign.center,
                style: const TextStyle(fontSize: 12, color: AppColors.textSecondary),
              ),
            ],
          ),
        ),
      ),
      const SizedBox(height: 12),
      for (final entry in kootas.entries)
        _kootaRow(entry.key, entry.value as Map<String, dynamic>? ?? const {}),
    ];
  }

  String _moonLine(Map<String, dynamic> details) =>
      '${details['moonSign'] ?? '-'} / ${details['nakshatra'] ?? '-'} पद ${details['pada'] ?? '-'}';

  Widget _kootaRow(String name, Map<String, dynamic> koota) {
    final score = (koota['score'] as num?) ?? 0;
    final maxScore = (koota['max'] as num?) ?? 8;
    final note = (koota['note'] as String?) ?? '';
    final hasDosha = koota['hasDosha'] == true;
    return Padding(
      padding: const EdgeInsets.only(bottom: 8),
      child: Card(
        child: ListTile(
          dense: true,
          title: Row(
            children: [
              Expanded(
                child: Text(name,
                    style: const TextStyle(
                        fontSize: 13, fontWeight: FontWeight.w600)),
              ),
              if (hasDosha)
                Container(
                  padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 2),
                  decoration: BoxDecoration(
                    color: AppColors.danger,
                    borderRadius: BorderRadius.circular(999),
                  ),
                  child: const Text('दोष',
                      style: TextStyle(
                          fontSize: 10, color: Colors.white, fontWeight: FontWeight.w700)),
                ),
            ],
          ),
          subtitle: note.isNotEmpty
              ? Text(note,
                  style: const TextStyle(
                      fontSize: 11, color: AppColors.textSecondary))
              : null,
          trailing: Text('$score/$maxScore',
              style: const TextStyle(
                  fontWeight: FontWeight.w800, color: AppColors.amberSoft, fontSize: 14)),
        ),
      ),
    );
  }
}
