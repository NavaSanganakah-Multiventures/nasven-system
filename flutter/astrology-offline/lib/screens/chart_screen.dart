// Chart Screen with Vedic Tabs (D1, Moon, D9, D7, D10, D30 and more).
// NASVEN Jyotish Offline.

import 'package:flutter/material.dart';

import 'analysis/analysis_screen.dart';
import 'natal_gochar_screen.dart';
import '../data/chart_repository.dart';
import '../data/client.dart';
import '../engine/chart_calculator.dart';
import '../engine/dasha.dart';
import '../engine/panchang.dart';
import '../engine/varga.dart';
import '../theme/design_tokens.dart';
import 'client_form_screen.dart';
import 'report_preview_screen.dart';
import 'research/research_screen.dart';
import 'dosha_info_screen.dart';
import 'tabs/chart_view_tab.dart';
import 'tabs/chara_dasha_tab.dart';
import 'tabs/dasha_tab.dart';
import 'tabs/grahas_tab.dart';
import 'tabs/panchang_tab.dart';

class ChartScreen extends StatefulWidget {
  const ChartScreen({super.key, required this.client, this.heroTag});

  final Client client;

  /// Shared-element tag of the avatar the user tapped (list or आज tab).
  /// Null = no flight source (opened from form/detail), destination hero
  /// simply appears without animating.
  final String? heroTag;

  @override
  State<ChartScreen> createState() => _ChartScreenState();
}

class _ChartScreenState extends State<ChartScreen> {
  late final ChartPayload _d1Chart;
  late final ChartPayload _moonChart;
  late final ChartPayload _d9Chart;
  late final ChartPayload _d7Chart;
  late final ChartPayload _d10Chart;
  late final ChartPayload _d30Chart;
  late final ChartPayload _gocharChart;
  late final DashaTreeResult _dashaResult;
  late final PanchangDetail _panchang;
  final _repo = ChartRepository();
  bool _loading = true;
  String? _error;

  @override
  void initState() {
    super.initState();
    _loadAll();
  }

  /// Charts are cached per client and per engine build. A stored payload from
  /// another build is recomputed, never shown as if it were current.
  Future<void> _loadAll() async {
    final DateTime? birthUtc = widget.client.tryToUtcDateTime();
    if (birthUtc == null) {
      if (mounted) {
        setState(() {
          _loading = false;
          _error = 'जन्म तिथि या समय अमान्य है — कृपया जातक का विवरण सुधारें।';
        });
      }
      return;
    }
    final lat = widget.client.lat;
    final lon = widget.client.lon;

    ChartPayload compute(ChartType type, {DateTime? at}) =>
        ChartCalculator.computeChart(
          type: type,
          utcTime: at ?? birthUtc,
          latitude: lat,
          longitude: lon,
        );

    Future<ChartPayload> resolve(ChartType type) async {
      final chart = compute(type);
      final clientId = widget.client.id;
      if (clientId == null) return chart;
      try {
        return await _repo.resolve(
          clientId: clientId,
          chartType: chart.chartType,
          compute: () => chart,
        );
      } catch (_) {
        // A cache that cannot be read must never block the chart itself.
        return chart;
      }
    }

    final charts = await Future.wait([
      resolve(ChartType.d1),
      resolve(ChartType.moon),
      resolve(ChartType.d9),
    ]);

    _d1Chart = charts[0];
    _moonChart = charts[1];
    _d9Chart = charts[2];
    _d7Chart = VargaEngine.buildChart(_d1Chart, 7);
    _d10Chart = VargaEngine.buildChart(_d1Chart, 10);
    _d30Chart = VargaEngine.buildChart(_d1Chart, 30);
    _gocharChart = compute(ChartType.d1, at: DateTime.now().toUtc());

    final moonPos = _d1Chart.planets['moon']!;
    _dashaResult = DashaEngine.calculateVimshottari(
      birthDateUtc: birthUtc,
      moonNirayanaLon: moonPos.nirayanaLon,
      targetDateUtc: DateTime.now().toUtc(),
    );

    _panchang = PanchangEngine.calculatePanchang(
      utcTime: birthUtc,
      latitude: lat,
      longitude: lon,
      tzOffsetHours: widget.client.tzOffset,
    );

    if (mounted) setState(() => _loading = false);
  }

