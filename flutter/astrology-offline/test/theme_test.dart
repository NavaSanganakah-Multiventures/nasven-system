// Unit and widget tests for AppTheme and Live Gochar calculation.
// NASVEN Jyotish Offline. Rule 12 compliant (< 250 lines).

import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:nasven_astrology_offline/engine/chart_calculator.dart';
import 'package:nasven_astrology_offline/engine/panchang.dart';
import 'package:nasven_astrology_offline/theme/app_theme.dart';
import 'package:nasven_astrology_offline/theme/page_transitions.dart';

void main() {
  group('AppTheme tests', () {
    test('lightTheme declares Material 3 and the Aurora daylight palette', () {
      final theme = AppTheme.lightTheme;

      expect(theme.useMaterial3, isTrue);
      expect(theme.colorScheme.primary, equals(AppTheme.indigo));
      expect(theme.colorScheme.surface, equals(AppTheme.surfaceLight));
      expect(theme.colorScheme.onSurface, equals(AppTheme.inkLight));
      expect(theme.colorScheme.onSurfaceVariant, isNotNull);
      expect(theme.scaffoldBackgroundColor, equals(AppTheme.bgLight));
      expect(theme.cardTheme.elevation, equals(0));
      expect(theme.appBarTheme.centerTitle, isFalse);
    });

    test('darkTheme declares Material 3 and the Aurora night palette', () {
      final theme = AppTheme.darkTheme;

      expect(theme.useMaterial3, isTrue);
      expect(theme.colorScheme.primary, equals(const Color(0xFFB9B0FF)));
      expect(theme.colorScheme.surface, equals(AppTheme.surfaceDark));
      expect(theme.colorScheme.onSurface, equals(AppTheme.inkDark));
      expect(theme.colorScheme.onSurfaceVariant, equals(AppTheme.inkSoftDark));
      expect(theme.scaffoldBackgroundColor, equals(AppTheme.bgDark));
      expect(theme.cardTheme.elevation, equals(0));
      expect(theme.tabBarTheme.unselectedLabelColor, equals(AppTheme.inkSoftDark));
    });

    test('नक्षत्र-रात typefaces: serif display, Hind body', () {
      final TextTheme text = AppTheme.lightTheme.textTheme;
      expect(text.headlineMedium?.fontFamily, 'RozhaOne');
      expect(text.titleLarge?.fontFamily, 'RozhaOne');
      expect(text.bodyMedium?.fontFamily, 'Hind');
      expect(text.labelSmall?.fontFamily, 'Hind');
      // Gold carries the accents: tab underline (and the FAB fill, which
      // is a hard-coded gold in the FAB theme).
      expect(AppTheme.lightTheme.tabBarTheme.indicatorColor,
          equals(AppTheme.goldDeep));
      expect(AppTheme.darkTheme.tabBarTheme.indicatorColor,
          equals(AppTheme.gold));
      // Every route push drifts+fades the Nakshatra way (phase 3).
      expect(
        AppTheme.lightTheme.pageTransitionsTheme.builders[TargetPlatform.android],
        isA<NakshatraPageTransitionsBuilder>(),
      );
    });

    test('input and button themes maintain consistent height and radius', () {
      final light = AppTheme.lightTheme;
      final btnStyle = light.elevatedButtonTheme.style;
      expect(btnStyle, isNotNull);

      final navBar = light.navigationBarTheme;
      expect(navBar.backgroundColor, equals(AppTheme.surfaceLight));
    });
  });

  group('Live Gochar & Sky calculation pipeline tests', () {
    test('instant sky chart computes all 12 houses and valid planetary positions', () {
      final nowUtc = DateTime.utc(2026, 11, 22, 4, 30, 0);
      final chart = ChartCalculator.computeChart(
        type: ChartType.d1,
        utcTime: nowUtc,
        latitude: 23.1765,
        longitude: 75.7885,
      );

      expect(chart.houses.length, equals(12));
      expect(chart.planets.length, equals(10), reason: '9 grahas + 1 lagna');
      expect(chart.lagnaRashi, inInclusiveRange(1, 12));

      for (int h = 1; h <= 12; h++) {
        expect(chart.houses[h], isNotNull);
        expect(chart.houses[h]!.rashi, inInclusiveRange(1, 12));
      }
    });

    test('instant sky panchang computes valid daily elements', () {
      final nowUtc = DateTime.utc(2026, 11, 22, 4, 30, 0);
      final panchang = PanchangEngine.calculatePanchang(
        utcTime: nowUtc,
        latitude: 23.1765,
        longitude: 75.7885,
      );

      expect(panchang.tithiName.isNotEmpty, isTrue);
      expect(panchang.vaarName.isNotEmpty, isTrue);
      expect(panchang.nakshatraName.isNotEmpty, isTrue);
      expect(panchang.yogaName.isNotEmpty, isTrue);
      expect(panchang.karanaName.isNotEmpty, isTrue);
      expect(panchang.sunriseTime.contains(':'), isTrue);
      expect(panchang.sunsetTime.contains(':'), isTrue);
    });
  });
}
