// Smoke tests for the Research screen and the sky-map painter.

import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:nasven_astrology_offline/engine/sky_frame.dart';
import 'package:nasven_astrology_offline/screens/research/research_screen.dart';
import 'package:nasven_astrology_offline/widgets/sky_map_view.dart';

void main() {
  testWidgets('Research screen shows its three tabs and the table header',
      (WidgetTester tester) async {
    await tester.pumpWidget(const MaterialApp(home: ResearchScreen()));
    await tester.pump();

    expect(find.text('ग्रह स्पष्ट'), findsWidgets);
    expect(find.text('आकाश मानचित्र'), findsWidgets);
    expect(find.text('गणना'), findsWidgets);
    expect(find.text('स्पष्ट'), findsWidgets);
    expect(find.text('मध्यम'), findsWidgets);
    expect(find.text('मंदोच्च'), findsWidgets);
    expect(find.text('शीघ्रोच्च'), findsWidgets);
    expect(tester.takeException(), isNull);
  });

  testWidgets('Sky map view paints a frame without exceptions',
      (WidgetTester tester) async {
    final SkyFrame frame = buildSkyFrame(SkyFrameArgs(
      utcMs: DateTime.utc(2026, 10, 16, 9, 47, 35).millisecondsSinceEpoch,
      latitude: 23.85,
      longitude: 77.03,
    ));

    await tester.pumpWidget(MaterialApp(
      home: Scaffold(
        body: SingleChildScrollView(child: SkyMapView(frame: frame)),
      ),
    ));
    await tester.pump();

    expect(find.byType(SkyMapView), findsOneWidget);
    expect(tester.takeException(), isNull);
  });
}
