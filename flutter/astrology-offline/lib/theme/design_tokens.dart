// NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
//
// Design tokens — the one place a visual value is decided.
//
// Every spacing, radius, duration and type size in the app should come from
// here. Before this file the same numbers (16, 12, 1.8) were repeated in light
// and dark themes and in screens, so a change meant hunting all of them and
// usually missing half. Now a change is one line.
//
// Rule 12 compliant (< 250 lines).

import 'package:flutter/material.dart';

class AppSpace {
  const AppSpace._();

  /// 4 — hairline gaps inside a dense row.
  static const double xxs = 4;

  /// 8 — between a label and its value.
  static const double xs = 8;

  /// 12 — between related controls.
  static const double sm = 12;

  /// 16 — the default gap. Screen padding uses this.
  static const double md = 16;

  /// 20 — inside a card that holds a heading.
  static const double lg = 20;

  /// 28 — between sections.
  static const double xl = 28;

  /// 40 — above a screen's first block, below the last.
  static const double xxl = 40;

  /// Screen edge padding. Wide enough that text never touches the bezel.
  static const EdgeInsets screen = EdgeInsets.symmetric(horizontal: md);

  /// Inside a card.
  static const EdgeInsets card = EdgeInsets.all(lg);
}

class AppRadius {
  const AppRadius._();

  /// 10 — chips, small badges.
  static const double sm = 10;

  /// 14 — inputs and buttons.
  static const double md = 14;

  /// 18 — cards.
  static const double lg = 18;

  /// 24 — sheets and dialogs.
  static const double xl = 24;

  static const BorderRadius card = BorderRadius.all(Radius.circular(lg));
  static const BorderRadius button = BorderRadius.all(Radius.circular(md));
  static const BorderRadius chip = BorderRadius.all(Radius.circular(sm));
  static const BorderRadius sheet = BorderRadius.all(Radius.circular(xl));
}

class AppDuration {
  const AppDuration._();

  /// 120ms — colour and opacity changes.
  static const Duration fast = Duration(milliseconds: 120);

  /// 220ms — layout and size changes.
  static const Duration normal = Duration(milliseconds: 220);

  /// 380ms — sheet and page transitions.
  static const Duration slow = Duration(milliseconds: 380);
}

class AppSize {
  const AppSize._();

  /// Minimum height of a primary action. 48 keeps it inside a thumb's reach.
  static const double buttonHeight = 50;

  /// Border width of an unfocused input or a card edge.
  static const double hairline = 1;

  /// Border width of a focused input.
  static const double focusLine = 1.8;

  /// Chart and avatar circles.
  static const double avatar = 44;
}

/// Type scale.
///
/// The line heights are deliberately generous. Devanagari glyphs carry matras
/// above and below the baseline, so the Material default (1.2–1.4) makes Hindi
/// text look cramped and collide between lines. 1.45–1.6 is the smallest that
/// reads cleanly at these sizes.
class AppType {
  const AppType._();

  /// "नक्षत्र-रात" typefaces (bundled, OFL — see pubspec `fonts:`).
  /// Rozha One is a Devanagari display serif with a single strong weight;
  /// Hind is the humanist Devanagari workhorse for body text. Headlines in
  /// serif + body in Hind is the app's typographic signature — the system
  /// font alone made every screen look like any other Material app.
  static const String displayFamily = 'RozhaOne';
  static const String bodyFamily = 'Hind';

  /// Tabular figures so degrees, dates and counts align in dense tables.
  static const List<FontFeature> tabular = <FontFeature>[FontFeature('tnum')];

  static const TextTheme text = TextTheme(
    displaySmall: TextStyle(fontFamily: displayFamily, fontSize: 30, height: 1.32, fontWeight: FontWeight.w400, letterSpacing: -0.4),
    headlineMedium: TextStyle(fontFamily: displayFamily, fontSize: 24, height: 1.38, fontWeight: FontWeight.w400, letterSpacing: -0.2),
    headlineSmall: TextStyle(fontFamily: displayFamily, fontSize: 20, height: 1.40, fontWeight: FontWeight.w400),
    titleLarge: TextStyle(fontFamily: displayFamily, fontSize: 18, height: 1.42, fontWeight: FontWeight.w400),
    titleMedium: TextStyle(fontFamily: bodyFamily, fontSize: 16, height: 1.45, fontWeight: FontWeight.w600, fontFeatures: tabular),
    titleSmall: TextStyle(fontFamily: bodyFamily, fontSize: 14, height: 1.45, fontWeight: FontWeight.w600, fontFeatures: tabular),
    bodyLarge: TextStyle(fontFamily: bodyFamily, fontSize: 16, height: 1.58, fontFeatures: tabular),
    bodyMedium: TextStyle(fontFamily: bodyFamily, fontSize: 14, height: 1.58, fontFeatures: tabular),
    bodySmall: TextStyle(fontFamily: bodyFamily, fontSize: 12.5, height: 1.52, fontFeatures: tabular),
    labelLarge: TextStyle(fontFamily: bodyFamily, fontSize: 15, height: 1.30, fontWeight: FontWeight.w600, fontFeatures: tabular),
    labelMedium: TextStyle(fontFamily: bodyFamily, fontSize: 13, height: 1.30, fontWeight: FontWeight.w600, fontFeatures: tabular),
    labelSmall: TextStyle(fontFamily: bodyFamily, fontSize: 11.5, height: 1.30, fontWeight: FontWeight.w500, letterSpacing: 0.3, fontFeatures: tabular),
  );
}
