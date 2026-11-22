// Modern Vedic Theme Engine for NASVEN Jyotish.
// Material 3 compliant with Light & Dark (Celestial Night) palettes.
// Rule 12 compliant (< 250 lines).

import 'package:flutter/material.dart';

class AppTheme {
  const AppTheme._();

  static const Color goldPrimary = Color(0xFF8A6D3B);
  static const Color goldDark = Color(0xFFE5C378);
  static const Color terracotta = Color(0xFFA0522D);
  static const Color saffron = Color(0xFFD47A00);

  static const Color bgLight = Color(0xFFFCF9F2);
  static const Color surfaceLight = Color(0xFFFFFDF8);
  static const Color borderLight = Color(0xFFEADBCA);

  static const Color bgDark = Color(0xFF13151B);
  static const Color surfaceDark = Color(0xFF1C1F28);
  static const Color borderDark = Color(0xFF363229);

  static ThemeData get lightTheme {
    const colorScheme = ColorScheme.light(
      primary: goldPrimary,
      onPrimary: Colors.white,
      primaryContainer: Color(0xFFF3ECE0),
      onPrimaryContainer: Color(0xFF4A3718),
      secondary: terracotta,
      onSecondary: Colors.white,
      surface: surfaceLight,
      onSurface: Color(0xFF221100),
      onSurfaceVariant: Color(0xFF6B5E51),
      surfaceContainerLowest: bgLight,
      outline: borderLight,
      outlineVariant: Color(0xFFE2D6C5),
    );

    return ThemeData(
      useMaterial3: true,
      colorScheme: colorScheme,
      scaffoldBackgroundColor: bgLight,
      appBarTheme: const AppBarTheme(
        backgroundColor: surfaceLight,
        foregroundColor: Color(0xFF4A3718),
        elevation: 0,
        scrolledUnderElevation: 1,
        centerTitle: false,
        titleTextStyle: TextStyle(
          color: Color(0xFF4A3718),
          fontSize: 20,
          fontWeight: FontWeight.bold,
        ),
      ),
      cardTheme: CardThemeData(
        color: surfaceLight,
        elevation: 0,
        shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.circular(16),
          side: const BorderSide(color: borderLight, width: 1),
        ),
      ),
      navigationBarTheme: NavigationBarThemeData(
        backgroundColor: surfaceLight,
        indicatorColor: const Color(0xFFF3ECE0),
        elevation: 2,
        labelTextStyle: WidgetStateProperty.resolveWith((states) {
          if (states.contains(WidgetState.selected)) {
            return const TextStyle(
              fontSize: 12,
              fontWeight: FontWeight.bold,
              color: goldPrimary,
            );
          }
          return const TextStyle(fontSize: 12, color: Color(0xFF6B5E51));
        }),
        iconTheme: WidgetStateProperty.resolveWith((states) {
          if (states.contains(WidgetState.selected)) {
            return const IconThemeData(color: goldPrimary);
          }
          return const IconThemeData(color: Color(0xFF6B5E51));
        }),
      ),
      inputDecorationTheme: InputDecorationTheme(
        filled: true,
        fillColor: const Color(0xFFFBF8F2),
        contentPadding: const EdgeInsets.symmetric(horizontal: 16, vertical: 14),
        border: OutlineInputBorder(
          borderRadius: BorderRadius.circular(12),
          borderSide: const BorderSide(color: borderLight),
        ),
        enabledBorder: OutlineInputBorder(
          borderRadius: BorderRadius.circular(12),
          borderSide: const BorderSide(color: borderLight),
        ),
        focusedBorder: OutlineInputBorder(
          borderRadius: BorderRadius.circular(12),
          borderSide: const BorderSide(color: goldPrimary, width: 1.8),
        ),
      ),
      elevatedButtonTheme: ElevatedButtonThemeData(
        style: ElevatedButton.styleFrom(
          backgroundColor: goldPrimary,
          foregroundColor: Colors.white,
          minimumSize: const Size.fromHeight(48),
          elevation: 0,
          shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
          textStyle: const TextStyle(fontSize: 15, fontWeight: FontWeight.bold),
        ),
      ),
      outlinedButtonTheme: OutlinedButtonThemeData(
        style: OutlinedButton.styleFrom(
          foregroundColor: goldPrimary,
          minimumSize: const Size.fromHeight(48),
          side: const BorderSide(color: goldPrimary, width: 1.2),
          shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
          textStyle: const TextStyle(fontSize: 15, fontWeight: FontWeight.bold),
        ),
      ),
      tabBarTheme: const TabBarThemeData(
        labelColor: goldPrimary,
        unselectedLabelColor: Color(0xFF6B5E51),
        indicatorColor: goldPrimary,
        indicatorSize: TabBarIndicatorSize.tab,
      ),
    );
  }

  static ThemeData get darkTheme {
    const colorScheme = ColorScheme.dark(
      primary: goldDark,
      onPrimary: Color(0xFF1E1A11),
      primaryContainer: Color(0xFF2F281B),
      onPrimaryContainer: Color(0xFFFFE7B3),
      secondary: saffron,
      onSecondary: Color(0xFF1E1A11),
      surface: surfaceDark,
      onSurface: Color(0xFFF3EFEA),
      onSurfaceVariant: Color(0xFFC7BEB4),
      surfaceContainerLowest: bgDark,
      outline: borderDark,
      outlineVariant: Color(0xFF423D33),
    );

    return ThemeData(
      useMaterial3: true,
      colorScheme: colorScheme,
      scaffoldBackgroundColor: bgDark,
      appBarTheme: const AppBarTheme(
        backgroundColor: surfaceDark,
        foregroundColor: goldDark,
        elevation: 0,
        scrolledUnderElevation: 1,
        centerTitle: false,
        titleTextStyle: TextStyle(
          color: goldDark,
          fontSize: 20,
          fontWeight: FontWeight.bold,
        ),
      ),
      cardTheme: CardThemeData(
        color: surfaceDark,
        elevation: 0,
        shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.circular(16),
          side: const BorderSide(color: borderDark, width: 1),
        ),
      ),
      navigationBarTheme: NavigationBarThemeData(
        backgroundColor: surfaceDark,
        indicatorColor: const Color(0xFF2F291E),
        elevation: 2,
        labelTextStyle: WidgetStateProperty.resolveWith((states) {
          if (states.contains(WidgetState.selected)) {
            return const TextStyle(
              fontSize: 12,
              fontWeight: FontWeight.bold,
              color: goldDark,
            );
          }
          return const TextStyle(fontSize: 12, color: Color(0xFFC7BEB4));
        }),
        iconTheme: WidgetStateProperty.resolveWith((states) {
          if (states.contains(WidgetState.selected)) {
            return const IconThemeData(color: goldDark);
          }
          return const IconThemeData(color: Color(0xFFC7BEB4));
        }),
      ),
      inputDecorationTheme: InputDecorationTheme(
        filled: true,
        fillColor: const Color(0xFF161820),
        contentPadding: const EdgeInsets.symmetric(horizontal: 16, vertical: 14),
        border: OutlineInputBorder(
          borderRadius: BorderRadius.circular(12),
          borderSide: const BorderSide(color: borderDark),
        ),
        enabledBorder: OutlineInputBorder(
          borderRadius: BorderRadius.circular(12),
          borderSide: const BorderSide(color: borderDark),
        ),
        focusedBorder: OutlineInputBorder(
          borderRadius: BorderRadius.circular(12),
          borderSide: const BorderSide(color: goldDark, width: 1.8),
        ),
      ),
      elevatedButtonTheme: ElevatedButtonThemeData(
        style: ElevatedButton.styleFrom(
          backgroundColor: goldDark,
          foregroundColor: const Color(0xFF221100),
          minimumSize: const Size.fromHeight(48),
          elevation: 0,
          shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
          textStyle: const TextStyle(fontSize: 15, fontWeight: FontWeight.bold),
        ),
      ),
      outlinedButtonTheme: OutlinedButtonThemeData(
        style: OutlinedButton.styleFrom(
          foregroundColor: goldDark,
          minimumSize: const Size.fromHeight(48),
          side: const BorderSide(color: goldDark, width: 1.2),
          shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
          textStyle: const TextStyle(fontSize: 15, fontWeight: FontWeight.bold),
        ),
      ),
      tabBarTheme: const TabBarThemeData(
        labelColor: goldDark,
        unselectedLabelColor: Color(0xFFC7BEB4),
        indicatorColor: goldDark,
        indicatorSize: TabBarIndicatorSize.tab,
      ),
    );
  }
}
