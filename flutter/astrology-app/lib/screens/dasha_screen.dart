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
      if (!mounted) return;
      setState(() => _result = res);
    } catch (e) {
      if (mounted) setState(() => _error = e.toString());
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
          padding: const EdgeInsets.fromLTRB(16, 8, 16, 24),
          children: [
            Card(
              child: Padding(
                padding: const EdgeInsets.all(16),
                child: BirthDetailsForm(onSubmitted: _calculate),
              ),
            ),
            if (_busy)
              const Padding(
                padding: EdgeInsets.all(28),
                child: Center(child: CircularProgressIndicator(strokeWidth: 2)),
              ),
            if (_error != null)
              Container(
                margin: const EdgeInsets.only(top: 12),
                padding: const EdgeInsets.all(12),
                decoration: BoxDecoration(
                  color: AppColors.dangerTint,
                  borderRadius: BorderRadius.circular(14),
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
              const SizedBox(height: 12),
              _SummaryBar(result: _result!),
              const SizedBox(height: 10),
              for (final node in (_result!['dashas'] as List? ?? []))
                if (node is Map<String, dynamic>) _DashaTile(node),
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
        padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 12),
        child: Row(
          children: [
            const Icon(Icons.timelapse, size: 18, color: AppColors.amber),
            const SizedBox(width: 8),
            Expanded(
              child: Text(
                'विम्शोत्तरी महादशा • जन्म नक्षत्र संख्या: $nak',
                style: const TextStyle(fontSize: 12.5, color: AppColors.textSecondary),
              ),
            ),
          ],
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

    final headerTitle = Row(
      children: [
        Flexible(
          child: Text(
            '${node['lord'] ?? ''}',
            style: TextStyle(
              fontWeight: FontWeight.w800,
              color: active ? AppColors.amberSoft : AppColors.textPrimary,
            ),
          ),
        ),
        if (active) ...[
          const SizedBox(width: 8),
          Container(
            padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 2),
            decoration: BoxDecoration(
              color: AppColors.amberTint,
              borderRadius: BorderRadius.circular(999),
              border: Border.all(color: AppColors.amber.withValues(alpha: 0.55)),
            ),
            child: const Text(
              'सक्रिय',
              style: TextStyle(
                fontSize: 10,
                fontWeight: FontWeight.w700,
                color: AppColors.amberSoft,
              ),
            ),
          ),
        ],
      ],
    );

    final subtitle = Text(
      '${_fmt(node['start'])} → ${_fmt(node['end'])}',
      style: const TextStyle(fontSize: 11.5, color: AppColors.textSecondary),
    );

    return Container(
      margin: const EdgeInsets.only(bottom: 10),
      decoration: BoxDecoration(
        color: active ? const Color(0xFF141E33) : AppColors.surface,
        borderRadius: BorderRadius.circular(18),
        border: Border.all(
          color: active ? AppColors.amber.withValues(alpha: 0.6) : AppColors.border,
          width: active ? 1.3 : 1,
        ),
      ),
      child: subs.isEmpty
          ? ListTile(title: headerTitle, subtitle: subtitle)
          : Theme(
              data: Theme.of(context).copyWith(dividerColor: Colors.transparent),
              child: ExpansionTile(
                initiallyExpanded: active,
                tilePadding: const EdgeInsets.symmetric(horizontal: 16, vertical: 4),
                title: headerTitle,
                subtitle: subtitle,
                iconColor: AppColors.amberSoft,
                collapsedIconColor: AppColors.textSecondary,
                children: [
                  const Divider(height: 1),
                  const SizedBox(height: 8),
                  for (final sub in subs)
                    if (sub is Map)
                      Container(
                        margin: const EdgeInsets.fromLTRB(12, 0, 12, 6),
                        padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 6),
                        decoration: BoxDecoration(
                          color: sub['isActive'] == true
                              ? AppColors.amberTint
                              : Colors.transparent,
                          borderRadius: BorderRadius.circular(8),
                        ),
                        child: Row(
                          children: [
                            Expanded(
                              child: Text(
                                '${sub['lord'] ?? ''}${sub['isActive'] == true ? ' (वर्तमान)' : ''}',
                                style: TextStyle(
                                  fontSize: 12.5,
                                  fontWeight: sub['isActive'] == true
                                      ? FontWeight.w700
                                      : FontWeight.w500,
                                  color: sub['isActive'] == true
                                      ? AppColors.amberSoft
                                      : AppColors.textPrimary,
                                ),
                              ),
                            ),
                            Text(
                              '${_fmt(sub['start'])} → ${_fmt(sub['end'])}',
                              style: const TextStyle(
                                fontSize: 11,
                                color: AppColors.textSecondary,
                              ),
                            ),
                          ],
                        ),
                      ),
                  const SizedBox(height: 6),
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
