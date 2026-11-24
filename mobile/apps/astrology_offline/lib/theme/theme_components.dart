// NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
//
// Component themes, built from the tokens.
//
// Kept apart from app_theme.dart so that file stays a short, readable
// statement of intent (colours + which components are themed) instead of
// 200 lines of widget configuration. Rule 12 compliant (< 250 lines).

import 'package:flutter/material.dart';
import 'design_tokens.dart';

/// App bar, navigation bar and tab bar — the chrome around the content.
class ChromeTheme {
  const ChromeTheme._();

  static AppBarTheme appBar(ColorScheme c) => AppBarTheme(
        backgroundColor: c.surface,
        foregroundColor: c.onSurface,
        surfaceTintColor: Colors.transparent,
        elevation: 0,
        scrolledUnderElevation: 0.5,
        centerTitle: false,
        titleTextStyle: AppType.text.titleLarge?.copyWith(color: c.onSurface),
      );

  static NavigationBarThemeData navigationBar(ColorScheme c) => NavigationBarThemeData(
        backgroundColor: c.surface,
        surfaceTintColor: Colors.transparent,
        indicatorColor: c.primary.withValues(alpha: 0.14),
        elevation: 0,
        height: 68,
        labelBehavior: NavigationDestinationLabelBehavior.alwaysShow,
        labelTextStyle: WidgetStateProperty.resolveWith((states) {
          final selected = states.contains(WidgetState.selected);
          return AppType.text.labelSmall?.copyWith(
            color: selected ? c.primary : c.onSurfaceVariant,
            fontWeight: selected ? FontWeight.w700 : FontWeight.w500,
          );
        }),
        iconTheme: WidgetStateProperty.resolveWith((states) {
          final selected = states.contains(WidgetState.selected);
          return IconThemeData(size: 24, color: selected ? c.primary : c.onSurfaceVariant);
        }),
      );

  static TabBarThemeData tabBar(ColorScheme c) => TabBarThemeData(
        labelColor: c.primary,
        unselectedLabelColor: c.onSurfaceVariant,
        indicatorColor: c.primary,
        indicatorSize: TabBarIndicatorSize.tab,
        dividerColor: c.outlineVariant,
        labelStyle: AppType.text.labelMedium,
        unselectedLabelStyle: AppType.text.labelMedium?.copyWith(fontWeight: FontWeight.w500),
      );
}

/// Cards, tiles and dividers — the containers content sits in.
class SurfaceTheme {
  const SurfaceTheme._();

  static CardThemeData card(ColorScheme c) => CardThemeData(
        color: c.surface,
        surfaceTintColor: Colors.transparent,
        elevation: 0,
        margin: EdgeInsets.zero,
        shape: RoundedRectangleBorder(
          borderRadius: AppRadius.card,
          side: BorderSide(color: c.outlineVariant, width: AppSize.hairline),
        ),
      );

  static ListTileThemeData listTile(ColorScheme c) => ListTileThemeData(
        iconColor: c.onSurfaceVariant,
        textColor: c.onSurface,
        titleTextStyle: AppType.text.titleMedium,
        subtitleTextStyle: AppType.text.bodySmall?.copyWith(color: c.onSurfaceVariant),
        contentPadding: const EdgeInsets.symmetric(
          horizontal: AppSpace.md,
          vertical: AppSpace.xs,
        ),
        shape: const RoundedRectangleBorder(borderRadius: AppRadius.button),
      );

  static DividerThemeData divider(ColorScheme c) => DividerThemeData(
        color: c.outlineVariant,
        thickness: AppSize.hairline,
        space: AppSpace.lg,
      );

  static ChipThemeData chip(ColorScheme c) => ChipThemeData(
        backgroundColor: c.surfaceContainerHighest.withValues(alpha: 0.5),
        side: BorderSide(color: c.outlineVariant, width: AppSize.hairline),
        labelStyle: AppType.text.labelSmall?.copyWith(color: c.onSurface),
        padding: const EdgeInsets.symmetric(horizontal: AppSpace.xs, vertical: 2),
        shape: const RoundedRectangleBorder(borderRadius: AppRadius.chip),
      );
}

/// Inputs, buttons and feedback — everything the user touches.
class ControlTheme {
  const ControlTheme._();

  static InputDecorationTheme input(ColorScheme c) {
    OutlineInputBorder border(Color color, double width) => OutlineInputBorder(
          borderRadius: AppRadius.button,
          borderSide: BorderSide(color: color, width: width),
        );

    return InputDecorationTheme(
      filled: true,
      fillColor: c.surfaceContainerHighest.withValues(alpha: 0.35),
      contentPadding: const EdgeInsets.symmetric(
        horizontal: AppSpace.md,
        vertical: AppSpace.sm + 2,
      ),
      hintStyle: AppType.text.bodyMedium?.copyWith(color: c.onSurfaceVariant),
      labelStyle: AppType.text.bodyMedium?.copyWith(color: c.onSurfaceVariant),
      border: border(c.outlineVariant, AppSize.hairline),
      enabledBorder: border(c.outlineVariant, AppSize.hairline),
      focusedBorder: border(c.primary, AppSize.focusLine),
      errorBorder: border(c.error, AppSize.hairline),
      focusedErrorBorder: border(c.error, AppSize.focusLine),
    );
  }

  static ElevatedButtonThemeData elevatedButton(ColorScheme c) => ElevatedButtonThemeData(
        style: ElevatedButton.styleFrom(
          backgroundColor: c.primary,
          foregroundColor: c.onPrimary,
          disabledBackgroundColor: c.onSurface.withValues(alpha: 0.12),
          disabledForegroundColor: c.onSurface.withValues(alpha: 0.38),
          minimumSize: const Size.fromHeight(AppSize.buttonHeight),
          elevation: 0,
          shape: const RoundedRectangleBorder(borderRadius: AppRadius.button),
          textStyle: AppType.text.labelLarge,
        ),
      );

  static OutlinedButtonThemeData outlinedButton(ColorScheme c) => OutlinedButtonThemeData(
        style: OutlinedButton.styleFrom(
          foregroundColor: c.primary,
          minimumSize: const Size.fromHeight(AppSize.buttonHeight),
          side: BorderSide(color: c.primary, width: 1.2),
          shape: const RoundedRectangleBorder(borderRadius: AppRadius.button),
          textStyle: AppType.text.labelLarge,
        ),
      );

  static TextButtonThemeData textButton(ColorScheme c) => TextButtonThemeData(
        style: TextButton.styleFrom(
          foregroundColor: c.primary,
          minimumSize: const Size(0, 44),
          textStyle: AppType.text.labelMedium,
        ),
      );

  static SnackBarThemeData snackBar(ColorScheme c) => SnackBarThemeData(
        backgroundColor: c.inverseSurface,
        contentTextStyle: AppType.text.bodyMedium?.copyWith(color: c.onInverseSurface),
        actionTextColor: c.inversePrimary,
        behavior: SnackBarBehavior.floating,
        shape: const RoundedRectangleBorder(borderRadius: AppRadius.button),
        insetPadding: const EdgeInsets.all(AppSpace.md),
      );

  static DialogThemeData dialog(ColorScheme c) => DialogThemeData(
        backgroundColor: c.surface,
        surfaceTintColor: Colors.transparent,
        shape: const RoundedRectangleBorder(borderRadius: AppRadius.sheet),
        titleTextStyle: AppType.text.headlineSmall?.copyWith(color: c.onSurface),
        contentTextStyle: AppType.text.bodyMedium?.copyWith(color: c.onSurfaceVariant),
      );
}
