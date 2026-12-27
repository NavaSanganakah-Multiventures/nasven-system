import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../api/endpoints.dart';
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

enum _ToolCategory { all, core, analysis, muhurat, advanced, consult }

class _ToolItem {
  const _ToolItem(this.title, this.subtitle, this.icon, this.category);
  final String title;
  final String subtitle;
  final IconData icon;
  final _ToolCategory category;
}

/// Executive dark-space home dashboard with tradition selector (Drik / Graha
/// Laghava), cached unread badge, live search, categories, and compact cards.
class HomeScreen extends ConsumerStatefulWidget {
  const HomeScreen({super.key});

  @override
  ConsumerState<HomeScreen> createState() => _HomeScreenState();
}

class _HomeScreenState extends ConsumerState<HomeScreen> {
  static const _categories = <(_ToolCategory, String)>[
    (_ToolCategory.all, 'सभी'),
    (_ToolCategory.core, 'मुख्य'),
    (_ToolCategory.analysis, 'विश्लेषण'),
    (_ToolCategory.muhurat, 'पंचांग व मुहूर्त'),
    (_ToolCategory.advanced, 'उन्नत पद्धतियाँ'),
    (_ToolCategory.consult, 'परामर्श'),
  ];

  static const _tools = <_ToolItem>[
    _ToolItem('कुंडली', 'जन्मपत्रिका व लग्न', Icons.auto_awesome, _ToolCategory.core),
    _ToolItem('पंचांग', 'तिथि, नक्षत्र व चौघड़िया', Icons.calendar_month, _ToolCategory.muhurat),
    _ToolItem('कुंडली मिलान', '36 गुण व मंगल दोष', Icons.favorite_outline, _ToolCategory.core),
    _ToolItem('दशा कैलकुलेटर', 'विम्शोत्तरी महादशा', Icons.timelapse, _ToolCategory.core),
    _ToolItem('योग', 'राजयोग व महापुरुष योग', Icons.workspace_premium_outlined, _ToolCategory.analysis),
    _ToolItem('पाया / राशि', 'पाया, राशि-नक्षत्र व दोष', Icons.warning_amber_rounded, _ToolCategory.analysis),
    _ToolItem('अष्टकवर्ग', '337 बिंदु व BAV', Icons.bar_chart_rounded, _ToolCategory.analysis),
    _ToolItem('साढ़े साती', 'शनि दशा व ढैया', Icons.dark_mode_outlined, _ToolCategory.analysis),
    _ToolItem('गोचर', 'वर्तमान ग्रह स्थिति', Icons.public, _ToolCategory.analysis),
    _ToolItem('वर्ग कुंडली', 'नवमांश व षोडशवर्ग', Icons.grid_view_rounded, _ToolCategory.core),
    _ToolItem('अंक ज्योतिष', 'मूलांक व भाग्यांक', Icons.pin_outlined, _ToolCategory.analysis),
    _ToolItem('वर्षफल', 'वार्षिक ताजिक फलित', Icons.cake_outlined, _ToolCategory.analysis),
    _ToolItem('षड्बल', 'षोडश बल विश्लेषण', Icons.analytics_outlined, _ToolCategory.advanced),
    _ToolItem('भाव चलित', 'चलित चक्र', Icons.flip_camera_android_outlined, _ToolCategory.advanced),
    _ToolItem('जैमिनी', 'चर कारक व आरूढ़', Icons.psychology_outlined, _ToolCategory.advanced),
    _ToolItem('KP ज्योतिष', 'सब-लॉर्ड पद्धति', Icons.grid_goldenratio, _ToolCategory.advanced),
    _ToolItem('लाल किताब', 'लाल किताब फल व उपाय', Icons.menu_book_outlined, _ToolCategory.advanced),
    _ToolItem('प्रश्न कुंडली', 'प्रश्न आधारित उत्तर', Icons.help_outline_rounded, _ToolCategory.advanced),
    _ToolItem('संक्रांति', 'सूर्य संक्रमण', Icons.wb_sunny_outlined, _ToolCategory.muhurat),
    _ToolItem('विवाह मुहूर्त', 'शुभ विवाह तिथियाँ', Icons.celebration_outlined, _ToolCategory.muhurat),
    _ToolItem('जन्म समय सुधार', 'रिवर्स इंजन', Icons.build_outlined, _ToolCategory.advanced),
    _ToolItem('गहरी रिपोर्ट', 'PDF विश्लेषण', Icons.picture_as_pdf_outlined, _ToolCategory.core),
    _ToolItem('मेरे परामर्श', 'बुकिंग स्थिति व समीक्षा', Icons.event_note_outlined, _ToolCategory.consult),
    _ToolItem('ज्योतिषी से परामर्श', 'बुकिंग व स्लॉट', Icons.support_agent, _ToolCategory.consult),
  ];

