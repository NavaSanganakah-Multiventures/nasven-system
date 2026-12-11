import 'package:flutter/material.dart';

import '../api/astrology_api.dart';
import '../theme/app_theme.dart';
import 'astrologer_detail_screen.dart';
import 'kundli_screen.dart';

/// Verified-astrologer discovery: rating, experience, starting fee.
/// tapping opens the profile, services, reviews and booking flow.
class AstrologersScreen extends StatefulWidget {
  const AstrologersScreen({super.key});

  @override
  State<AstrologersScreen> createState() => _AstrologersScreenState();
}

class _AstrologersScreenState extends State<AstrologersScreen> {
  bool _busy = true;
  String? _error;
  List<dynamic> _astrologers = [];

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    setState(() {
      _busy = true;
      _error = null;
    });
    try {
      final list = await AstrologyApi.listAstrologers();
      setState(() => _astrologers = list);
    } catch (e) {
      setState(() => _error = e.toString());
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(
        title: const Text('🕉️ NASVEN परामर्श'),
        actions: [
          TextButton.icon(
            icon: const Icon(Icons.auto_awesome, size: 16),
            label: const Text('कुंडली'),
            onPressed: () => Navigator.of(context).push(
              MaterialPageRoute(builder: (_) => const KundliScreen()),
            ),
          ),
        ],
      ),
      body: SafeArea(
        child: RefreshIndicator(
          onRefresh: _load,
          child: ListView(
            padding: const EdgeInsets.all(16),
            children: [
              Card(
                color: AppColors.surfaceRaised,
                child: ListTile(
                  leading: const Icon(Icons.auto_awesome, color: AppColors.amber),
                  title: const Text(
                    'जन्म कुंडली निकालें',
                    style: TextStyle(fontWeight: FontWeight.w700, fontSize: 14),
                  ),
                  subtitle: const Text(
                    'लग्न चक्र, ग्रह स्पष्ट, दशा व PDF रिपोर्ट',
                    style: TextStyle(fontSize: 12, color: AppColors.textSecondary),
                  ),
                  trailing: const Icon(Icons.chevron_right),
                  onTap: () => Navigator.of(context).push(
                    MaterialPageRoute(builder: (_) => const KundliScreen()),
                  ),
                ),
              ),
              const SizedBox(height: 14),
              const Text(
                'सत्यापित ज्योतिषी',
                style: TextStyle(fontWeight: FontWeight.w800, fontSize: 15),
              ),
              const SizedBox(height: 10),
              if (_busy)
                const Padding(
                  padding: EdgeInsets.all(32),
                  child: Center(child: CircularProgressIndicator(strokeWidth: 2)),
                ),
              if (_error != null)
                Padding(
                  padding: const EdgeInsets.all(12),
                  child: Text(_error!, style: const TextStyle(color: AppColors.danger)),
                ),
              if (!_busy && _astrologers.isEmpty && _error == null)
                const Padding(
                  padding: EdgeInsets.all(24),
                  child: Center(
                    child: Text('अभी कोई सत्यापित ज्योतिषी सूची में नहीं है।'),
                  ),
                ),
              for (final raw in _astrologers)
                if (raw is Map<String, dynamic>)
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
    final rating = astrologer['avg_rating'];
    final reviews = astrologer['review_count'];
    final minFee = astrologer['min_fee_paise'];
    final specialties = (astrologer['specialties'] as List?) ?? [];

    return Card(
      child: InkWell(
        borderRadius: BorderRadius.circular(16),
        onTap: onTap,
        child: Padding(
          padding: const EdgeInsets.all(14),
          child: Row(
            children: [
              CircleAvatar(
                radius: 26,
                backgroundColor: AppColors.amber,
                child: Text(
                  (astrologer['display_name'] as String? ?? '?')[0],
                  style: const TextStyle(
                      fontSize: 20, fontWeight: FontWeight.w800, color: Colors.black),
                ),
              ),
              const SizedBox(width: 12),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(astrologer['display_name'] as String? ?? '',
                        style: const TextStyle(fontWeight: FontWeight.w800, fontSize: 15)),
                    const SizedBox(height: 2),
                    Text(
                      '${astrologer['experience_years'] ?? 0} वर्ष अनुभव'
                      '${specialties.isEmpty ? '' : ' • ${specialties.take(2).join(', ')}'}',
                      style: const TextStyle(
                          fontSize: 11, color: AppColors.textSecondary),
                    ),
                  ],
                ),
              ),
              Column(
                crossAxisAlignment: CrossAxisAlignment.end,
                children: [
                  if (rating != null)
                    Row(
                      mainAxisSize: MainAxisSize.min,
                      children: [
                        const Icon(Icons.star, color: AppColors.amber, size: 14),
                        Text('${(rating as num).toStringAsFixed(1)}'
                            '${(reviews as num? ?? 0) > 0 ? ' ($reviews)' : ''}',
                            style: const TextStyle(
                                fontSize: 12, fontWeight: FontWeight.w700)),
                      ],
                    ),
                  if (minFee != null)
                    Text('₹${((minFee as num) / 100).truncate()} से',
                        style: const TextStyle(
                            fontSize: 12, color: AppColors.amberSoft)),
                ],
              ),
            ],
          ),
        ),
      ),
    );
  }
}
