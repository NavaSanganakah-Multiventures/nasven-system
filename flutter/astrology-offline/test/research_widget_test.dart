// Smoke tests for the Research screen and the sky-map painter.

import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:nasven_astrology_offline/engine/sky_frame.dart';
import 'package:nasven_astrology_offline/screens/research/research_screen.dart';
import 'package:nasven_astrology_offline/widgets/sky_map_geometry.dart';
import 'package:nasven_astrology_offline/widgets/sky_map_view.dart';
import 'package:nasven_astrology_offline/widgets/sky_search_sheet.dart';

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

  testWidgets('Sky search sheet lists and filters deep-sky objects',
      (WidgetTester tester) async {
    final SkyFrame frame = buildSkyFrame(SkyFrameArgs(
      utcMs: DateTime.utc(2026, 10, 16, 9, 47, 35).millisecondsSinceEpoch,
      latitude: 23.85,
      longitude: 77.03,
    ));
    SkyTarget? selected;

    await tester.pumpWidget(MaterialApp(
      home: Scaffold(
        body: Builder(
          builder: (BuildContext context) => ElevatedButton(
            onPressed: () async {
              selected = await showSkySearch(context, frame);
            },
            child: const Text('खोजें'),
          ),
        ),
      ),
    ));

    await tester.tap(find.text('खोजें'));
    await tester.pumpAndSettle();

    // The sheet lists grahas first, so scroll down to the deep-sky section
    // instead of assuming it fits above the fold on a 600px test surface.
    final Finder sheetList = find.descendant(
      of: find.byType(ListView),
      matching: find.byType(Scrollable),
    );
    await tester.scrollUntilVisible(
      find.text('दीप-स्काई पुंज (DSO)'),
      200,
      scrollable: sheetList,
    );
    expect(find.text('दीप-स्काई पुंज (DSO)'), findsOneWidget);

    await tester.scrollUntilVisible(
      find.text('M45 · कृत्तिका पुंज'),
      100,
      scrollable: sheetList,
    );
    expect(find.text('M45 · कृत्तिका पुंज'), findsOneWidget);

    await tester.enterText(find.byType(TextField), 'Andromeda');
    await tester.pumpAndSettle();

    expect(find.text('M31 · देवयानी आकाशगंगा'), findsOneWidget);
    expect(find.text('M45 · कृत्तिका पुंज'), findsNothing);

    await tester.tap(find.text('M31 · देवयानी आकाशगंगा'));
    await tester.pumpAndSettle();

    expect(selected, isNotNull);
    expect(selected!.name, 'M31 देवयानी आकाशगंगा');
    expect(tester.takeException(), isNull);
  });

  testWidgets('Tapping a deep-sky object opens its inspect card',
      (WidgetTester tester) async {
    final SkyFrame frame = buildSkyFrame(SkyFrameArgs(
      utcMs: DateTime.utc(2026, 10, 16, 9, 47, 35).millisecondsSinceEpoch,
      latitude: 23.85,
      longitude: 77.03,
    ));

    await tester.pumpWidget(MaterialApp(
      home: Scaffold(
        body: Center(
          child: SizedBox(
            width: 400,
            child: SingleChildScrollView(child: SkyMapView(frame: frame)),
          ),
        ),
      ),
    ));
    await tester.pump();

    final Finder map = find.byType(AspectRatio);
    final RenderBox box = tester.renderObject(map);
    final SkyGlobeCamera camera = SkyGlobeCamera.fromAltAz(
      azimuth: frame.lagnaAzimuth,
      altitude: frame.lagnaAltitude.clamp(-60.0, 80.0),
      size: box.size,
      zoom: 1.0,
    );

    SkyDeepSkyObject? target;
    Offset? point;
    for (final SkyDeepSkyObject dso in frame.deepSkyObjects) {
      if (dso.altitude < 0) continue;
      final SkyProjected projected = camera.project(dso.altitude, dso.azimuth);
      if (!projected.front) continue;
      final Offset p = projected.offset;
      // Keep clear of the search button, the camera badge and the edge.
      if (p.dx < 50 || p.dy < 50) continue;
      if (p.dx > box.size.width - 50 || p.dy > box.size.height - 50) continue;
      // Bodies win a tap within 26px and stars within 18px; stay clear of both.
      bool nearOther = false;
      for (final SkyBody b in frame.bodies) {
        final SkyProjected q = camera.project(b.altitude, b.azimuth);
        if (q.front && (q.offset - p).distance < 32) nearOther = true;
      }
      for (final SkyStar s in frame.stars) {
        final SkyProjected q = camera.project(s.altitude, s.azimuth);
        if (q.front && (q.offset - p).distance < 32) nearOther = true;
      }
      if (nearOther) continue;
      target = dso;
      point = p;
      break;
    }

    expect(target, isNotNull, reason: 'expected a visible, uncrowded DSO');
    await tester.tapAt(box.localToGlobal(point!));
    await tester.pump();

    expect(find.textContaining(target!.nameHindi), findsOneWidget);
    expect(tester.takeException(), isNull);
  });
}