  final _searchCtrl = TextEditingController();
  _ToolCategory _selectedCategory = _ToolCategory.all;
  String _query = '';

  @override
  void dispose() {
    _searchCtrl.dispose();
    super.dispose();
  }

  void _openTool(String title) {
    final Widget screen = switch (title) {
      'कुंडली' => const KundliScreen(),
      'पंचांग' => const PanchangScreen(),
      'कुंडली मिलान' => const MatchmakingScreen(),
      'दशा कैलकुलेटर' => const DashaScreen(),
      'ज्योतिषी से परामर्श' => const AstrologersScreen(),
      'मेरे परामर्श' => const MyAppointmentsScreen(),
      'गहरी रिपोर्ट' => const ReportScreen(),
      'अष्टकवर्ग' => const AshtakvargaScreen(),
      'अंक ज्योतिष' => const NumerologyScreen(),
      'योग' => const CalcToolScreen(title: 'योग', path: Endpoints.yogas),
      'पाया / राशि' => const PayaRashiScreen(),
      'साढ़े साती' => const CalcToolScreen(title: 'साढ़े साती', path: Endpoints.sadesati),
      'गोचर' => const CalcToolScreen(title: 'गोचर', path: Endpoints.gochar),
      'वर्ग कुंडली' => const CalcToolScreen(title: 'वर्ग कुंडली', path: Endpoints.varga),
      'वर्षफल' => const CalcToolScreen(title: 'वर्षफल', path: Endpoints.varshphal),
      'षड्बल' => const CalcToolScreen(title: 'षड्बल', path: Endpoints.shadbala),
      'भाव चलित' => const CalcToolScreen(title: 'भाव चलित', path: Endpoints.bhavachalit),
      'जैमिनी' => const CalcToolScreen(title: 'जैमिनी', path: Endpoints.jaimini),
      'KP ज्योतिष' => const CalcToolScreen(title: 'KP ज्योतिष', path: Endpoints.kp),
      'लाल किताब' => const CalcToolScreen(title: 'लाल किताब', path: Endpoints.lalkitab),
      'प्रश्न कुंडली' => const CalcToolScreen(title: 'प्रश्न कुंडली', path: Endpoints.prashna),
      'संक्रांति' => const CalcToolScreen(title: 'संक्रांति', path: Endpoints.sankranti),
      'विवाह मुहूर्त' => const CalcToolScreen(title: 'विवाह मुहूर्त', path: Endpoints.vivahMuhurat),
      'जन्म समय सुधार' => const CalcToolScreen(title: 'जन्म समय सुधार', path: Endpoints.reverse),
      _ => const KundliScreen(),
    };
    Navigator.of(context).push(MaterialPageRoute(builder: (_) => screen));
  }

  Future<void> _confirmLogout() async {
    final yes = await showDialog<bool>(
      context: context,
      builder: (ctx) => AlertDialog(
        backgroundColor: AppColors.surfaceRaised,
        title: const Text('लॉगआउट करें?'),
        content: const Text('आप सुरक्षित रूप से अपने खाते से बाहर निकल जाएंगे।'),
        actions: [
          TextButton(onPressed: () => Navigator.pop(ctx, false), child: const Text('रद्द करें')),
          FilledButton(
            style: FilledButton.styleFrom(minimumSize: const Size(96, 42)),
            onPressed: () => Navigator.pop(ctx, true),
            child: const Text('लॉगआउट'),
          ),
        ],
      ),
    );
    if (yes == true && mounted) {
      await ref.read(authProvider.notifier).logout();
    }
  }

  List<_ToolItem> get _filteredTools {
    final q = _query.trim().toLowerCase();
    return _tools.where((t) {
      final matchesCat = _selectedCategory == _ToolCategory.all || t.category == _selectedCategory;
      final matchesQuery = q.isEmpty ||
          t.title.toLowerCase().contains(q) ||
          t.subtitle.toLowerCase().contains(q);
      return matchesCat && matchesQuery;
    }).toList();
  }

