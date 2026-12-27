import 'package:flutter/material.dart';

import '../api/astrology_api.dart';
import '../theme/app_theme.dart';
import '../utils/money.dart';
import 'astrologer_detail_screen.dart';

/// Verified-astrologer discovery with live search, rating/fee pills,
/// specialty tags, and pull-to-refresh.
class AstrologersScreen extends StatefulWidget {
  const AstrologersScreen({super.key});

  @override
  State<AstrologersScreen> createState() => _AstrologersScreenState();
}

class _AstrologersScreenState extends State<AstrologersScreen> {
  final _searchCtrl = TextEditingController();
  bool _busy = true;
  String? _error;
  String _query = '';
  List<dynamic> _astrologers = [];

  @override
  void initState() {
    super.initState();
    _load();
  }

  @override
  void dispose() {
    _searchCtrl.dispose();
    super.dispose();
  }

  Future<void> _load() async {
    setState(() {
      _busy = true;
      _error = null;
    });
    try {
      final list = await AstrologyApi.listAstrologers();
      if (!mounted) return;
      setState(() => _astrologers = list);
    } catch (e) {
      if (mounted) setState(() => _error = e.toString());
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  List<Map<String, dynamic>> get _filtered {
    final q = _query.trim().toLowerCase();
    return _astrologers
        .whereType<Map<String, dynamic>>()
        .where((raw) {
          if (q.isEmpty) return true;
          final name = (raw['display_name'] as String? ?? '').toLowerCase();
          final specs = ((raw['specialties'] as List?) ?? [])
              .map((s) => s.toString().toLowerCase())
              .join(' ');
          return name.contains(q) || specs.contains(q);
        })
        .toList();
  }

  @override
  Widget build(BuildContext context) {
    final items = _filtered;

    return Scaffold(
      appBar: AppBar(title: const Text('ज्योतिषी खोजें')),
      body: SafeArea(
        child: RefreshIndicator(
          onRefresh: _load,
          child: ListView(
            padding: const EdgeInsets.fromLTRB(16, 8, 16, 24),
            children: [
              TextField(
                controller: _searchCtrl,
                onChanged: (v) => setState(() => _query = v),
                decoration: InputDecoration(
                  labelText: 'ज्योतिषी खोजें',
                  hintText: 'ज्योतिषी का नाम या विषय खोजें...',
                  prefixIcon: const Icon(Icons.search, color: AppColors.textMuted),
                  suffixIcon: _query.isEmpty
                      ? null
                      : IconButton(
                          icon: const Icon(Icons.close, size: 18),
                          onPressed: () {
                            _searchCtrl.clear();
                            setState(() => _query = '');
                          },
                        ),
                ),
              ),
              const SizedBox(height: 14),
              if (_busy)
                const Padding(
                  padding: EdgeInsets.all(36),
                  child: Center(child: CircularProgressIndicator(strokeWidth: 2)),
                ),
              if (_error != null)
                Container(
                  padding: const EdgeInsets.all(14),
                  decoration: BoxDecoration(
                    color: AppColors.dangerTint,
                    borderRadius: BorderRadius.circular(14),
                    border: Border.all(color: AppColors.danger.withValues(alpha: 0.45)),
                  ),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(_error!, style: const TextStyle(color: AppColors.danger, fontSize: 12.5)),
                      const SizedBox(height: 8),
                      TextButton.icon(
                        icon: const Icon(Icons.refresh, size: 16),
                        label: const Text('पुनः प्रयास करें'),
                        onPressed: _load,
                      ),
                    ],
                  ),
                ),
              if (!_busy && items.isEmpty && _error == null)
                Card(
                  child: Padding(
                    padding: const EdgeInsets.all(28),
                    child: Column(
                      children: [
                        const Icon(Icons.support_agent_outlined, size: 40, color: AppColors.textMuted),
                        const SizedBox(height: 10),
                        Text(
                          _query.isEmpty
                              ? 'अभी कोई सत्यापित ज्योतिषी सूची में नहीं है।'
                              : 'इस खोज के अनुसार कोई ज्योतिषी नहीं मिला।',
                          textAlign: TextAlign.center,
                          style: const TextStyle(color: AppColors.textSecondary),
                        ),
                      ],
                    ),
                  ),
                ),
              for (final raw in items)
                Padding(
                  padding: const EdgeInsets.only(bottom: 12),
                  child: _AstrologerCard(
                    astrologer: raw,
                    onTap: () => Navigator.of(context).push(
                      MaterialPageRoute(
                        builder: (_) => AstrologerDetailScreen(
                          astrologerId: raw['id'] as String,
                        ),
                      ),
                    ),
                  ),
                ),
            ],
          ),
        ),
      ),
    );
  }
}

