import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../providers/auth_provider.dart';
import '../theme/app_theme.dart';
import 'astrologer_detail_screen.dart';
import 'astrologers_screen.dart';
import 'dasha_screen.dart';
import 'kundli_screen.dart';
import 'matchmaking_screen.dart';
import 'my_appointments_screen.dart';
import 'panchang_screen.dart';
import 'plans_screen.dart';

/// Dashboard: greeting, plan badge, quota meter and the tool catalog grid.
class HomeScreen extends ConsumerWidget {
  const HomeScreen({super.key});

  static const _tools = [
    ('कुंडली', 'जन्मपत्रिका व लग्न', Icons.auto_awesome, true),
    ('पंचांग', 'दैनिक पंचांग व चौघड़िया', Icons.calendar_month, true),
    ('कुंडली मिलान', '36 गुण व मंगल दोष', Icons.favorite, true),
    ('दशा कैलकुलेटर', 'विम्शोत्तरी महादशा', Icons.timelapse, true),
    ('योग व दोष', 'राजयोग, कालसर्प, मंगल', Icons.workspace_premium, false),
    ('KP ज्योतिष', 'सब-लॉर्ड व सिग्निफिकेटर', Icons.grid_goldenratio, false),
    ('गहरी रिपोर्ट', 'PDF विश्लेषण', Icons.picture_as_pdf, false),
    ('ज्योतिषी से परामर्श', 'बुकिंग व स्लॉट', Icons.support_agent, true),
  ];

  void _openTool(BuildContext context, String title, bool enabled) {
    if (!enabled) {
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text('$title — अगले चरण में सक्रिय होगा 🚀')),
      );
      return;
    }
    final Widget screen;
    switch (title) {
      case 'कुंडली':
        screen = const KundliScreen();
        break;
      case 'पंचांग':
        screen = const PanchangScreen();
        break;
      case 'कुंडली मिलान':
        screen = const MatchmakingScreen();
        break;
      case 'दशा कैलकुलेटर':
        screen = const DashaScreen();
        break;
      case 'ज्योतिषी से परामर्श':
        screen = const AstrologersScreen();
        break;
      default:
        screen = const KundliScreen();
    }
    Navigator.of(context).push(MaterialPageRoute(builder: (_) => screen));
  }

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final profile = ref.watch(profileProvider);
    final auth = ref.watch(authProvider);

    return Scaffold(
      appBar: AppBar(
        title: const Text('🕉️ NASVEN Jyotish'),
        actions: [
          IconButton(
            tooltip: 'मेरे अपॉइंटमेंट',
            icon: const Icon(Icons.event_available),
            onPressed: () => Navigator.of(context).push(
              MaterialPageRoute(builder: (_) => const MyAppointmentsScreen()),
            ),
          ),
          IconButton(
            tooltip: 'लॉगआउट',
            icon: const Icon(Icons.logout),
            onPressed: () => ref.read(authProvider.notifier).logout(),
          ),
        ],
      ),
      body: SafeArea(
        child: ListView(
          padding: const EdgeInsets.all(16),
          children: [
            Text(
              'नमस्ते${auth.email != null ? ', ${auth.email}' : ''} 🙏',
              style: Theme.of(context).textTheme.titleLarge,
            ),
            const SizedBox(height: 14),
            profile.when(
              loading: () => const Card(
                child: Padding(
                  padding: EdgeInsets.all(24),
                  child: Center(child: CircularProgressIndicator(strokeWidth: 2)),
                ),
              ),
              error: (e, _) => Card(
                child: Padding(
                  padding: const EdgeInsets.all(16),
                  child: Text('प्रोफ़ाइल लोड नहीं हुई: $e',
                      style: const TextStyle(color: AppColors.danger)),
                ),
              ),
              data: (data) => _ProfileCard(data: data),
            ),
            const SizedBox(height: 18),
            Align(
              alignment: Alignment.centerRight,
              child: TextButton.icon(
                icon: const Icon(Icons.workspace_premium, size: 16),
                label: const Text('योजनाएँ देखें'),
                onPressed: () => Navigator.of(context).push(
                  MaterialPageRoute(builder: (_) => const PlansScreen()),
                ),
              ),
            ),
            Text('सभी उपकरण', style: Theme.of(context).textTheme.titleMedium),
            const SizedBox(height: 10),
            GridView.count(
              crossAxisCount: 2,
              shrinkWrap: true,
              physics: const NeverScrollableScrollPhysics(),
              mainAxisSpacing: 12,
              crossAxisSpacing: 12,
              childAspectRatio: 1.5,
              children: [
                for (final tool in _tools)
                  _ToolCard(
                    title: tool.$1,
                    subtitle: tool.$2,
                    icon: tool.$3,
                    enabled: tool.$4,
                    onTap: () => _openTool(context, tool.$1, tool.$4),
                  ),
              ],
            ),
            const SizedBox(height: 12),
            const Center(
              child: Text(
                'योग, KP, रिपोर्ट व परामर्श — अगले चरणों में 🚀',
                style: TextStyle(fontSize: 12, color: AppColors.textSecondary),
              ),
            ),
          ],
        ),
      ),
    );
  }
}