  @override
  Widget build(BuildContext context) {
    final profile = ref.watch(profileProvider);
    final unread = ref.watch(unreadNotificationsProvider).valueOrNull ?? 0;
    final tradition = ref.watch(calculationTraditionProvider);
    final filtered = _filteredTools;

    return Scaffold(
      appBar: AppBar(
        titleSpacing: 16,
        title: Row(
          children: [
            Container(
              width: 34,
              height: 34,
              decoration: BoxDecoration(
                color: AppColors.amberTint,
                borderRadius: BorderRadius.circular(10),
                border: Border.all(color: AppColors.amber.withValues(alpha: 0.45)),
              ),
              child: const Icon(Icons.auto_awesome, color: AppColors.amber, size: 18),
            ),
            const SizedBox(width: 10),
            const Text('NASVEN Jyotish'),
          ],
        ),
        actions: [
          IconButton(
            tooltip: 'सूचनाएँ',
            icon: Badge(
              isLabelVisible: unread > 0,
              label: Text(unread > 9 ? '9+' : '$unread'),
              child: const Icon(Icons.notifications_outlined),
            ),
            onPressed: () async {
              await Navigator.of(context).push(
                MaterialPageRoute(builder: (_) => const NotificationsScreen()),
              );
              ref.invalidate(unreadNotificationsProvider);
            },
          ),
          IconButton(
            tooltip: 'लॉगआउट',
            icon: const Icon(Icons.logout_rounded),
            onPressed: _confirmLogout,
          ),
          const SizedBox(width: 4),
        ],
      ),
      body: SafeArea(
        child: ListView(
          padding: const EdgeInsets.fromLTRB(16, 8, 16, 24),
          children: [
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
              data: (data) => _ProfileCard(
                data: data,
                onPlansTap: () => Navigator.of(context).push(
                  MaterialPageRoute(builder: (_) => const PlansScreen()),
                ),
              ),
            ),
            const SizedBox(height: 16),
            _TraditionCard(
              selected: tradition,
              onSelect: (t) => ref.read(calculationTraditionProvider.notifier).select(t),
            ),
            const SizedBox(height: 18),
            TextField(
              controller: _searchCtrl,
              onChanged: (v) => setState(() => _query = v),
              decoration: InputDecoration(
                hintText: 'कुंडली, पंचांग, दशा, KP खोजें...',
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
            const SizedBox(height: 12),
            SizedBox(
              height: 38,
              child: ListView.separated(
                scrollDirection: Axis.horizontal,
                itemCount: _categories.length,
                separatorBuilder: (_, __) => const SizedBox(width: 8),
                itemBuilder: (context, idx) {
                  final (cat, label) = _categories[idx];
                  final selected = _selectedCategory == cat;
                  return ChoiceChip(
                    label: Text(label),
                    selected: selected,
                    showCheckmark: false,
                    labelStyle: TextStyle(
                      fontFamily: 'Nirmala',
                      fontFamilyFallback: const ['Roboto', 'sans-serif'],
                      fontSize: 12,
                      fontWeight: selected ? FontWeight.w700 : FontWeight.w500,
                      color: selected ? Colors.black : AppColors.textSecondary,
                    ),
                    selectedColor: AppColors.amber,
                    backgroundColor: AppColors.surface,
                    side: BorderSide(
                      color: selected ? AppColors.amber : AppColors.border,
                    ),
                    onSelected: (_) => setState(() => _selectedCategory = cat),
                  );
                },
              ),
            ),
            const SizedBox(height: 16),
            Row(
              children: [
                Text('ज्योतिष उपकरण', style: Theme.of(context).textTheme.titleMedium),
                const SizedBox(width: 8),
                Text(
                  '(${filtered.length})',
                  style: const TextStyle(color: AppColors.textMuted, fontSize: 13),
                ),
              ],
            ),
            const SizedBox(height: 10),
            if (filtered.isEmpty)
              const Card(
                child: Padding(
                  padding: EdgeInsets.all(24),
                  child: Center(
                    child: Text(
                      'इस खोज के अनुसार कोई उपकरण नहीं मिला।',
                      style: TextStyle(color: AppColors.textSecondary),
                    ),
                  ),
                ),
              )
            else
              GridView.builder(
                shrinkWrap: true,
                physics: const NeverScrollableScrollPhysics(),
                gridDelegate: SliverGridDelegateWithMaxCrossAxisExtent(
                  maxCrossAxisExtent: 280,
                  mainAxisSpacing: 10,
                  crossAxisSpacing: 10,
                  mainAxisExtent: 76 + (MediaQuery.textScalerOf(context).scale(1.0).clamp(1.0, 2.0) - 1.0) * 44,
                ),
                itemCount: filtered.length,
                itemBuilder: (context, idx) {
                  final tool = filtered[idx];
                  return _ToolCard(
                    title: tool.title,
                    subtitle: tool.subtitle,
                    icon: tool.icon,
                    onTap: () => _openTool(tool.title),
                  );
                },
              ),
          ],
        ),
      ),
    );
  }
}

class _TraditionCard extends StatelessWidget {
  const _TraditionCard({required this.selected, required this.onSelect});

