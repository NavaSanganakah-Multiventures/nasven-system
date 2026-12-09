// मिलान — अष्टकूट गुण मिलान between two saved clients.
// Rule 12 compliant (< 250 lines).

import 'dart:async';

import 'package:flutter/foundation.dart';
import 'package:flutter/material.dart';

import '../data/client.dart';
import '../data/client_repository.dart';
import '../engine/chart_calculator.dart';
import '../engine/ephemeris.dart';
import '../engine/gun_milan.dart';
import '../theme/app_theme.dart';
import '../theme/design_tokens.dart';
import '../widgets/match_partner_card.dart';
import '../widgets/match_result_view.dart';
import '../widgets/theme_toggle_button.dart';
import 'match_report_preview_screen.dart';

class MatchScreen extends StatefulWidget {
  const MatchScreen({super.key});

  @override
  State<MatchScreen> createState() => _MatchScreenState();
}

class _MatchScreenState extends State<MatchScreen> {
  final ClientRepository _repo = ClientRepository();
  final Map<int, ChartPayload> _charts = <int, ChartPayload>{};
  List<Client> _clients = <Client>[];
  Client? _boy;
  Client? _girl;
  ChartPayload? _boyChart;
  ChartPayload? _girlChart;
  GunMilanResult? _result;
  String _panchadha = '';
  bool _loading = true;

  @override
  void initState() {
    super.initState();
    unawaited(_load());
  }

  Future<void> _load() async {
    try {
      final List<Client> list =
          await _repo.getClients(search: '', showArchived: false);
      if (!mounted) return;
      final Client? boy = _boy;
      final Client? girl = _girl;
      setState(() {
        _clients = list;
        _charts.clear();
        _boyChart = boy == null ? null : _chartOf(boy);
        _girlChart = girl == null ? null : _chartOf(girl);
        _loading = false;
      });
    } on Object catch (e) {
      if (kDebugMode) debugPrint('Failed to load match clients: $e');
      if (!mounted) return;
      setState(() => _loading = false);
    }
  }

  ChartPayload? _chartOf(Client c) {
    final int? id = c.id;
    if (id != null && _charts.containsKey(id)) return _charts[id];
    final DateTime? utc = c.tryToUtcDateTime();
    if (utc == null) return null;
    final ChartPayload chart = ChartCalculator.computeChart(
      type: ChartType.d1,
      utcTime: utc,
      latitude: c.lat,
      longitude: c.lon,
    );
    if (id != null) _charts[id] = chart;
    return chart;
  }

  void _showInvalidBirth(Client c) {
    ScaffoldMessenger.of(context).showSnackBar(
      SnackBar(
        content: Text('${c.name} की जन्म तिथि या समय अमान्य है — कृपया सुधारें।'),
      ),
    );
  }

  void _selectPartner(Client? c, {required bool isBoy}) {
    final ChartPayload? chart = c == null ? null : _chartOf(c);
    setState(() {
      if (isBoy) {
        _boy = c;
        _boyChart = chart;
      } else {
        _girl = c;
        _girlChart = chart;
      }
      _result = null;
      _panchadha = '';
    });
    if (c != null && chart == null) _showInvalidBirth(c);
  }

  void _match() {
    final Client? boy = _boy;
    final Client? girl = _girl;
    if (boy == null || girl == null || boy.id == girl.id) return;
    final ChartPayload? boyChart = _boyChart ?? _chartOf(boy);
    if (boyChart == null) return _showInvalidBirth(boy);
    final ChartPayload? girlChart = _girlChart ?? _chartOf(girl);
    if (girlChart == null) return _showInvalidBirth(girl);
    final PlanetPosition? boyMoon = boyChart.planets['moon'];
    final PlanetPosition? girlMoon = girlChart.planets['moon'];
    final PlanetPosition? boyMars = boyChart.planets['mars'];
    final PlanetPosition? girlMars = girlChart.planets['mars'];
    if (boyMoon == null || boyMars == null) return _showInvalidBirth(boy);
    if (girlMoon == null || girlMars == null) return _showInvalidBirth(girl);

    setState(() {
      _boyChart = boyChart;
      _girlChart = girlChart;
      _panchadha = GunMilanEngine.panchadhaLabel(boyChart, girlChart);
      _result = GunMilanEngine.calculate(
        boyMoon: boyMoon,
        girlMoon: girlMoon,
        boyMars: boyMars,
        girlMars: girlMars,
        boyLagna: boyChart.planets['lagna'],
        girlLagna: girlChart.planets['lagna'],
        boyVenus: boyChart.planets['venus'],
        girlVenus: girlChart.planets['venus'],
        boyJupiter: boyChart.planets['jupiter'],
        girlJupiter: girlChart.planets['jupiter'],
      );
    });
  }

