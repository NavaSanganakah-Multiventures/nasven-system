// NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
//
// Theme — two palettes, one shape.
//
// Light is warm parchment, the colour of a hand-written patrika. Dark is a
// night sky, for the hours an astrologer actually works. Both are built from
// design_tokens.dart, so a spacing or type change lands in both at once.
//
// Rule 12 compliant (< 250 lines).

import 'package:flutter/material.dart';
import 'design_tokens.dart';
import 'theme_components.dart';

class AppTheme {
  const AppTheme._();

  // ---- Brand ------------------------------------------------------------
  // Deep gold, not bright gold: it has to sit under Hindi text on a light
  // background without vibrating against it.
  static const Color gold = Color(0xFF7A5C2E);
  static const Color goldLight = Color(0xFFE3C083);
  static const Color terracotta = Color(0xFFB4552D);
  static const Color terracottaLight = Color(0xFFE08A5C);
  static const Color saffron = Color(0xFFC2761B);

  // ---- Light: parchment -------------------------------------------------
  static const Color bgLight = Color(0xFFFBF7EF);
  static const Color surfaceLight = Color(0xFFFFFFFF);
  static const Color surfaceHighLight = Color(0xFFF4EDE1);
  static const Color borderLight = Color(0xFFE6D9C5);
  static const Color inkLight = Color(0xFF2B2118);
  static const Color inkSoftLight = Color(0xFF6B5B48);

  // ---- Dark: celestial night -------------------------------------------
  static const Color bgDark = Color(0xFF0F1117);
  static const Color surfaceDark = Color(0xFF171A22);
  static const Color surfaceHighDark = Color(0xFF212530);
  static const Color borderDark = Color(0xFF2E3340);
  static const Color inkDark = Color(0xFFEDE7DE);
  static const Color inkSoftDark = Color(0xFFA8A093);

  /// Kept so existing screens that reference the old names keep working.
  static const Color goldPrimary = gold;
  static const Color goldDark = goldLight;

  static ThemeData get lightTheme {
    const scheme = ColorScheme.light(
      primary: gold,
      onPrimary: Colors.white,
      primaryContainer: Color(0xFFF1E6D2),
      onPrimaryContainer: Color(0xFF3A2A12),
      secondary: terracotta,
      onSecondary: Colors.white,
      tertiary: saffron,
      onTertiary: Colors.white,
      surface: surfaceLight,
      onSurface: inkLight,
      onSurfaceVariant: inkSoftLight,
      surfaceContainerLowest: bgLight,
      surfaceContainerHighest: surfaceHighLight,
      outline: borderLight,
      outlineVariant: borderLight,
    );
    return _build(scheme, bgLight);
  }

  static ThemeData get darkTheme {
    const scheme = ColorScheme.dark(
      primary: goldLight,
      onPrimary: Color(0xFF1E1A11),
      primaryContainer: Color(0xFF2F281B),
      onPrimaryContainer: Color(0xFFFFE7B3),
      secondary: terracottaLight,
      onSecondary: Color(0xFF1E1A11),
      tertiary: saffron,
      onTertiary: Color(0xFF1E1A11),
      surface: surfaceDark,
      onSurface: inkDark,
      onSurfaceVariant: inkSoftDark,
      surfaceContainerLowest: bgDark,
      surfaceContainerHighest: surfaceHighDark,
      outline: borderDark,
      outlineVariant: borderDark,
    );
    return _build(scheme, bgDark);
  }

  /// One builder for both palettes. Anything that differs only by colour is
  /// decided by the ColorScheme, never duplicated per mode.
  static ThemeData _build(ColorScheme c, Color scaffold) {
    final base = ThemeData(useMaterial3: true, colorScheme: c);

    return base.copyWith(
      scaffoldBackgroundColor: scaffold,
      textTheme: AppType.text.apply(
        bodyColor: c.onSurface,
        displayColor: c.onSurface,
      ),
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
      snackBarTheme: ControlTheme.snackBar(c),
      dialogTheme: ControlTheme.dialog(c),
      splashFactory: InkSparkle.splashFactory,
    );
  }
}