  final CalculationTradition selected;
  final ValueChanged<CalculationTradition> onSelect;

  @override
  Widget build(BuildContext context) {
    final isGraha = selected == CalculationTradition.grahalaghava;
    return Container(
      padding: const EdgeInsets.all(14),
      decoration: BoxDecoration(
        color: AppColors.surface,
        borderRadius: BorderRadius.circular(18),
        border: Border.all(color: AppColors.border),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              const Icon(Icons.layers_outlined, size: 17, color: AppColors.amber),
              const SizedBox(width: 6),
              const Expanded(
                child: Text(
                  'गणना पद्धति (Tradition)',
                  style: TextStyle(fontSize: 13, fontWeight: FontWeight.w700),
                ),
              ),
              Container(
                padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 3),
                decoration: BoxDecoration(
                  color: isGraha
                      ? AppColors.amberTint
                      : AppColors.success.withValues(alpha: 0.16),
                  borderRadius: BorderRadius.circular(999),
                ),
                child: Text(
                  isGraha ? 'सिंक जारी' : 'सक्रिय',
                  style: TextStyle(
                    fontSize: 10,
                    fontWeight: FontWeight.w700,
                    color: isGraha ? AppColors.amberSoft : AppColors.success,
                  ),
                ),
              ),
            ],
          ),
          const SizedBox(height: 10),
          SegmentedButton<CalculationTradition>(
            segments: const [
              ButtonSegment(
                value: CalculationTradition.drik,
                label: Text('दृक (Lahiri)'),
                icon: Icon(Icons.public, size: 16),
              ),
              ButtonSegment(
                value: CalculationTradition.grahalaghava,
                label: Text('ग्रहलाघव'),
                icon: Icon(Icons.menu_book_outlined, size: 16),
              ),
            ],
            selected: {selected},
            showSelectedIcon: false,
            style: ButtonStyle(
              backgroundColor: WidgetStateProperty.resolveWith((states) =>
                  states.contains(WidgetState.selected)
                      ? AppColors.amberTint
                      : AppColors.surfaceRaised),
              foregroundColor: WidgetStateProperty.resolveWith((states) =>
                  states.contains(WidgetState.selected)
                      ? AppColors.amberSoft
                      : AppColors.textSecondary),
              side: WidgetStateProperty.resolveWith((states) => BorderSide(
                  color: states.contains(WidgetState.selected)
                      ? AppColors.amber
                      : AppColors.border)),
            ),
            onSelectionChanged: (set) => onSelect(set.first),
          ),
          const SizedBox(height: 8),
          Text(
            isGraha
                ? 'आपकी प्राथमिकता सहेज ली गई है। शुद्ध ग्रहलाघव इंजन (16 अधिकार / 67 सूत्र) nasven-astrology में अलग सुरक्षित है; पूर्ण Gregorian API जुड़ते ही सभी स्क्रीन यहाँ ग्रहलाघव परिणाम दिखाएँगी (अभी गणनाएँ दृक से चल रही हैं)।'
                : 'अभी सभी कुंडली, पंचांग व दशा गणनाएँ nasven-astrology के केंद्रीय दृक (Lahiri) डेटा पैक से चल रही हैं।',
            style: const TextStyle(fontSize: 11.5, height: 1.4, color: AppColors.textSecondary),
          ),
        ],
      ),
    );
  }
}

class _ProfileCard extends StatelessWidget {
  const _ProfileCard({required this.data, required this.onPlansTap});

  final Map<String, dynamic> data;
  final VoidCallback onPlansTap;

