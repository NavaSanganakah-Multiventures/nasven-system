// विश्लेषण hub — every deeper reading of a chart, one tap away.

import 'package:flutter/material.dart';
import '../../data/client.dart';
import '../../engine/bhava_chalit.dart';
import '../../engine/chart_calculator.dart';
import '../../engine/ephemeris.dart';
import '../../engine/gochar_phala.dart';
import '../../engine/karakas.dart';
import '../../engine/panchang.dart';
import '../../engine/shadbala.dart';
import '../../engine/sudarshan.dart';
import '../../engine/sun_time_utils.dart';
import '../../engine/tarabal_chandrabal.dart';
import '../../engine/vimsopaka.dart';
import '../../engine/varshaphal.dart';
import '../../engine/yogas.dart';
import '../../theme/design_tokens.dart';
import 'ashtakavarga_screen.dart';
import 'facts_screen.dart';
import 'graha_reference_screen.dart';
import 'varga_screen.dart';
import '../dosha_info_screen.dart';

class AnalysisScreen extends StatefulWidget {
  const AnalysisScreen({super.key, required this.client, required this.d1});

  final Client client;
  final ChartPayload d1;

  @override
  State<AnalysisScreen> createState() => _AnalysisScreenState();
}

class _AnalysisScreenState extends State<AnalysisScreen> {
  void _push(Widget screen) => Navigator.of(context).push(
        MaterialPageRoute<void>(builder: (_) => screen),
      );

