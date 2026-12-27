import 'package:flutter/material.dart';

/// NASVEN brand palette - deep space with saffron/amber accents, matching
/// the astrology.nasven.com dark theme.
class AppColors {
  AppColors._();

  // Primary brand
  static const amber = Color(0xFFf59e0b);
  static const amberSoft = Color(0xFFfbbf24);
  static const amberDeep = Color(0xFFb45309);

  // Backgrounds (deep indigo-space)
  static const background = Color(0xFF060913);
  static const surface = Color(0xFF0B1120);
  static const surfaceRaised = Color(0xFF111A2E);
  static const border = Color(0xFF1E2B45);
  static const amberTint = Color(0x2EF59E0B);
  static const dangerTint = Color(0x1FEF4444);
  // Literal cream paper matching backend SVG chart background in both themes.
  static const chartPaper = Color(0xFFFFFBEB);

  // Text
  static const textPrimary = Color(0xFFf1f5f9);
  static const textSecondary = Color(0xFF94a3b8);
  static const textMuted = Color(0xFF64748b);

  // States
  static const success = Color(0xFF10b981);
  static const danger = Color(0xFFef4444);
  static const info = Color(0xFF38bdf8);

  // Special astrology palette - used for graha accents
  static const sun = Color(0xFFf59e0b);
  static const moon = Color(0xFFe2e8f0);
  static const mars = Color(0xFFef4444);
  static const mercury = Color(0xFF22c55e);
  static const jupiter = Color(0xFFfbbf24);
  static const venus = Color(0xFFf472b6);
  static const saturn = Color(0xFF64748b);
  static const rahu = Color(0xFF7c3aed);
  static const ketu = Color(0xFFa3a3a3);

  // Zodiac accent (used on tool cards)
  static const cosmic = Color(0xFF7c3aed);
  static const cosmicSoft = Color(0xFFa78bfa);
}