  @override
  Widget build(BuildContext context) {
    final user = (data['user'] as Map<String, dynamic>?) ?? const {};
    final limits = (data['limits'] as Map<String, dynamic>?) ?? const {};
    final usage = (data['usage'] as Map<String, dynamic>?) ?? const {};

    final name = (user['name'] as String?)?.trim();
    final email = (user['email'] as String?) ?? '';
    final plan = ((user['plan'] as String?) ?? 'free').toUpperCase();
    final planLimit = (limits['dashboard'] as num?) ?? 100;
    final used = (usage['dashboard_calls'] as num?) ?? 0;
    final remaining = (planLimit - used).clamp(0, planLimit).toInt();
    final progress = planLimit == 0 ? 0.0 : (used / planLimit).clamp(0.0, 1.0);
    final pct = (progress * 100).round();

    return Container(
      padding: const EdgeInsets.all(16),
      decoration: BoxDecoration(
        gradient: const LinearGradient(
          colors: [Color(0xFF131D33), Color(0xFF0B1120)],
          begin: Alignment.topLeft,
          end: Alignment.bottomRight,
        ),
        borderRadius: BorderRadius.circular(20),
        border: Border.all(color: AppColors.amber.withValues(alpha: 0.3)),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              CircleAvatar(
                radius: 21,
                backgroundColor: AppColors.amberTint,
                child: Text(
                  (name != null && name.isNotEmpty ? name[0] : (email.isNotEmpty ? email[0] : 'N'))
                      .toUpperCase(),
                  style: const TextStyle(
                    fontWeight: FontWeight.w800,
                    color: AppColors.amberSoft,
                    fontSize: 17,
                  ),
                ),
              ),
              const SizedBox(width: 12),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      (name != null && name.isNotEmpty) ? name : 'नमस्ते',
                      style: Theme.of(context).textTheme.titleMedium?.copyWith(
                            fontWeight: FontWeight.w700,
                          ),
                    ),
                    Text(
                      email,
                      overflow: TextOverflow.ellipsis,
                      style: const TextStyle(fontSize: 12, color: AppColors.textSecondary),
                    ),
                  ],
                ),
              ),
              Container(
                padding: const EdgeInsets.symmetric(horizontal: 11, vertical: 5),
                decoration: BoxDecoration(
                  color: AppColors.amber,
                  borderRadius: BorderRadius.circular(999),
                ),
                child: Text(
                  plan,
                  style: const TextStyle(
                    fontWeight: FontWeight.w800,
                    fontSize: 11,
                    color: Colors.black,
                  ),
                ),
              ),
            ],
          ),
          const SizedBox(height: 14),
          Row(
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            children: [
              Text(
                'शेष गणनाएँ: $remaining / ${planLimit.toInt()}',
                style: const TextStyle(fontSize: 12.5, color: AppColors.textPrimary),
              ),
              Text(
                '$pct% प्रयुक्त',
                style: const TextStyle(fontSize: 11.5, color: AppColors.textMuted),
              ),
            ],
          ),
          const SizedBox(height: 8),
          ClipRRect(
            borderRadius: BorderRadius.circular(999),
            child: LinearProgressIndicator(
              value: progress.toDouble(),
              minHeight: 7,
              backgroundColor: AppColors.surfaceRaised,
              color: progress > 0.9 ? AppColors.danger : AppColors.amber,
            ),
          ),
          const SizedBox(height: 8),
          Align(
            alignment: Alignment.centerRight,
            child: TextButton.icon(
              style: TextButton.styleFrom(
                visualDensity: VisualDensity.compact,
                padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 2),
              ),
              icon: const Icon(Icons.workspace_premium_outlined, size: 15),
              label: const Text('योजनाएँ देखें', style: TextStyle(fontSize: 12.5)),
              onPressed: onPlansTap,
            ),
          ),
        ],
      ),
    );
  }
}

class _ToolCard extends StatelessWidget {
  const _ToolCard({
    required this.title,
    required this.subtitle,
    required this.icon,
    this.onTap,
  });

  final String title;
  final String subtitle;
  final IconData icon;
  final VoidCallback? onTap;

  @override
  Widget build(BuildContext context) {
    return Material(
      color: AppColors.surface,
      borderRadius: BorderRadius.circular(16),
      child: InkWell(
        borderRadius: BorderRadius.circular(16),
        onTap: onTap,
        child: Container(
          padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 10),
          decoration: BoxDecoration(
            borderRadius: BorderRadius.circular(16),
            border: Border.all(color: AppColors.border),
          ),
          child: Row(
            children: [
              Container(
                width: 40,
                height: 40,
                decoration: BoxDecoration(
                  color: AppColors.amberTint,
                  borderRadius: BorderRadius.circular(12),
                ),
                child: Icon(icon, color: AppColors.amberSoft, size: 21),
              ),
              const SizedBox(width: 10),
              Expanded(
                child: Column(
                  mainAxisAlignment: MainAxisAlignment.center,
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      title,
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                      style: const TextStyle(fontWeight: FontWeight.w700, fontSize: 13.5),
                    ),
                    const SizedBox(height: 2),
                    Text(
                      subtitle,
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                      style: const TextStyle(fontSize: 11, color: AppColors.textSecondary),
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