  void _openReport() {
    final Client? boy = _boy;
    final Client? girl = _girl;
    final GunMilanResult? result = _result;
    if (boy == null || girl == null || result == null) return;
    final ChartPayload? boyChart = _chartOf(boy);
    final ChartPayload? girlChart = _chartOf(girl);
    if (boyChart == null || girlChart == null) return;
    unawaited(
      Navigator.of(context).push<void>(
        MaterialPageRoute<void>(
          builder: (_) => MatchReportPreviewScreen(
            boy: boy,
            girl: girl,
            boyChart: boyChart,
            girlChart: girlChart,
            result: result,
            panchadha: _panchadha,
          ),
        ),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final Client? boy = _boy;
    final Client? girl = _girl;
    final ChartPayload? boyChart = _boyChart;
    final ChartPayload? girlChart = _girlChart;
    final GunMilanResult? result = _result;
    final bool canMatch = boy != null && girl != null && boy.id != girl.id;

    return Scaffold(
      body: RefreshIndicator(
        onRefresh: _load,
        child: ListView(
          physics: const AlwaysScrollableScrollPhysics(),
          padding: EdgeInsets.zero,
          children: <Widget>[
            HeroHeader(
              title: 'मिलान',
              subtitle: _loading
                  ? 'लोड हो रहा है…'
                  : '${_clients.length} जातक में से दो चुनें',
              trailing: const ThemeToggleButton(onHero: true),
            ),
            const SizedBox(height: AppSpace.md),
            Padding(
              padding: AppSpace.screen,
              child: _loading
                  ? const Padding(
                      padding: EdgeInsets.all(AppSpace.xxl),
                      child: Center(child: CircularProgressIndicator()),
                    )
                  : Column(
                      children: <Widget>[
                        MatchPartnerPicker(
                          label: 'वर (Boy)',
                          value: boy,
                          clients: _clients,
                          onChanged: (Client? c) => _selectPartner(c, isBoy: true),
                        ),
                        const SizedBox(height: AppSpace.sm),
                        MatchPartnerPicker(
                          label: 'वधू (Girl)',
                          value: girl,
                          clients: _clients,
                          onChanged: (Client? c) => _selectPartner(c, isBoy: false),
                        ),
                        if (canMatch && boyChart != null && girlChart != null) ...<Widget>[
                          const SizedBox(height: AppSpace.md),
                          Row(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: <Widget>[
                              Expanded(child: MatchPartnerCard(label: 'वर', client: boy, chart: boyChart)),
                              const SizedBox(width: AppSpace.sm),
                              Expanded(child: MatchPartnerCard(label: 'वधू', client: girl, chart: girlChart)),
                            ],
                          ),
                        ],
                        const SizedBox(height: AppSpace.md),
                        FilledButton(
                          onPressed: canMatch ? _match : null,
                          child: const Text('गुण मिलान करें'),
                        ),
                        const SizedBox(height: AppSpace.lg),
                        if (result != null)
                          MatchResultView(
                            result: result,
                            panchadha: _panchadha,
                            onPrintReport: _openReport,
                          ),
                        const SizedBox(height: AppSpace.xxl),
                      ],
                    ),
            ),
          ],
        ),
      ),
    );
  }
}