  @override
  Widget build(BuildContext context) {
    if (_loading) {
      return const Scaffold(body: Center(child: CircularProgressIndicator()));
    }
    if (_error != null) {
      return Scaffold(
        appBar: AppBar(title: const Text('कुण्डली')),
        body: Center(
          child: Padding(
            padding: const EdgeInsets.all(24),
            child: Text(_error!, textAlign: TextAlign.center),
          ),
        ),
      );
    }

    return DefaultTabController(
      length: 11,
      child: Scaffold(
        appBar: AppBar(
          leadingWidth: 104,
          leading: Row(
            mainAxisSize: MainAxisSize.min,
            children: <Widget>[
              IconButton(
                tooltip: 'वापस',
                icon: const Icon(Icons.arrow_back),
                onPressed: () => Navigator.of(context).pop(),
              ),
              Hero(
                tag: widget.heroTag ?? 'jatak-avatar-list-${widget.client.id ?? widget.client.name}',
                child: CircleAvatar(
                  radius: 17,
                  backgroundColor: Theme.of(context)
                      .colorScheme
                      .primary
                      .withValues(alpha: 0.12),
                  child: Text(
                    widget.client.name.isNotEmpty
                        ? widget.client.name.characters.first
                        : 'ज',
                    style: AppType.text.titleSmall?.copyWith(
                      color: Theme.of(context).colorScheme.primary,
                    ),
                  ),
                ),
              ),
            ],
          ),
          title: Text('${widget.client.name} — कुण्डली'),
          actions: <Widget>[
            IconButton(
              tooltip: 'जन्म विवरण सुधारें',
              icon: const Icon(Icons.edit_outlined),
              onPressed: () async {
                final Client? updated =
                    await Navigator.of(context).push<Client>(
                  MaterialPageRoute(
                    builder: (_) => ClientFormScreen(client: widget.client),
                  ),
                );
                if (updated == null || !context.mounted) return;
                Navigator.of(context).pushReplacement(
                  MaterialPageRoute<void>(
                    builder: (_) => ChartScreen(client: updated),
                  ),
                );
              },
            ),
            IconButton(
              tooltip: 'रिपोर्ट (प्रिंट / PDF)',
              icon: const Icon(Icons.print_outlined),
              onPressed: () => Navigator.of(context).push(
                MaterialPageRoute<void>(
                  builder: (_) => ReportPreviewScreen(client: widget.client),
                ),
              ),
            ),
            IconButton(
              tooltip: 'गोचर (जन्म-चन्द्र से)',
              icon: const Icon(Icons.route_outlined),
              onPressed: () => Navigator.of(context).push(
                MaterialPageRoute<void>(
                  builder: (_) => NatalGocharScreen(client: widget.client),
                ),
              ),
            ),
            IconButton(
              tooltip: 'Research / आकाश मानचित्र',
              icon: const Icon(Icons.science_outlined),
              onPressed: () => Navigator.of(context).push(
                MaterialPageRoute<void>(
                  builder: (_) => ResearchScreen(client: widget.client),
                ),
              ),
            ),
            IconButton(
              tooltip: 'विश्लेषण',
              icon: const Icon(Icons.insights),
              onPressed: () {
                Navigator.of(context).push(
                  MaterialPageRoute<void>(
                    builder: (_) =>
                        AnalysisScreen(client: widget.client, d1: _d1Chart),
                  ),
                );
              },
            ),
            IconButton(
              tooltip: 'दोष / मूल जानकारी',
              icon: const Icon(Icons.info_outline),
              onPressed: () {
                Navigator.of(context).push(
                  MaterialPageRoute<void>(
                    builder: (_) => DoshaInfoScreen(client: widget.client, d1: _d1Chart),
                  ),
                );
              },
            ),
          ],
          bottom: const TabBar(
            isScrollable: true,
            tabAlignment: TabAlignment.start,
            tabs: [
              Tab(text: 'लग्न (D1)'),
              Tab(text: 'चन्द्र'),
              Tab(text: 'नवांश (D9)'),
              Tab(text: 'सप्तांश (D7)'),
              Tab(text: 'दशांश (D10)'),
              Tab(text: 'त्रिंशांश (D30)'),
              Tab(text: 'ग्रह स्थिति'),
              Tab(text: 'विंशोत्तरी दशा'),
              Tab(text: 'चर दशा'),
              Tab(text: 'पंचांग'),
              Tab(text: 'गोचर (Transit)'),
            ],
          ),
        ),
        body: TabBarView(
          children: [
            ChartViewTab(
              chart: _d1Chart,
              title: 'लग्न कुण्डली (D1)',
              subtitle: 'तनु भाव, मूल व्यक्तित्व व समग्र जीवन रेखा',
            ),
            ChartViewTab(
              chart: _moonChart,
              title: 'चन्द्र कुण्डली',
              subtitle: 'चन्द्रमा को लग्न मानकर मानसिक प्रवृत्तियों का विचार',
            ),
            ChartViewTab(
              chart: _d9Chart,
              title: 'नवांश कुण्डली (D9)',
              subtitle: 'भाग्यफल, वैवाहिक जीवन एवं ग्रहों का सूक्ष्म बल',
            ),
            ChartViewTab(
              chart: _d7Chart,
              title: 'सप्तांश कुण्डली (D7)',
              subtitle: 'संतान, सृजन क्षमता एवं पूर्वजों का विचार',
            ),
            ChartViewTab(
              chart: _d10Chart,
              title: 'दशांश कुण्डली (D10)',
              subtitle: 'आजीविका, कर्मक्षेत्र एवं पद-प्रतिष्ठा',
            ),
            ChartViewTab(
              chart: _d30Chart,
              title: 'त्रिंशांश कुण्डली (D30)',
              subtitle: 'अशुभ प्रभाव, संकट एवं रोग-प्रवृत्ति',
            ),
            GrahasTab(chart: _d1Chart),
            DashaTab(dashaResult: _dashaResult),
            CharaDashaTab(
              chart: _d1Chart,
              tzOffsetHours: widget.client.tzOffset,
            ),
            PanchangTab(panchang: _panchang),
            ChartViewTab(
              chart: _gocharChart,
              title: 'तात्कालिक गोचर कुण्डली',
              subtitle: 'वर्तमान समय के आकाश में ग्रहों का संचरण',
            ),
          ],
        ),
      ),
    );
  }
}
