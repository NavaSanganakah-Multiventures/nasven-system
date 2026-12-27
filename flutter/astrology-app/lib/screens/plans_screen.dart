import 'package:flutter/material.dart';
import 'package:url_launcher/url_launcher.dart';

import '../api/astrology_api.dart';
import '../theme/app_theme.dart';
import '../utils/money.dart';

/// Plans catalog with the current plan highlighted. Upgrades open
/// astrology.nasven.com/pricing in the browser (SSO session already active
/// there), keeping digital-subscription billing outside Google's 15% cut.
class PlansScreen extends StatefulWidget {
  const PlansScreen({super.key});

  @override
  State<PlansScreen> createState() => _PlansScreenState();
}

class _PlansScreenState extends State<PlansScreen> {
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
      if (!mounted) return;
      final profile = results[1] as Map?;
      final user = profile?['user'] as Map?;
      setState(() {
        _plans = results[0] as List<dynamic>;
        _currentPlan = user?['plan'] as String?;
      });
    } catch (e) {
      if (mounted) setState(() => _error = e.toString());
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
        const SnackBar(
          content: Text('ब्राउज़र नहीं खुल सका। astrology.nasven.com/pricing खोलें।'),
        ),
      );
    }
  }

  @override
  Widget build(BuildContext context) {
    final current = (_currentPlan ?? 'free').toUpperCase();
    return Scaffold(
      appBar: AppBar(title: const Text('योजनाएँ')),
      body: SafeArea(
        child: RefreshIndicator(
          onRefresh: _load,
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
                        Icons.workspace_premium_outlined,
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
                            'वर्तमान प्लान',
                            style: TextStyle(fontSize: 12, color: AppColors.textSecondary),
                          ),
                          const SizedBox(height: 2),
                          Text(
                            current,
                            style: const TextStyle(
                              fontSize: 24,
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
              if (_busy)
                const Padding(
                  padding: EdgeInsets.all(28),
                  child: Center(child: CircularProgressIndicator(strokeWidth: 2)),
                ),
              if (_error != null)
                Container(
                  margin: const EdgeInsets.only(bottom: 12),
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
              if (_plans != null && !_busy)
                for (final raw in _plans!)
                  if (raw is Map<String, dynamic> && raw['purchasable'] == true)
                    _PlanCard(
                      plan: raw,
                      isCurrent: raw['name'] == _currentPlan,
                      onUpgrade: _upgrade,
                    ),
              const SizedBox(height: 8),
              Container(
                padding: const EdgeInsets.all(14),
                decoration: BoxDecoration(
                  color: AppColors.surface,
                  borderRadius: BorderRadius.circular(16),
                  border: Border.all(color: AppColors.border),
                ),
                child: const Row(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Icon(Icons.shield_outlined, size: 18, color: AppColors.textSecondary),
                    SizedBox(width: 10),
                    Expanded(
                      child: Text(
                        'अपग्रेड ब्राउज़र में सुरक्षित चेकआउट से होता है (astrology.nasven.com — आपका लॉगिन वहीं चालू रहता है)। पेमेंट के तुरंत बाद यहाँ खींचकर रिफ्रेश करें।',
                        style: TextStyle(fontSize: 12, height: 1.4, color: AppColors.textSecondary),
                      ),
                    ),
                  ],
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
  const _PlanCard({
    required this.plan,
    required this.isCurrent,
    required this.onUpgrade,
  });

  final Map<String, dynamic> plan;
  final bool isCurrent;
  final VoidCallback onUpgrade;

  String _periodLabel(String? period) {
    switch ((period ?? '').toLowerCase()) {
      case 'monthly':
        return '/माह';
      case 'yearly':
      case 'annual':
        return '/वर्ष';
      default:
        return period == null || period.isEmpty ? '' : '/$period';
    }
  }

  @override
  Widget build(BuildContext context) {
    final name = (plan['name'] as String? ?? '').toUpperCase();
    final isPro = name == 'PRO';
    final feeText = formatRupeesFromPaise(asNum(plan['amount_paise']));
    final period = _periodLabel(plan['period'] as String?);
    final description = (plan['description'] as String? ?? '').trim();
    final dashboardLimit = asNum(plan['dashboard_limit']);
    final apiLimit = asNum(plan['api_limit']);
    final ctaLabel = name == 'PRO'
        ? 'Pro चुनें'
        : name == 'ACHARYA'
            ? 'Acharya चुनें'
            : 'प्लान चुनें';

    return Container(
      margin: const EdgeInsets.only(bottom: 12),
      padding: const EdgeInsets.all(16),
      decoration: BoxDecoration(
        color: AppColors.surface,
        borderRadius: BorderRadius.circular(20),
        border: Border.all(
          color: isCurrent
              ? AppColors.success.withValues(alpha: 0.55)
              : isPro
                  ? AppColors.amber.withValues(alpha: 0.45)
                  : AppColors.border,
          width: isPro || isCurrent ? 1.3 : 1,
        ),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              Expanded(
                child: Text(
                  name,
                  style: const TextStyle(fontWeight: FontWeight.w900, fontSize: 18),
                ),
              ),
              if (isCurrent)
                Container(
                  padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
                  decoration: BoxDecoration(
                    color: AppColors.success.withValues(alpha: 0.16),
                    borderRadius: BorderRadius.circular(999),
                    border: Border.all(color: AppColors.success.withValues(alpha: 0.55)),
                  ),
                  child: const Text(
                    'वर्तमान',
                    style: TextStyle(
                      fontSize: 11,
                      color: AppColors.success,
                      fontWeight: FontWeight.w700,
                    ),
                  ),
                )
              else if (isPro)
                Container(
                  padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
                  decoration: BoxDecoration(
                    color: AppColors.amberTint,
                    borderRadius: BorderRadius.circular(999),
                  ),
                  child: const Text(
                    'लोकप्रिय',
                    style: TextStyle(
                      fontSize: 11,
                      color: AppColors.amberSoft,
                      fontWeight: FontWeight.w700,
                    ),
                  ),
                ),
            ],
          ),
          const SizedBox(height: 6),
          Text(
            '₹$feeText$period',
            style: const TextStyle(
              fontSize: 24,
              fontWeight: FontWeight.w800,
              color: AppColors.amberSoft,
            ),
          ),
          const SizedBox(height: 10),
          _FeatureLine(text: '$dashboardLimit डैशबोर्ड गणनाएँ प्रति माह'),
          const SizedBox(height: 4),
          _FeatureLine(text: '$apiLimit API अनुरोध प्रति माह'),
          if (description.isNotEmpty) ...[
            const SizedBox(height: 8),
            Text(
              description,
              style: const TextStyle(fontSize: 12, color: AppColors.textSecondary, height: 1.4),
            ),
          ],
          if (!isCurrent) ...[
            const SizedBox(height: 14),
            FilledButton(
              onPressed: onUpgrade,
              child: Text(ctaLabel),
            ),
          ],
        ],
      ),
    );
  }
}

class _FeatureLine extends StatelessWidget {
  const _FeatureLine({required this.text});

  final String text;

  @override
  Widget build(BuildContext context) {
    return Row(
      children: [
        const Icon(Icons.check_circle_outline, size: 15, color: AppColors.success),
        const SizedBox(width: 7),
        Expanded(
          child: Text(
            text,
            style: const TextStyle(fontSize: 12.5, color: AppColors.textPrimary),
          ),
        ),
      ],
    );
  }
}
