// मिलान — अष्टकूट गुण मिलान between two saved clients.
// Rule 12 compliant (< 250 lines).

import 'dart:async';

import 'package:flutter/material.dart';

import '../data/client.dart';
import '../data/client_repository.dart';
import '../engine/chart_calculator.dart';
import '../engine/ephemeris.dart';
import '../engine/gun_milan.dart';
import '../theme/app_theme.dart';
import '../theme/design_tokens.dart';
import '../widgets/client_picker.dart';
import '../widgets/match_result_view.dart';
import '../widgets/north_indian_chart.dart';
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
  GunMilanResult? _result;
  String _panchadha = '';
  bool _loading = true;

  @override
  void initState() {
    super.initState();
    unawaited(_load());
  }

  Future<void> _load() async {
    final List<Client> list =
        await _repo.getClients(search: '', showArchived: false);
    if (!mounted) return;
    setState(() {
      _clients = list;
      _charts.clear();
      _loading = false;
    });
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

  void _match() {
    final Client? boy = _boy;
    final Client? girl = _girl;
    if (boy == null || girl == null || boy.id == girl.id) return;
    final ChartPayload? boyChart = _chartOf(boy);
    if (boyChart == null) return _showInvalidBirth(boy);
    final ChartPayload? girlChart = _chartOf(girl);
    if (girlChart == null) return _showInvalidBirth(girl);

    setState(() {
      _panchadha = GunMilanEngine.panchadhaLabel(boyChart, girlChart);
      _result = GunMilanEngine.calculate(
        boyMoon: boyChart.planets['moon']!,
        girlMoon: girlChart.planets['moon']!,
        boyMars: boyChart.planets['mars']!,
        girlMars: girlChart.planets['mars']!,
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
    final ChartPayload? boyChart = _boy == null ? null : _chartOf(_boy!);
    final ChartPayload? girlChart = _girl == null ? null : _chartOf(_girl!);
    final bool canMatch = _boy != null && _girl != null && _boy!.id != _girl!.id;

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
                        _picker('वर (Boy)', _boy, (Client? c) => setState(() {
                              _boy = c;
                              _result = null;
                            })),
                        const SizedBox(height: AppSpace.sm),
                        _picker('वधू (Girl)', _girl, (Client? c) => setState(() {
                              _girl = c;
                              _result = null;
                            })),
                        if (canMatch && boyChart != null && girlChart != null) ...<Widget>[
                          const SizedBox(height: AppSpace.md),
                          Row(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: <Widget>[
                              Expanded(child: _personCard('वर', _boy!, boyChart)),
                              const SizedBox(width: AppSpace.sm),
                              Expanded(child: _personCard('वधू', _girl!, girlChart)),
                            ],
                          ),
                        ],
                        const SizedBox(height: AppSpace.md),
                        FilledButton(
                          onPressed: canMatch ? _match : null,
                          child: const Text('गुण मिलान करें'),
                        ),
                        const SizedBox(height: AppSpace.lg),
                        if (_result != null)
                          MatchResultView(
                            result: _result!,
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

  Widget _picker(String label, Client? value, ValueChanged<Client?> onChanged) {
    final ColorScheme colors = Theme.of(context).colorScheme;
    return Card(
      child: ListTile(
        leading: Icon(
          value == null ? Icons.person_search_outlined : Icons.person,
          color: colors.primary,
        ),
        title: Text(value?.name ?? 'जातक चुनें', style: AppType.text.titleSmall),
        subtitle: Text(
          value == null ? label : '$label · ${value.dob} · ${value.placeName}',
          maxLines: 1,
          overflow: TextOverflow.ellipsis,
          style: AppType.text.bodySmall?.copyWith(color: colors.onSurfaceVariant),
        ),
        trailing: Icon(Icons.search, color: colors.onSurfaceVariant),
        onTap: () async {
          final Client? picked =
              await showClientPicker(context, _clients, title: label);
          if (picked != null) onChanged(picked);
        },
      ),
    );
  }

  Widget _personCard(String label, Client client, ChartPayload chart) {
    final ColorScheme colors = Theme.of(context).colorScheme;
    final PlanetPosition moon = chart.planets['moon']!;
    return Card(
      child: Padding(
        padding: const EdgeInsets.all(AppSpace.xs),
        child: Column(
          children: <Widget>[
            Text('$label: ${client.name}', maxLines: 1, overflow: TextOverflow.ellipsis, style: AppType.text.titleSmall),
            const SizedBox(height: 2),
            Text('${moon.rashiName} · ${moon.nakshatraName} (${moon.pada})', style: AppType.text.labelSmall?.copyWith(color: colors.onSurfaceVariant)),
            const SizedBox(height: AppSpace.xs),
            FittedBox(fit: BoxFit.scaleDown, child: NorthIndianChart(chart: chart, size: 150)),
          ],
        ),
      ),
    );
  }
}
