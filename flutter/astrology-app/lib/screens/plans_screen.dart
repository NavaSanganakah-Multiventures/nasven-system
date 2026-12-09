import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:url_launcher/url_launcher.dart';

import '../api/astrology_api.dart';
import '../providers/auth_provider.dart';
import '../theme/app_theme.dart';

/// Plans catalog with the current plan highlighted. Upgrades open
/// astrology.nasven.com/pricing in the browser (SSO session already active
/// there), keeping digital-subscription billing outside Google's 15% cut.
class PlansScreen extends ConsumerStatefulWidget {
  const PlansScreen({super.key});

  @override
  ConsumerState<PlansScreen> createState() => _PlansScreenState();
}

class _PlansScreenState extends ConsumerState<PlansScreen> {
  bool _busy = false;
  String? _error;
  List<dynamic>? _plans;
  String? _currentPlan;

  static const _pricingUrl = 'https://astrology.nasven.com/pricing';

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
      final results = await Future.wait([
        AstrologyApi.fetchPlans(),
        AstrologyApi.fetchProfile(),
      ]);
      setState(() {
        _plans = results[0] as List<dynamic>;
        _currentPlan =
            ((results[1] as Map)['user'] as Map)['plan'] as String?;
      });
    } catch (e) {
      setState(() => _error = e.toString());
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  Future<void> _upgrade() async {
    final uri = Uri.parse(_pricingUrl);
    if (await canLaunchUrl(uri)) {
      await launchUrl(uri, mode: LaunchMode.externalApplication);
    } else if (mounted) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('ब्राउज़र नहीं खुल सका। astrology.nasven.com/pricing खोलें।')),
      );
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(title: const Text('योजनाएँ')),
      body: SafeArea(
        child: RefreshIndicator(
          onRefresh: _load,
          child: ListView(
            padding: const EdgeInsets.all(16),
            children: [
              Card(
                child: Padding(
                  padding: const EdgeInsets.all(16),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      const Text('वर्तमान प्लान',
                          style: TextStyle(fontSize: 12, color: AppColors.textSecondary)),
                      const SizedBox(height: 4),
                      Text(
                        (_currentPlan ?? 'free').toUpperCase(),
                        style: const TextStyle(
                            fontSize: 26, fontWeight: FontWeight.w900, color: AppColors.amber),
                      ),
                    ],
                  ),
                ),
              ),
              const SizedBox(height: 12),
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
              if (_plans != null && !_busy)
                for (final raw in _plans!)
                  if (raw is Map<String, dynamic> && raw['purchasable'] == true)
                    _PlanCard(
                      plan: raw,
                      isCurrent: raw['name'] == _currentPlan,
                      onUpgrade: _upgrade,
                    ),
              const SizedBox(height: 16),
              const Card(
                child: Padding(
                  padding: EdgeInsets.all(14),
                  child: Text(
                    'अपग्रेड ब्राउज़र में सुरक्षित Razorpay चेकआउट से होता है '
                    '(astrology.nasven.com — आपका login वहीं चालू रहता है)। '
                    'पेमेंट के तुरंत बाद यहाँ रिफ्रेश करें।',
                    style: TextStyle(fontSize: 12, color: AppColors.textSecondary),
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

class _PlanCard extends StatelessWidget {
  const _PlanCard({required this.plan, required this.isCurrent, required this.onUpgrade});

  final Map<String, dynamic> plan;
  final bool isCurrent;
  final VoidCallback onUpgrade;

  @override
  Widget build(BuildContext context) {
    final name = (plan['name'] as String? ?? '').toUpperCase();
    final rupees =
        ((plan['amount_paise'] as num?) ?? 0) / 100;
    final period = plan['period'] as String?;
    final description = plan['description'] as String? ?? '';
    final dashboardLimit = plan['dashboard_limit'] as num? ?? 0;
    final apiLimit = plan['api_limit'] as num? ?? 0;

    return Padding(
      padding: const EdgeInsets.only(bottom: 12),
      child: Card(
        child: Padding(
          padding: const EdgeInsets.all(16),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Row(
                children: [
                  Expanded(
                    child: Text(name,
                        style: const TextStyle(
                            fontWeight: FontWeight.w900, fontSize: 18)),
                  ),
                  if (isCurrent)
                    Container(
                      padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
                      decoration: BoxDecoration(
                        color: AppColors.success,
                        borderRadius: BorderRadius.circular(999),
                      ),
                      child: const Text('वर्तमान',
                          style: TextStyle(
                              fontSize: 11, color: Colors.black, fontWeight: FontWeight.w800)),
                    ),
                ],
              ),
              const SizedBox(height: 4),
              Text(
                '₹${rupees.truncate()}${period == null ? '' : '/$period'}',
                style: const TextStyle(fontSize: 22, color: AppColors.amberSoft),
              ),
              const SizedBox(height: 8),
              Text(
                '$dashboardLimit गणनाएँ/माह • API $apiLimit',
                style: const TextStyle(fontSize: 12, color: AppColors.textSecondary),
              ),
              if (description.isNotEmpty)
                Padding(
                  padding: const EdgeInsets.only(top: 6),
                  child: Text(description,
                      style: const TextStyle(
                          fontSize: 12, color: AppColors.textSecondary)),
                ),
              const SizedBox(height: 12),
              if (!isCurrent)
                FilledButton(
                  onPressed: onUpgrade,
                  child: Text(name == 'PRO' ? 'Pro लें' : 'Acharya लें'),
                ),
            ],
          ),
        ),
      ),
    );
  }
}
