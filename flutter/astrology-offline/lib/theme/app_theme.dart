// NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
//
// Theme — "Aurora Jyotish".

import 'package:flutter/material.dart';
import 'design_tokens.dart';
import 'page_transitions.dart';
import 'starfield_painter.dart';
import 'theme_components.dart';

class AppTheme {
  const AppTheme._();

  static const Color indigo = Color(0xFF4B3F9E);

  /// एंटीक स्वर्ण — "नक्षत्र-रात" का accent रंग (indigo के साथ जोड़ी)।
  /// Bright gold is for fills on dark (FAB, stars); deep gold is the same
  /// hue darkened enough to carry small text/icons on light surfaces.
  static const Color gold = Color(0xFFE3B341);
  static const Color goldDeep = Color(0xFF9A6B12);
  static const Color teal = Color(0xFF0E7C86);

  static const Color bgLight = Color(0xFFF5F4FB);
  static const Color surfaceLight = Color(0xFFFFFFFF);
  static const Color surfaceHighLight = Color(0xFFECE9F7);
  static const Color borderLight = Color(0xFFE2DEF0);
  static const Color inkLight = Color(0xFF1B1A2B);
  static const Color inkSoftLight = Color(0xFF5E5B75);

  static const Color bgDark = Color(0xFF0B0A14);
  static const Color surfaceDark = Color(0xFF14121F);
  static const Color surfaceHighDark = Color(0xFF221F33);
  static const Color borderDark = Color(0xFF2E2A44);
  static const Color inkDark = Color(0xFFECE9F7);
  static const Color inkSoftDark = Color(0xFFA9A4C4);

  static LinearGradient heroGradient(Brightness brightness) {
    if (brightness == Brightness.dark) {
      return const LinearGradient(
        begin: Alignment.topLeft,
        end: Alignment.bottomRight,
        colors: <Color>[Color(0xFF2B2360), Color(0xFF171334), Color(0xFF14121F)],
      );
    }
    return const LinearGradient(
      begin: Alignment.topLeft,
      end: Alignment.bottomRight,
      colors: <Color>[Color(0xFF4B3F9E), Color(0xFF6A54C8), Color(0xFF8A6FE0)],
    );
  }

  static ThemeData get lightTheme {
    const ColorScheme scheme = ColorScheme.light(
      primary: indigo,
      onPrimary: Colors.white,
      primaryContainer: Color(0xFFE7E3FF),
      onPrimaryContainer: Color(0xFF211A57),
      secondary: goldDeep,
      onSecondary: Colors.white,
      secondaryContainer: Color(0xFFFBEBDA),
      onSecondaryContainer: Color(0xFF4A2A05),
      tertiary: teal,
      onTertiary: Colors.white,
      surface: surfaceLight,
      onSurface: inkLight,
      onSurfaceVariant: inkSoftLight,
      surfaceContainerLowest: bgLight,
      surfaceContainerLow: Color(0xFFFBFAFE),
      surfaceContainerHigh: Color(0xFFF1EFFA),
      surfaceContainerHighest: surfaceHighLight,
      outline: Color(0xFFC9C3E0),
      outlineVariant: borderLight,
      error: Color(0xFFB3261E),
      onError: Colors.white,
    );
    return _build(scheme, bgLight);
  }

  static ThemeData get darkTheme {
    const ColorScheme scheme = ColorScheme.dark(
      primary: Color(0xFFB9B0FF),
      onPrimary: Color(0xFF241C6B),
      primaryContainer: Color(0xFF2E2760),
      onPrimaryContainer: Color(0xFFE4E0FF),
      secondary: gold,
      onSecondary: Color(0xFF2A1B04),
      secondaryContainer: Color(0xFF3A2A12),
      onSecondaryContainer: Color(0xFFFFE2B8),
      tertiary: Color(0xFF63C7D0),
      onTertiary: Color(0xFF002F33),
      surface: surfaceDark,
      onSurface: inkDark,
      onSurfaceVariant: inkSoftDark,
      surfaceContainerLowest: bgDark,
      surfaceContainerLow: Color(0xFF100E1A),
      surfaceContainerHigh: Color(0xFF1B1830),
      surfaceContainerHighest: surfaceHighDark,
      outline: Color(0xFF413C5E),
      outlineVariant: borderDark,
      error: Color(0xFFFFB4AB),
      onError: Color(0xFF690005),
    );
    return _build(scheme, bgDark);
  }