  @override
  Widget build(BuildContext context) {
    final ColorScheme colors = Theme.of(context).colorScheme;

    final List<_Tile> tiles = <_Tile>[
      _Tile(Icons.grid_view_rounded, 'वर्ग कुण्डली', 'D2 से D60 तक 16 वर्ग',
          () => _push(VargaScreen(
              d1: widget.d1, clientName: widget.client.name))),
      _Tile(Icons.table_chart_outlined, 'अष्टकवर्ग', 'प्रत्येक ग्रह के बिन्दु और सर्व योग',
          () => _push(AshtakavargaScreen(d1: widget.d1))),
      _Tile(Icons.fitness_center, 'षड्बल', 'स्थान, दिग्, काल, चेष्टा, नैसर्गिक, दृक्',
          () => _push(_shadbala())),
      _Tile(Icons.auto_awesome, 'योग', 'महापुरुष, गजकेसरी, राज योग आदि', () => _push(_yogas())),
      _Tile(Icons.stars_outlined, 'जैमिनी कारक', 'आत्मकारक से दारकारक तक', () => _push(_karakas())),
      _Tile(Icons.workspace_premium_outlined, 'विंशोपक बल',
          'पंद्रह वर्गों में ग्रहों की समग्र शक्ति (20 में से)', () => _push(_vimsopaka())),
      _Tile(Icons.swap_horiz, 'भाव चलित', 'राशि भाव बनाम चलित भाव', () => _push(_bhavaChalit())),
      _Tile(Icons.brightness_7_outlined, 'सुदर्शन चक्र', 'लग्न, चन्द्र और सूर्य से एक साथ',
          () => _push(_sudarshan())),
      _Tile(Icons.calendar_month_outlined, 'वर्षफल', 'सूर्य के वार्षिक प्रवेश की कुण्डली',
          () => _push(_varshaphal())),
      _Tile(Icons.info_outline, 'दोष / मूल जानकारी',
          'राशि, नक्षत्र, पद, पाया, गांडमूल, मंगल दोष, काल सर्प',
          () => _push(DoshaInfoScreen(client: widget.client, d1: widget.d1))),
      _Tile(Icons.route_outlined, 'गोचर फल', 'साढ़े साती, ढैया और गोचर के भाव',
          () => _push(_gocharPhala())),
      _Tile(Icons.menu_book_outlined, 'ग्रह परिचय',
          'रत्न, धातु, वृक्ष, उच्च-नीच और दिशा — स्रोत सहित',
          () => _push(const GrahaReferenceScreen())),
    ];

    return Scaffold(
      appBar: AppBar(title: const Text('विश्लेषण')),
      body: ListView(
        padding: const EdgeInsets.fromLTRB(AppSpace.md, AppSpace.sm, AppSpace.md, AppSpace.xxl),
        children: <Widget>[
          Text(
            '${widget.client.name} की कुण्डली पर आधारित गहन गणनाएँ',
            style: AppType.text.bodySmall?.copyWith(color: colors.onSurfaceVariant),
          ),
          const SizedBox(height: AppSpace.sm),
          for (final _Tile t in tiles) ...<Widget>[
            Card(
              child: InkWell(
                borderRadius: AppRadius.card,
                onTap: t.onTap,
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
                        child: Icon(t.icon, size: 20, color: colors.primary),
                      ),
                      const SizedBox(width: AppSpace.sm),
                      Expanded(
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: <Widget>[
                            Text(t.title, style: AppType.text.titleSmall),
                            Text(t.subtitle,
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
            const SizedBox(height: AppSpace.xs),
          ],
        ],
      ),
    );
  }

  Widget _shadbala() {
    // Shadbala is a birth-moment strength: evaluate at the birth instant,
    // with day/night from the actual sunrise/sunset at the birth place
    // (passing "now" made kala/cheshta describe today, not the native).
    final DateTime? birthUtc = widget.client.tryToUtcDateTime();
    if (birthUtc == null) {
      return const FactsScreen(
        title: 'षड्बल',
        subtitle: 'जन्म तिथि या समय अमान्य है — कृपया जातक का विवरण सुधारें।',
        rows: <FactRow>[],
      );
    }
    final PanchangDetail birthPanchang = PanchangEngine.calculatePanchang(
      utcTime: birthUtc,
      latitude: widget.client.lat,
      longitude: widget.client.lon,
      tzOffsetHours: widget.client.tzOffset,
    );
    final bool? dayBirth = isBirthBetweenSunTimes(
      widget.client.tob,
      birthPanchang.sunriseTime,
      birthPanchang.sunsetTime,
    );
    final ShadbalaResult result = ShadbalaEngine.calculate(
      widget.d1,
      utcTime: birthUtc,
      dayBirth: dayBirth,
    );
    return FactsScreen(
      title: 'षड्बल',
      subtitle: 'कुल बल रूपों में (60 षष्ट्यंश = 1 रूप) · बलवान: ${result.strongest}',
      rows: <FactRow>[
        for (final BalaRow r in result.rows)
          FactRow(
            label: r.grahaHindi,
            value: '${r.rupas.toStringAsFixed(2)} रूप',
            note: 'स्थान ${r.sthana.toStringAsFixed(0)} · दिग् ${r.dig.toStringAsFixed(0)} · '
                'काल ${r.kala.toStringAsFixed(0)} · चेष्टा ${r.cheshta.toStringAsFixed(0)} · '
                'नैसर्गिक ${r.naisargika.toStringAsFixed(0)} · दृक् ${r.drik.toStringAsFixed(0)} · '
                'अपेक्षित ${r.required.toStringAsFixed(2)} रूप',
            tone: r.rupas >= r.required
                ? 1
                : (r.rupas >= r.required * 0.85 ? 0 : 2),
          ),
      ],
      footer: 'सरलीकृत कार्यान्वयन: स्थान-बल में सप्तवर्गज/केन्द्रादि तथा काल-बल के '
          'त्रिभाग/अब्द/मास/वार/होरा उप-भाग अभी सरल हैं — घटक अलग-अलग दिखाए गए हैं '
          'ताकि गणना जाँची जा सके। अपेक्षित रूप BPHS की सापेक्ष माँग को इस सरलीकृत '
          'पैमाने पर लाकर दिए गए हैं (पूर्ण BPHS पैमाना नहीं)।',
    );
  }

  Widget _yogas() {
    final List<Yoga> yogas = YogaEngine.detect(widget.d1);
    return FactsScreen(
      title: 'योग',
      subtitle: 'कुण्डली में मिले ${yogas.length} योग',
      rows: <FactRow>[
        for (final Yoga y in yogas)
          FactRow(label: y.name, value: y.isBenefic ? 'शुभ' : 'विचारणीय', note: y.detail,
              tone: y.isBenefic ? 1 : 2),
      ],
    );
  }

  Widget _vimsopaka() {
    final VimsopakaResult result = VimsopakaEngine.calculate(widget.d1);
    return FactsScreen(
      title: 'विंशोपक बल',
      subtitle: 'शोडशवर्ग भार · सबसे बलवान: ${result.strongest?.grahaHindi ?? '—'} '
          '(${result.strongest?.score.toStringAsFixed(1) ?? '—'}/20)',
      rows: <FactRow>[
        for (final VimsopakaRow r in result.rows)
          FactRow(
            label: r.grahaHindi,
            value: '${r.score.toStringAsFixed(1)} / 20 · ${r.grade}',
            note: 'सर्वोत्तम: ${r.bestVarga} · कमज़ोर: ${r.worstVarga}',
            tone: r.tone,
          ),
      ],
      footer: 'भार: D1 3.5, D9 3, D60 4, D16 2, D2/D3/D30 1, शेष 0.5 — योग 20। '
          'ग्रह की राशि-स्थिति का गुण (उच्च/स्व/मित्र/सम/शत्रु/नीच) भार से गुणा होता है।',
    );
  }

  Widget _karakas() {
    final KarakaResult result = KarakaEngine.calculate(widget.d1);
    return FactsScreen(
      title: 'जैमिनी कारक',
      subtitle: 'आत्मकारक: ${result.atmakaraka?.grahaHindi ?? '—'}',
      rows: <FactRow>[
        for (final Karaka k in result.karakas)
          FactRow(
            label: '${k.nameHindi} (${k.shortName})',
            value: k.grahaHindi,
            note: '${k.meaning} · अंश ${k.degrees.toStringAsFixed(2)}°',
          ),
      ],
      footer: 'राहु का अंश 30° में से घटाकर गिना जाता है (जैमिनी परंपरा)।',
    );
  }

  Widget _bhavaChalit() {
    final BhavaChalitResult result = BhavaChalitEngine.calculate(widget.d1);
    return FactsScreen(
      title: 'भाव चलित',
      subtitle: 'लग्न ${result.lagnaLongitude.toStringAsFixed(2)}° से 30° के भाव',
      rows: <FactRow>[
        for (final BhavaRow r in result.rows)
          FactRow(
            label: r.bodyHindi,
            value: '${BhavaChalitEngine.bhavaName(r.bhava)} भाव',
            note: 'राशि ${r.rashiName} · राशि-भाव ${r.rashiHouse}'
                '${r.shifted ? ' · चलित में बदला' : ''}',
            tone: r.shifted ? 2 : 0,
          ),
      ],
      footer: 'जहाँ राशि-भाव और चलित भाव अलग हैं, वहाँ ग्रह का फल सीमा पर माना जाता है।',
    );
  }

  Widget _sudarshan() {
    final SudarshanResult result = SudarshanEngine.calculate(widget.d1);
    return FactsScreen(
      title: 'सुदर्शन चक्र',
      subtitle: 'लग्न ${result.lagnaRashi} · चन्द्र ${result.moonRashi} · सूर्य ${result.sunRashi}',
      rows: <FactRow>[
        for (final SudarshanRow r in result.rows)
          FactRow(
            label: r.bodyHindi,
            value: 'ल${r.fromLagna} · च${r.fromMoon} · सू${r.fromSun}',
            note: '${r.rashiName}${r.agrees ? ' · तीनों से एक ही भाव' : ''}',
            tone: r.agrees ? 1 : 0,
          ),
      ],
      footer: 'ल = लग्न से भाव, च = चन्द्र से भाव, सू = सूर्य से भाव।',
    );
  }

  Widget _varshaphal() {
    final DateTime? birthUtc = widget.client.tryToUtcDateTime();
    if (birthUtc == null) {
      return const FactsScreen(
        title: 'वर्षफल',
        subtitle: 'जन्म तिथि या समय अमान्य है — कृपया जातक का विवरण सुधारें।',
        rows: <FactRow>[],
      );
    }
    final PlanetPosition? sun = widget.d1.planets['sun'];
    if (sun == null) return const FactsScreen(title: 'वर्षफल', rows: <FactRow>[]);
    final VarshaphalResult result = VarshaphalEngine.calculate(
      birthUtc: birthUtc,
      natalSunLon: sun.nirayanaLon,
      latitude: widget.client.lat,
      longitude: widget.client.lon,
    );
    final DateTime local =
        result.returnUtc.add(Duration(minutes: (widget.client.tzOffset * 60).round()));
    final ChartPayload chart = result.chart;
    return FactsScreen(
      title: 'वर्षफल ${result.yearNumber}',
      subtitle: 'सूर्य के वार्षिक प्रवेश पर बनी कुण्डली',
      rows: <FactRow>[
        FactRow(
          label: 'प्रवेश समय',
          value: '${local.day}/${local.month}/${local.year} '
              '${local.hour.toString().padLeft(2, '0')}:${local.minute.toString().padLeft(2, '0')}',
        ),
        FactRow(label: 'वर्ष लग्न', value: chart.planets['lagna']?.rashiName ?? '—'),
        FactRow(
          label: 'सूर्य',
          value: '${chart.planets['sun']?.rashiName ?? '—'} '
              '${chart.planets['sun']?.formattedDegree ?? ''}',
        ),
        FactRow(label: 'चन्द्र', value: chart.planets['moon']?.rashiName ?? '—'),
        FactRow(label: 'वर्षेश', value: _yearLord(chart)),
      ],
      footer: 'सूर्य-प्रवेश का समय निकटतम सेकंड तक द्विभाजन विधि से निकाला गया है।',
    );
  }

  String _yearLord(ChartPayload chart) {
    const List<String> lords = <String>[
      'मंगल', 'शुक्र', 'बुध', 'चन्द्र', 'सूर्य', 'बुध',
      'शुक्र', 'मंगल', 'गुरु', 'शनि', 'शनि', 'गुरु',
    ];
    final int rashi = chart.planets['lagna']?.rashi ?? 1;
    return lords[rashi - 1];
  }

  Widget _gocharPhala() {
    final ChartPayload transit = ChartCalculator.computeChart(
      type: ChartType.d1,
      utcTime: DateTime.now().toUtc(),
      latitude: widget.client.lat,
      longitude: widget.client.lon,
    );
    final GocharPhalaResult result =
        GocharPhalaEngine.calculate(natal: widget.d1, transit: transit);
    final TarabalChandrabalResult moonBala =
        TarabalChandrabalEngine.calculate(natal: widget.d1, transit: transit);
    final tarabal = moonBala.tarabal;
    final chandrabal = moonBala.chandrabal;

    return FactsScreen(
      title: 'गोचर फल',
      subtitle: 'जन्म-चन्द्र ${result.moonRashiName} से गोचर की स्थिति',
      rows: <FactRow>[
        for (final GocharStatus s in result.statuses)
          FactRow(
            label: s.title,
            value: s.isActive ? 'सक्रिय' : 'नहीं',
            note: s.detail,
            tone: s.severity >= 3 ? 3 : (s.severity >= 1 ? 2 : 1),
          ),
        if (tarabal != null)
          FactRow(
            label: 'ताराबल',
            value: '${tarabal.taraName} (${tarabal.quality})',
            note: tarabal.detail,
            tone: tarabal.auspicious == true ? 1 : 2,
          ),
        if (chandrabal != null)
          FactRow(
            label: 'चन्द्रबल',
            value: chandrabal.category,
            note: chandrabal.detail,
            tone: chandrabal.category == 'निर्बल'
                ? 3
                : (chandrabal.category == 'मध्यम' ? 2 : 1),
          ),
        for (final TransitRow r in result.rows)
          FactRow(
            label: r.grahaHindi,
            value: '${r.houseFromMoon}वाँ भाव',
            note: '${r.rashiName}${r.retrograde ? ' · वक्री' : ''}',
          ),
      ],
      footer: 'साढ़े साती = शनि जन्म-चन्द्र से 12, 1 या 2 भाव में; ढैया = 4 या 8 भाव में। '
          'ताराबल = जन्म नक्षत्र से गोचर चन्द्र का तारा; चन्द्रबल = जन्म-चन्द्र से चन्द्र का भाव।',
    );
  }
}

class _Tile {
  const _Tile(this.icon, this.title, this.subtitle, this.onTap);

  final IconData icon;
  final String title;
  final String subtitle;
  final VoidCallback onTap;
}
