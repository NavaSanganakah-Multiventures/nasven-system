import 'package:flutter/material.dart';

import '../api/astrology_api.dart';
import '../models/birth_details.dart';
import '../theme/app_theme.dart';
import '../widgets/birth_details_form.dart';

/// Vimshottari dasha: birth details -> mahadasha timeline with the
/// current period highlighted and antardashas expandable.
class DashaScreen extends StatefulWidget {
  const DashaScreen({super.key});

  @override
  State<DashaScreen> createState() => _DashaScreenState();
}

class _DashaScreenState extends State<DashaScreen> {
  bool _busy = false;
  String? _error;
  Map<String, dynamic>? _result;

  Future<void> _calculate(BirthDetails birth) async {
    setState(() {
      _busy = true;
      _error = null;
    });
    try {
      final now = DateTime.now();
      final target =
          '${now.year}-${now.month.toString().padLeft(2, '0')}-${now.day.toString().padLeft(2, '0')}';
      final res = await AstrologyApi.calculateDasha(birth, targetDate: target);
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
      appBar: AppBar(title: const Text('दशा कैलकुलेटर')),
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
              _SummaryBar(result: _result!),
              const SizedBox(height: 10),
              for (final node in (_result!['dashas'] as List? ?? []))
                _DashaTile(node as Map<String, dynamic>),
            ],
          ],
        ),
      ),
    );
  }
}

class _SummaryBar extends StatelessWidget {
  const _SummaryBar({required this.result});

  final Map<String, dynamic> result;

  @override
  Widget build(BuildContext context) {
    final nak = (result['startingNakshatra'] as num?) ?? 0;
    return Card(
      child: Padding(
        padding: const EdgeInsets.all(12),
        child: Text(
          'विम्शोत्तरी दशा  •  जन्म नक्षत्र संख्या: $nak',
          style: const TextStyle(fontSize: 12, color: AppColors.textSecondary),
        ),
      ),
    );
  }
}

class _DashaTile extends StatelessWidget {
  const _DashaTile(this.node);

  final Map<String, dynamic> node;

  @override
  Widget build(BuildContext context) {
    final active = node['isActive'] == true;
    final subs = (node['sub'] as List?) ?? [];

    return Padding(
      padding: const EdgeInsets.only(bottom: 8),
      child: Card(
        color: active ? AppColors.amber : null,
        child: subs.isEmpty
            ? ListTile(
                title: Text('${node['lord'] ?? ''}',
                    style: TextStyle(
                        fontWeight: FontWeight.w800,
                        color: active ? Colors.black : AppColors.textPrimary)),
                subtitle: Text('${_fmt(node['start'])} → ${_fmt(node['end'])}',
                    style: TextStyle(
                        fontSize: 11,
                        color: active ? Colors.black54 : AppColors.textSecondary)),
                trailing: active
                    ? const Icon(Icons.play_arrow, color: Colors.black)
                    : null,
              )
            : ExpansionTile(
                tilePadding: const EdgeInsets.symmetric(horizontal: 16, vertical: 4),
                title: Text('${node['lord'] ?? ''}',
                    style: TextStyle(
                        fontWeight: FontWeight.w800,
                        color: active ? Colors.black : AppColors.textPrimary)),
                subtitle: Text('${_fmt(node['start'])} → ${_fmt(node['end'])}',
                    style: TextStyle(
                        fontSize: 11,
                        color: active ? Colors.black54 : AppColors.textSecondary)),
                iconColor: active ? Colors.black : null,
                children: [
                  for (final sub in subs)
                    Padding(
                      padding: const EdgeInsets.fromLTRB(24, 0, 16, 6),
                      child: Row(
                        children: [
                          Expanded(
                            child: Text(
                              '${sub['lord']}'
                              '${sub['isActive'] == true ? '  ●' : ''}',
                              style: TextStyle(
                                  fontSize: 12,
                                  fontWeight: sub['isActive'] == true
                                      ? FontWeight.w800
                                      : FontWeight.w500,
                                  color: active
                                      ? Colors.black87
                                      : AppColors.textSecondary),
                            ),
                          ),
                          Text('${_fmt(sub['start'])} → ${_fmt(sub['end'])}',
                              style: TextStyle(
                                  fontSize: 11,
                                  color: active
                                      ? Colors.black54
                                      : AppColors.textSecondary)),
                        ],
                      ),
                    ),
                  const SizedBox(height: 8),
                ],
              ),
      ),
    );
  }

  String _fmt(dynamic iso) {
    if (iso is! String || iso.length < 10) return '—';
    return iso.substring(0, 10);
  }
}