  static ThemeData _build(ColorScheme c, Color scaffold) {
    final ThemeData base = ThemeData(useMaterial3: true, colorScheme: c);

    return base.copyWith(
      scaffoldBackgroundColor: scaffold,
      textTheme: AppType.text.apply(bodyColor: c.onSurface, displayColor: c.onSurface),
      appBarTheme: ChromeTheme.appBar(c),
      navigationBarTheme: ChromeTheme.navigationBar(c),
      tabBarTheme: ChromeTheme.tabBar(c),
      cardTheme: SurfaceTheme.card(c),
      listTileTheme: SurfaceTheme.listTile(c),
      dividerTheme: SurfaceTheme.divider(c),
      chipTheme: SurfaceTheme.chip(c),
      inputDecorationTheme: ControlTheme.input(c),
      elevatedButtonTheme: ControlTheme.elevatedButton(c),
      outlinedButtonTheme: ControlTheme.outlinedButton(c),
      textButtonTheme: ControlTheme.textButton(c),
      filledButtonTheme: ControlTheme.filledButton(c),
      floatingActionButtonTheme: ControlTheme.fab(c),
      snackBarTheme: ControlTheme.snackBar(c),
      dialogTheme: ControlTheme.dialog(c),
      bottomSheetTheme: ControlTheme.bottomSheet(c),
      switchTheme: ControlTheme.switchTheme(c),
      progressIndicatorTheme: ProgressIndicatorThemeData(color: c.primary),
      splashFactory: InkSparkle.splashFactory,
      pageTransitionsTheme: nakshatraPageTransitions,
    );
  }
}

class HeroHeader extends StatelessWidget {
  const HeroHeader({
    super.key,
    required this.title,
    this.subtitle,
    this.trailing,
    this.child,
    this.leading,
    this.padding = const EdgeInsets.fromLTRB(AppSpace.lg, AppSpace.lg, AppSpace.lg, AppSpace.xl),
  });

  final String title;
  final String? subtitle;
  final Widget? trailing;
  final Widget? child;
  final Widget? leading;
  final EdgeInsets padding;

  @override
  Widget build(BuildContext context) {
    final bool dark = Theme.of(context).brightness == Brightness.dark;
    final Color onHero = dark ? const Color(0xFFEDEAFF) : Colors.white;

    return Container(
      width: double.infinity,
      padding: padding,
      decoration: BoxDecoration(
        gradient: AppTheme.heroGradient(Theme.of(context).brightness),
        borderRadius: const BorderRadius.only(
          bottomLeft: Radius.circular(AppRadius.xl),
          bottomRight: Radius.circular(AppRadius.xl),
        ),
      ),
      child: Stack(
        children: <Widget>[
          const Positioned.fill(child: NakshatraSkyOverlay()),
          SafeArea(
            bottom: false,
            child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: <Widget>[
            Row(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: <Widget>[
                if (leading != null) leading!,
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: <Widget>[
                      Text(title, style: AppType.text.headlineMedium?.copyWith(color: onHero)),
                      if (subtitle != null) ...<Widget>[
                        const SizedBox(height: AppSpace.xxs),
                        Text(subtitle!,
                            style: AppType.text.bodySmall
                                ?.copyWith(color: onHero.withValues(alpha: 0.72))),
                      ],
                    ],
                  ),
                ),
                if (trailing != null) trailing!,
              ],
            ),
            if (child != null) ...<Widget>[
              const SizedBox(height: AppSpace.lg),
              child!,
            ],
            ],
            ),
          ),
        ],
      ),
    );
  }
}