ThemeData buildNasvenTheme() {
  final base = ThemeData.dark(useMaterial3: true);
  // The bundled Nirmala (Devanagari) family applies to all text; the
  // system fallback covers Latin-only strings via the default stack.
  final textTheme = base.textTheme.apply(
    fontFamily: 'Nirmala',
    fontFamilyFallback: const ['Roboto', 'sans-serif'],
  );

  return base.copyWith(
    scaffoldBackgroundColor: AppColors.background,
    colorScheme: const ColorScheme.dark(
      primary: AppColors.amber,
      onPrimary: Colors.black,
      primaryContainer: Color(0xFF78350f),
      secondary: AppColors.amberSoft,
      secondaryContainer: Color(0xFF451a03),
      surface: AppColors.surface,
      surfaceContainerHighest: AppColors.surfaceRaised,
      onSurface: AppColors.textPrimary,
      error: AppColors.danger,
    ),
    textTheme: textTheme,
    appBarTheme: const AppBarTheme(
      backgroundColor: Colors.transparent,
      foregroundColor: AppColors.textPrimary,
      elevation: 0,
      centerTitle: false,
      titleTextStyle: TextStyle(
        fontFamily: 'Nirmala',
        fontFamilyFallback: ['Roboto', 'sans-serif'],
        color: AppColors.textPrimary,
        fontSize: 18,
        fontWeight: FontWeight.w700,
      ),
    ),
    inputDecorationTheme: InputDecorationTheme(
      filled: true,
      fillColor: AppColors.surface,
      border: OutlineInputBorder(
        borderRadius: BorderRadius.circular(16),
        borderSide: const BorderSide(color: AppColors.border),
      ),
      enabledBorder: OutlineInputBorder(
        borderRadius: BorderRadius.circular(16),
        borderSide: const BorderSide(color: AppColors.border),
      ),
      focusedBorder: OutlineInputBorder(
        borderRadius: BorderRadius.circular(16),
        borderSide: const BorderSide(color: AppColors.amber, width: 1.5),
      ),
      errorBorder: OutlineInputBorder(
        borderRadius: BorderRadius.circular(16),
        borderSide: const BorderSide(color: AppColors.danger),
      ),
      hintStyle: const TextStyle(color: AppColors.textMuted),
      labelStyle: const TextStyle(color: AppColors.textSecondary),
      contentPadding: const EdgeInsets.symmetric(horizontal: 16, vertical: 14),
    ),
    filledButtonTheme: FilledButtonThemeData(
      style: FilledButton.styleFrom(
        backgroundColor: AppColors.amber,
        foregroundColor: Colors.black,
        textStyle: const TextStyle(
          fontFamily: 'Nirmala',
          fontFamilyFallback: ['Roboto', 'sans-serif'],
          fontWeight: FontWeight.w700,
          fontSize: 15,
        ),
        minimumSize: const Size.fromHeight(52),
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(16)),
      ),
    ),
    outlinedButtonTheme: OutlinedButtonThemeData(
      style: OutlinedButton.styleFrom(
        foregroundColor: AppColors.amber,
        side: const BorderSide(color: AppColors.amber, width: 1.2),
        minimumSize: const Size.fromHeight(52),
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(16)),
      ),
    ),
    cardTheme: CardThemeData(
      color: AppColors.surface,
      elevation: 0,
      margin: EdgeInsets.zero,
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.circular(20),
        side: const BorderSide(color: AppColors.border),
      ),
    ),
    navigationBarTheme: NavigationBarThemeData(
      backgroundColor: AppColors.surface,
      surfaceTintColor: Colors.transparent,
      indicatorColor: AppColors.amberTint,
      height: 68,
      labelTextStyle: WidgetStateProperty.resolveWith((states) =>
        states.contains(WidgetState.selected)
          ? const TextStyle(fontSize: 11, fontWeight: FontWeight.w700, color: AppColors.amber)
          : const TextStyle(fontSize: 11, fontWeight: FontWeight.w500, color: AppColors.textSecondary),
      ),
      iconTheme: WidgetStateProperty.resolveWith((states) =>
        states.contains(WidgetState.selected)
          ? const IconThemeData(color: AppColors.amber)
          : const IconThemeData(color: AppColors.textSecondary),
      ),
    ),
    dividerTheme: const DividerThemeData(
      color: AppColors.border,
      thickness: 1,
      space: 1,
    ),
    listTileTheme: const ListTileThemeData(
      iconColor: AppColors.amber,
      shape: RoundedRectangleBorder(borderRadius: BorderRadius.all(Radius.circular(16))),
    ),
    chipTheme: ChipThemeData(
      backgroundColor: AppColors.surfaceRaised,
      selectedColor: AppColors.amber,
      labelStyle: const TextStyle(fontSize: 12),
      shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
      side: const BorderSide(color: AppColors.border),
    ),
    snackBarTheme: const SnackBarThemeData(
      backgroundColor: AppColors.surfaceRaised,
      contentTextStyle: TextStyle(color: AppColors.textPrimary),
      behavior: SnackBarBehavior.floating,
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.all(Radius.circular(16)),
      ),
    ),
    progressIndicatorTheme: const ProgressIndicatorThemeData(
      color: AppColors.amber,
      linearTrackColor: AppColors.surfaceRaised,
    ),
    textSelectionTheme: const TextSelectionThemeData(
      cursorColor: AppColors.amber,
      selectionColor: AppColors.amberDeep,
      selectionHandleColor: AppColors.amber,
    ),
    bottomSheetTheme: const BottomSheetThemeData(
      backgroundColor: AppColors.surface,
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(top: Radius.circular(24)),
      ),
    ),
    segmentedButtonTheme: SegmentedButtonThemeData(
      style: ButtonStyle(
        shape: WidgetStateProperty.all(RoundedRectangleBorder(borderRadius: BorderRadius.circular(14))),
        side: WidgetStateProperty.all(const BorderSide(color: AppColors.border)),
      ),
    ),
  );
}