class _ProfileCard extends StatelessWidget {
  const _ProfileCard({required this.data});

  final Map<String, dynamic> data;

  @override
  Widget build(BuildContext context) {
    final user = (data['user'] as Map<String, dynamic>?) ?? const {};
    final limits = (data['limits'] as Map<String, dynamic>?) ?? const {};
    final usage = (data['usage'] as Map<String, dynamic>?) ?? const {};

    final plan = (user['plan'] as String?) ?? 'free';
    final planLimit = (limits['dashboard'] as num?) ?? 100;
    final used = (usage['dashboard_calls'] as num?) ?? 0;
    final remaining = (planLimit - used).clamp(0, planLimit).toInt();
    final progress = planLimit == 0 ? 0.0 : used / planLimit;

    return Card(
      child: Padding(
        padding: const EdgeInsets.all(16),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Row(
              children: [
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(user['name'] as String? ?? '',
                          style: Theme.of(context).textTheme.titleMedium),
                      Text(user['email'] as String? ?? '',
                          style: const TextStyle(
                              fontSize: 12, color: AppColors.textSecondary)),
                    ],
                  ),
                ),
                Container(
                  padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 6),
                  decoration: BoxDecoration(
                    color: AppColors.amber,
                    borderRadius: BorderRadius.circular(999),
                  ),
                  child: Text(
                    plan.toUpperCase(),
                    style: const TextStyle(
                        fontWeight: FontWeight.w800, fontSize: 12, color: Colors.black),
                  ),
                ),
              ],
            ),
            const SizedBox(height: 14),
            Text('इस माह की शेष गणनाएँ: $remaining / ${planLimit.toInt()}',
                style: const TextStyle(fontSize: 13)),
            const SizedBox(height: 8),
            ClipRRect(
              borderRadius: BorderRadius.circular(999),
              child: LinearProgressIndicator(
                value: progress.clamp(0.0, 1.0).toDouble(),
                minHeight: 8,
                backgroundColor: AppColors.surfaceRaised,
                color: progress > 0.9 ? AppColors.danger : AppColors.amber,
              ),
            ),
          ],
        ),
      ),
    );
  }
}

class _ToolCard extends StatelessWidget {
  const _ToolCard({
    required this.title,
    required this.subtitle,
    required this.icon,
    this.enabled = true,
    this.onTap,
  });

  final String title;
  final String subtitle;
  final IconData icon;
  final bool enabled;
  final VoidCallback? onTap;

  @override
  Widget build(BuildContext context) {
    return Card(
      child: InkWell(
        borderRadius: BorderRadius.circular(16),
        onTap: onTap,
        child: Opacity(
          opacity: enabled ? 1.0 : 0.5,
          child: Padding(
            padding: const EdgeInsets.all(14),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Icon(icon, color: AppColors.amber, size: 28),
                const Spacer(),
                Text(title,
                    style:
                        const TextStyle(fontWeight: FontWeight.w700, fontSize: 14)),
                const SizedBox(height: 4),
                Text(subtitle,
                    style: const TextStyle(
                        fontSize: 11, color: AppColors.textSecondary)),
              ],
            ),
          ),
        ),
      ),
    );
  }
}
