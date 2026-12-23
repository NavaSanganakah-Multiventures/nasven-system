import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../providers/auth_provider.dart';
import '../theme/app_theme.dart';
import 'astrologers_screen.dart';
import 'calc_tool_screen.dart';
import 'dasha_screen.dart';
import 'kundli_screen.dart';
import 'matchmaking_screen.dart';
import 'my_appointments_screen.dart';
import 'notifications_screen.dart';
import 'numerology_screen.dart';
import 'panchang_screen.dart';
import 'paya_rashi_screen.dart';
import 'plans_screen.dart';
import 'report_screen.dart';

import '../api/endpoints.dart';
import '../api/notifications_api.dart';

/// Dashboard: greeting, plan badge, quota meter and the tool catalog grid.
class HomeScreen extends ConsumerWidget {
  const HomeScreen({super.key});

  static const _tools = [
    ('कुंडली', 'जन्मपत्रिका व लग्न', Icons.auto_awesome, true),
    ('पंचांग', 'पंचांग व चौघड़िया', Icons.calendar_month, true),
    ('कुंडली मिलान', '36 गुण व मंगल दोष', Icons.favorite, true),
    ('दशा कैलकुलेटर', 'विम्शोत्तरी महादशा', Icons.timelapse, true),
    ('योग', 'राजयोग व महापुरुष योग', Icons.workspace_premium, true),
    ('पाया / राशि', 'पाया, राशि-नक्षत्र व दोष', Icons.warning_amber, true),
    ('अष्टकवर्ग', '337 बिंदु व BAV', Icons.bar_chart, true),
    ('साढ़े साती', 'शनि दशा व ढैया', Icons.dark_mode, true),
    ('गोचर', 'वर्तमान ग्रह स्थिति', Icons.public, true),
    ('वर्ग कुंडली', 'नवमांश व षोडशवर्ग', Icons.grid_view, true),
    ('अंक ज्योतिष', 'मूलांक व भाग्यांक', Icons.pin, true),
    ('वर्षफल', 'वार्षिक फलित', Icons.cake, true),
    ('षड्बल', 'षोडश बल विश्लेषण', Icons.fitness_center, true),
    ('भाव चलित', 'चलित चक्र', Icons.flip_camera_android, true),
    ('जैमिनी', 'चर कारक व आरूढ़', Icons.psychology, true),
    ('KP ज्योतिष', 'सब-लॉर्ड वग़ैरह', Icons.grid_goldenratio, true),
    ('लाल किताब', 'लाल किताब फल', Icons.menu_book, true),
    ('प्रश्न कुंडली', 'प्रश्न आधारित उत्तर', Icons.help, true),
    ('संक्रांति', 'सूर्य संक्रमण', Icons.sunny, true),
    ('विवाह मुहूर्त', 'शुभ विवाह तिथियाँ', Icons.heart_broken, true),
    ('जन्म समय सुधार', 'रिवर्स इंजन', Icons.build, true),
    ('गहरी रिपोर्ट', 'PDF विश्लेषण', Icons.picture_as_pdf, true),
    ('मेरे परामर्श', 'बुकिंग स्थिति व समीक्षा', Icons.event_note, true),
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
      case 'मेरे परामर्श':
        screen = const MyAppointmentsScreen();
        break;
      case 'गहरी रिपोर्ट':
        screen = const ReportScreen();
        break;
      case 'अष्टकवर्ग':
        screen = const AshtakvargaScreen();
        break;
      case 'अंक ज्योतिष':
        screen = const NumerologyScreen();
        break;
      case 'योग':
        screen = const CalcToolScreen(title: 'योग', path: Endpoints.yogas);
        break;
      case 'पाया / राशि':
        screen = const PayaRashiScreen();
        break;
      case 'साढ़े साती':
        screen = const CalcToolScreen(title: 'साढ़े साती', path: Endpoints.sadesati);
        break;
      case 'गोचर':
        screen = const CalcToolScreen(title: 'गोचर', path: Endpoints.gochar);
        break;
      case 'वर्ग कुंडली':
        screen = const CalcToolScreen(title: 'वर्ग कुंडली', path: Endpoints.varga);
        break;
      case 'वर्षफल':
        screen = const CalcToolScreen(title: 'वर्षफल', path: Endpoints.varshphal);
        break;
      case 'षड्बल':
        screen = const CalcToolScreen(title: 'षड्बल', path: Endpoints.shadbala);
        break;
      case 'भाव चलित':
        screen = const CalcToolScreen(title: 'भाव चलित', path: Endpoints.bhavachalit);
        break;
      case 'जैमिनी':
        screen = const CalcToolScreen(title: 'जैमिनी', path: Endpoints.jaimini);
        break;
      case 'KP ज्योतिष':
        screen = const CalcToolScreen(title: 'KP ज्योतिष', path: Endpoints.kp);
        break;
      case 'लाल किताब':
        screen = const CalcToolScreen(title: 'लाल किताब', path: Endpoints.lalkitab);
        break;
      case 'प्रश्न कुंडली':
        screen = const CalcToolScreen(title: 'प्रश्न कुंडली', path: Endpoints.prashna);
        break;
      case 'संक्रांति':
        screen = const CalcToolScreen(title: 'संक्रांति', path: Endpoints.sankranti);
        break;
      case 'विवाह मुहूर्त':
        screen = const CalcToolScreen(title: 'विवाह मुहूर्त', path: Endpoints.vivahMuhurat);
        break;
      case 'जन्म समय सुधार':
        screen = const CalcToolScreen(title: 'जन्म समय सुधार', path: Endpoints.reverse);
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
          FutureBuilder<int>(
            future: NotificationsApi.fetchUnreadCount(),
            builder: (context, snap) {
              final unread = snap.data ?? 0;
              return IconButton(
                tooltip: 'सूचनाएँ',
                icon: Badge(
                  isLabelVisible: unread > 0,
                  label: Text(unread > 9 ? '9+' : '$unread'),
                  child: const Icon(Icons.notifications_outlined),
                ),
                onPressed: () => Navigator.of(context).push(
                  MaterialPageRoute(
                      builder: (_) => const NotificationsScreen()),
                ),
              );
            },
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