class _AstrologerCard extends StatelessWidget {
  const _AstrologerCard({required this.astrologer, required this.onTap});

  final Map<String, dynamic> astrologer;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final displayName = (astrologer['display_name'] as String? ?? '').trim();
    final initial = displayName.isNotEmpty ? displayName[0] : '?';
    final rating = astrologer['avg_rating'];
    final reviews = (astrologer['review_count'] as num?) ?? 0;
    final minFee = astrologer['min_fee_paise'];
    final expYears = astrologer['experience_years'] ?? 0;
    final specialties = ((astrologer['specialties'] as List?) ?? []).take(3).toList();

    return Material(
      color: AppColors.surface,
      borderRadius: BorderRadius.circular(18),
      child: InkWell(
        borderRadius: BorderRadius.circular(18),
        onTap: onTap,
        child: Container(
          padding: const EdgeInsets.all(14),
          decoration: BoxDecoration(
            borderRadius: BorderRadius.circular(18),
            border: Border.all(color: AppColors.border),
          ),
          child: Row(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Container(
                width: 52,
                height: 52,
                alignment: Alignment.center,
                decoration: BoxDecoration(
                  color: AppColors.amberTint,
                  shape: BoxShape.circle,
                  border: Border.all(color: AppColors.amber.withValues(alpha: 0.55)),
                ),
                child: Text(
                  initial,
                  style: const TextStyle(
                    fontSize: 21,
                    fontWeight: FontWeight.w800,
                    color: AppColors.amberSoft,
                  ),
                ),
              ),
              const SizedBox(width: 12),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Row(
                      children: [
                        Flexible(
                          child: Text(
                            displayName,
                            overflow: TextOverflow.ellipsis,
                            style: const TextStyle(fontWeight: FontWeight.w800, fontSize: 15),
                          ),
                        ),
                        const SizedBox(width: 4),
                        const Icon(Icons.verified, size: 15, color: AppColors.info),
                      ],
                    ),
                    const SizedBox(height: 3),
                    Text(
                      '$expYears वर्ष अनुभव',
                      style: const TextStyle(fontSize: 12, color: AppColors.textSecondary),
                    ),
                    if (specialties.isNotEmpty) ...[
                      const SizedBox(height: 8),
                      Wrap(
                        spacing: 6,
                        runSpacing: 6,
                        children: [
                          for (final s in specialties)
                            Container(
                              padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 3),
                              decoration: BoxDecoration(
                                color: AppColors.surfaceRaised,
                                borderRadius: BorderRadius.circular(8),
                                border: Border.all(color: AppColors.border),
                              ),
                              child: Text(
                                s.toString(),
                                style: const TextStyle(fontSize: 10.5, color: AppColors.textSecondary),
                              ),
                            ),
                        ],
                      ),
                    ],
                  ],
                ),
              ),
              const SizedBox(width: 8),
              Column(
                crossAxisAlignment: CrossAxisAlignment.end,
                children: [
                  if (rating != null)
                    Container(
                      padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 4),
                      decoration: BoxDecoration(
                        color: AppColors.amberTint,
                        borderRadius: BorderRadius.circular(999),
                      ),
                      child: Row(
                        mainAxisSize: MainAxisSize.min,
                        children: [
                          const Icon(Icons.star_rounded, color: AppColors.amber, size: 14),
                          const SizedBox(width: 3),
                          Text(
                            '${(rating as num).toStringAsFixed(1)}${reviews > 0 ? ' ($reviews)' : ''}',
                            style: const TextStyle(
                              fontSize: 11.5,
                              fontWeight: FontWeight.w700,
                              color: AppColors.amberSoft,
                            ),
                          ),
                        ],
                      ),
                    ),
                  if (minFee != null) ...[
                    const SizedBox(height: 8),
                    Text(
                      '₹${formatRupeesFromPaise(asNum(minFee))} से',
                      style: const TextStyle(
                        fontSize: 13,
                        fontWeight: FontWeight.w800,
                        color: AppColors.textPrimary,
                      ),
                    ),
                  ],
                ],
              ),
            ],
          ),
        ),
      ),
    );
  }
}
