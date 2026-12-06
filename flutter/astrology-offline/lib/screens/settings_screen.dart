// Settings — appearance (light / dark / system), profile, backup and about.

import 'package:flutter/material.dart';
import '../app_info.dart';
import '../data/app_database.dart';
import '../theme/app_theme.dart';
import '../theme/design_tokens.dart';
import '../theme/theme_controller.dart';
import 'backup_screen.dart';
import 'gochar_calendar_screen.dart';
import 'muhurta_finder_screen.dart';
import 'panchang_calendar_screen.dart';
import 'privacy_screen.dart';
import 'reminders_screen.dart';
import 'research/research_screen.dart';
import 'setup_screen.dart';

class SettingsScreen extends StatefulWidget {
  const SettingsScreen({super.key});

  @override
  State<SettingsScreen> createState() => _SettingsScreenState();
}

class _SettingsScreenState extends State<SettingsScreen> {
  AstrologerProfile? _profile;

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    final AstrologerProfile? profile = await AppDatabase.instance.loadProfile();
    if (mounted) setState(() => _profile = profile);
  }

  @override
  Widget build(BuildContext context) {
    final ColorScheme colors = Theme.of(context).colorScheme;

    return Scaffold(
      body: ListView(
        padding: EdgeInsets.zero,
        children: <Widget>[
          HeroHeader(
            title: 'सेटिंग्स',
            subtitle: 'दिखावट, प्रोफ़ाइल और डेटा — सब आपके फ़ोन में',
            trailing: IconButton(
              tooltip: 'प्रोफ़ाइल संपादित करें',
              icon: const Icon(Icons.edit_outlined, color: Colors.white),
              onPressed: () async {
                await Navigator.of(context).push(
                  MaterialPageRoute(builder: (_) => const SetupScreen()),
                );
                await _load();
              },
            ),
            child: Row(
              children: <Widget>[
                CircleAvatar(
                  radius: 26,
                  backgroundColor: Colors.white.withValues(alpha: 0.18),
                  child: Text(
                    (_profile?.name.isNotEmpty ?? false)
                        ? _profile!.name[0]
                        : 'ज',
                    style: const TextStyle(
                      color: Colors.white,
                      fontSize: 22,
                      fontWeight: FontWeight.w700,
                    ),
                  ),
                ),
                const SizedBox(width: AppSpace.sm),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: <Widget>[
                      Text(_profile?.name ?? 'ज्योतिषी',
                          style: AppType.text.titleMedium
                              ?.copyWith(color: Colors.white)),
                      Text(
                        (_profile?.firmName?.isNotEmpty ?? false)
                            ? _profile!.firmName!
                            : 'NASVEN ज्योतिष · ऑफ़लाइन',
                        style: AppType.text.bodySmall?.copyWith(
                            color: Colors.white.withValues(alpha: 0.75)),
                      ),
                    ],
                  ),
                ),
              ],
            ),
          ),
          const SizedBox(height: AppSpace.lg),
          _sectionLabel('दिखावट'),
          _appearanceCard(),
          const SizedBox(height: AppSpace.lg),
          _sectionLabel('डेटा'),
          _tile(
            icon: Icons.shield_outlined,
            title: 'बैकअप और रिस्टोर',
            subtitle: 'एन्क्रिप्टेड बैकअप फ़ाइल बनाएँ या लौटाएँ',
            onTap: () => Navigator.of(context).push(
              MaterialPageRoute(builder: (_) => const BackupScreen()),
            ),
          ),
          const SizedBox(height: AppSpace.xs),
          _tile(
            icon: Icons.person_outline,
            title: 'ज्योतिषी प्रोफ़ाइल',
            subtitle: 'नाम, फर्म, हस्ताक्षर और रिपोर्ट फुटर',
            onTap: () async {
              await Navigator.of(context).push(
                MaterialPageRoute(builder: (_) => const SetupScreen()),
              );
              await _load();
            },
          ),
          const SizedBox(height: AppSpace.lg),
          _sectionLabel('ज्योतिष उपकरण'),
          _tile(
            icon: Icons.calendar_month_outlined,
            title: 'पंचांग कैलेंडर',
            subtitle: 'किसी भी तारीख़ का पंचांग, राहु काल और चौघड़िया',
            onTap: () => Navigator.of(context).push(
              MaterialPageRoute(builder: (_) => const PanchangCalendarScreen()),
            ),
          ),
          const SizedBox(height: AppSpace.xs),
          _tile(
            icon: Icons.schedule,
            title: 'मुहूर्त खोज',
            subtitle: 'काम चुनें, तारीख़ चुनें — शुभ समय और राहु काल',
            onTap: () => Navigator.of(context).push(
              MaterialPageRoute(builder: (_) => const MuhurtaFinderScreen()),
            ),
          ),
          const SizedBox(height: AppSpace.xs),
          _tile(
            icon: Icons.route_outlined,
            title: 'गोचर कैलेंडर',
            subtitle: 'अगले महीनों में राशि परिवर्तन, वक्री और संक्रांति',
            onTap: () => Navigator.of(context).push(
              MaterialPageRoute(builder: (_) => const GocharCalendarScreen()),
            ),
          ),
          const SizedBox(height: AppSpace.xs),
          _tile(
            icon: Icons.science_outlined,
            title: 'Research · आकाश मानचित्र',
            subtitle: 'ग्रह स्पष्ट, मध्यम, मंदोच्च और 3D आकाश',
            onTap: () => Navigator.of(context).push(
              MaterialPageRoute(builder: (_) => const ResearchScreen()),
            ),
          ),
          const SizedBox(height: AppSpace.xs),
          _tile(
            icon: Icons.notifications_active_outlined,
            title: 'स्मरण और फ़ॉलो-अप',
            subtitle: 'जन्मदिन, वर्षगाँठ और परामर्श फ़ॉलो-अप',
            onTap: () => Navigator.of(context).push(
              MaterialPageRoute(builder: (_) => const RemindersScreen()),
            ),
          ),
          const SizedBox(height: AppSpace.lg),
          _sectionLabel('नीति'),
          _tile(
            icon: Icons.privacy_tip_outlined,
            title: 'गोपनीयता नीति',
            subtitle: 'डेटा कहाँ रहता है, क्या एकत्र नहीं होता, और आपके अधिकार',
            onTap: () => Navigator.of(context).push(
              MaterialPageRoute(builder: (_) => const PrivacyScreen()),
            ),
          ),
          const SizedBox(height: AppSpace.lg),
          _sectionLabel('जानकारी'),
          Card(
            margin: const EdgeInsets.symmetric(horizontal: AppSpace.md),
            child: Padding(
              padding: const EdgeInsets.all(AppSpace.lg),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: <Widget>[
                  Row(
                    children: <Widget>[
                      Icon(Icons.auto_awesome, size: 18, color: colors.primary),
                      const SizedBox(width: AppSpace.xs),
                      Text('NASVEN ज्योतिष (ऑफ़लाइन)',
                          style: AppType.text.titleSmall),
                    ],
                  ),
                  const SizedBox(height: AppSpace.xs),
                  Text(
                    '${AppInfo.display}\n'
                    'शहर निर्देशिका: भारत के 7,000+ और विश्व के 29,000+ शहर।\n'
                    'वर्ग, अष्टकवर्ग, षड्बल, योग, कारक, मिलान, वर्षफल, उपाय सहित।\n'
                    'जातक का डेटा फ़ोन से बाहर नहीं जाता।',
                    style: AppType.text.bodySmall
                        ?.copyWith(color: colors.onSurfaceVariant),
                  ),
                ],
              ),
            ),
          ),
          const SizedBox(height: AppSpace.xxl),
        ],
      ),
    );
  }

  Widget _sectionLabel(String text) => Padding(
        padding:
            const EdgeInsets.fromLTRB(AppSpace.lg, 0, AppSpace.lg, AppSpace.xs),
        child: Text(
          text,
          style: AppType.text.labelSmall?.copyWith(
            color: Theme.of(context).colorScheme.onSurfaceVariant,
            letterSpacing: 0.8,
          ),
        ),
      );

  Widget _appearanceCard() {
    return Padding(
      padding: const EdgeInsets.symmetric(horizontal: AppSpace.md),
      child: Card(
        child: Padding(
          padding: const EdgeInsets.all(AppSpace.xs),
          child: ValueListenableBuilder<ThemeMode>(
            valueListenable: ThemeController.instance,
            builder: (context, mode, _) {
              return Column(
                children: <Widget>[
                  _modeTile(mode, ThemeMode.light, Icons.light_mode_rounded,
                      'लाइट', 'दिन के काम के लिए साफ़ सफ़ेद'),
                  _modeTile(mode, ThemeMode.dark, Icons.dark_mode_rounded,
                      'डार्क', 'रात की बैठक के लिए आँखों को आराम'),
                  _modeTile(
                      mode,
                      ThemeMode.system,
                      Icons.brightness_auto_rounded,
                      'सिस्टम',
                      'फ़ोन की सेटिंग के अनुसार'),
                ],
              );
            },
          ),
        ),
      ),
    );
  }

  Widget _modeTile(ThemeMode current, ThemeMode mode, IconData icon,
      String title, String subtitle) {
    final ColorScheme colors = Theme.of(context).colorScheme;
    final bool selected = current == mode;
    return Material(
      color: selected
          ? colors.primary.withValues(alpha: 0.10)
          : Colors.transparent,
      borderRadius: AppRadius.button,
      child: InkWell(
        borderRadius: AppRadius.button,
        onTap: () => ThemeController.instance.setMode(mode),
        child: Padding(
          padding: const EdgeInsets.symmetric(
              horizontal: AppSpace.sm, vertical: AppSpace.sm),
          child: Row(
            children: <Widget>[
              Icon(icon,
                  size: 20,
                  color: selected ? colors.primary : colors.onSurfaceVariant),
              const SizedBox(width: AppSpace.sm),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: <Widget>[
                    Text(title,
                        style: AppType.text.titleSmall?.copyWith(
                          color: selected ? colors.primary : colors.onSurface,
                        )),
                    Text(subtitle,
                        style: AppType.text.bodySmall
                            ?.copyWith(color: colors.onSurfaceVariant)),
                  ],
                ),
              ),
              if (selected)
                Icon(Icons.check_circle_rounded,
                    size: 20, color: colors.primary),
            ],
          ),
        ),
      ),
    );
  }

  Widget _tile({
    required IconData icon,
    required String title,
    required String subtitle,
    required VoidCallback onTap,
  }) {
    final ColorScheme colors = Theme.of(context).colorScheme;
    return Padding(
      padding: const EdgeInsets.symmetric(horizontal: AppSpace.md),
      child: Card(
        child: InkWell(
          borderRadius: AppRadius.card,
          onTap: onTap,
          child: Padding(
            padding: const EdgeInsets.all(AppSpace.md),
            child: Row(
              children: <Widget>[
                Container(
                  padding: const EdgeInsets.all(AppSpace.xs),
                  decoration: BoxDecoration(
                    color: colors.primary.withValues(alpha: 0.10),
                    borderRadius: AppRadius.chip,
                  ),
                  child: Icon(icon, size: 20, color: colors.primary),
                ),
                const SizedBox(width: AppSpace.sm),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: <Widget>[
                      Text(title, style: AppType.text.titleSmall),
                      Text(subtitle,
                          style: AppType.text.bodySmall
                              ?.copyWith(color: colors.onSurfaceVariant)),
                    ],
                  ),
                ),
                Icon(Icons.chevron_right, color: colors.onSurfaceVariant),
              ],
            ),
          ),
        ),
      ),
    );
  }
}
