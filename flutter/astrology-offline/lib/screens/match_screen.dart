// मिलान — अष्टकूट गुण मिलान between two saved clients.

import 'package:flutter/material.dart';
import '../data/client.dart';
import '../data/client_repository.dart';
import '../engine/chart_calculator.dart';
import '../engine/gun_milan.dart';
import '../theme/app_theme.dart';
import '../theme/design_tokens.dart';
import '../widgets/client_picker.dart';
import '../widgets/north_indian_chart.dart';
import '../widgets/theme_toggle_button.dart';

class MatchScreen extends StatefulWidget {
  const MatchScreen({super.key});

  @override
  State<MatchScreen> createState() => _MatchScreenState();
}

String _fmtScore(double v) =>
    v == v.roundToDouble() ? '${v.toInt()}' : v.toStringAsFixed(1);

class _MatchScreenState extends State<MatchScreen> {
  final ClientRepository _repo = ClientRepository();
  List<Client> _clients = <Client>[];
  Client? _boy;
  Client? _girl;
  GunMilanResult? _result;
  String _panchadha = '';
  bool _loading = true;

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    final List<Client> list =
        await _repo.getClients(search: '', showArchived: false);
    if (mounted) {
      setState(() {
        _clients = list;
        _charts.clear();
        _loading = false;
      });
    }
  }

  /// One chart per client, cached: the kootas need both the Moon and Mars, and
  /// computing the whole chart twice per client was wasted work on every tap.
  final Map<int, ChartPayload> _charts = <int, ChartPayload>{};

  ChartPayload _chartOf(Client c) => _charts.putIfAbsent(
        c.id!,
        () => ChartCalculator.computeChart(
          type: ChartType.d1,
          utcTime: c.toUtcDateTime(),
          latitude: c.lat,
          longitude: c.lon,
        ),
      );

  void _match() {
    final Client? boy = _boy;
    final Client? girl = _girl;
    if (boy == null || girl == null || boy.id == girl.id) return;
    final ChartPayload boyChart = _chartOf(boy);
    final ChartPayload girlChart = _chartOf(girl);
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

  @override
  Widget build(BuildContext context) {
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
                        _picker(
                            'वर (Boy)',
                            _boy,
                            (Client? c) => setState(() {
                                  _boy = c;
                                  _result = null;
                                })),
                        const SizedBox(height: AppSpace.sm),
                        _picker(
                            'वधू (Girl)',
                            _girl,
                            (Client? c) => setState(() {
                                  _girl = c;
                                  _result = null;
                                })),
                        if (_boy != null &&
                            _girl != null &&
                            _boy!.id != _girl!.id) ...[
                          const SizedBox(height: AppSpace.md),
                          _pairCard(),
                        ],
                        const SizedBox(height: AppSpace.md),
                        FilledButton(
                          onPressed: (_boy != null &&
                                  _girl != null &&
                                  _boy!.id != _girl!.id)
                              ? _match
                              : null,
                          child: const Text('गुण मिलान करें'),
                        ),
                        const SizedBox(height: AppSpace.lg),
                        if (_result != null) _resultCard(_result!),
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
        title:
            Text(value?.name ?? 'जातक चुनें', style: AppType.text.titleSmall),
        subtitle: Text(
          value == null ? label : '$label · ${value.dob} · ${value.placeName}',
          maxLines: 1,
          overflow: TextOverflow.ellipsis,
          style:
              AppType.text.bodySmall?.copyWith(color: colors.onSurfaceVariant),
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

  Widget _pairCard() {
    final Client boy = _boy!;
    final Client girl = _girl!;
    return Row(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: <Widget>[
        Expanded(child: _personCard('वर', boy, _chartOf(boy))),
        const SizedBox(width: AppSpace.sm),
        Expanded(child: _personCard('वधू', girl, _chartOf(girl))),
      ],
    );
  }

  Widget _personCard(String label, Client client, ChartPayload chart) {
    final ColorScheme colors = Theme.of(context).colorScheme;
    final moon = chart.planets['moon']!;
    return Card(
      child: Padding(
        padding: const EdgeInsets.all(AppSpace.xs),
        child: Column(
          children: <Widget>[
            Text(
              '$label: ${client.name}',
              maxLines: 1,
              overflow: TextOverflow.ellipsis,
              style: AppType.text.titleSmall,
            ),
            const SizedBox(height: 2),
            Text(
              '${moon.rashiName} · ${moon.nakshatraName} (${moon.pada})',
              style: AppType.text.labelSmall
                  ?.copyWith(color: colors.onSurfaceVariant),
            ),
            const SizedBox(height: AppSpace.xs),
            FittedBox(
              fit: BoxFit.scaleDown,
              child: NorthIndianChart(chart: chart, size: 150),
            ),
          ],
        ),
      ),
    );
  }

  Widget _resultCard(GunMilanResult r) {
    final ColorScheme colors = Theme.of(context).colorScheme;
    final double ratio = r.total / r.maxTotal;

    return Column(
      children: <Widget>[
        Card(
          child: Padding(
            padding: const EdgeInsets.all(AppSpace.lg),
            child: Column(
              children: <Widget>[
                Text('${_fmtScore(r.total)} / ${_fmtScore(r.maxTotal)} गुण',
                    style: AppType.text.displaySmall
                        ?.copyWith(color: colors.primary)),
                const SizedBox(height: AppSpace.xxs),
                Text(r.verdict, style: AppType.text.titleSmall),
                const SizedBox(height: AppSpace.sm),
                ClipRRect(
                  borderRadius: AppRadius.chip,
                  child: LinearProgressIndicator(
                    value: ratio.clamp(0.0, 1.0),
                    minHeight: 10,
                    backgroundColor: colors.surfaceContainerHighest,
                  ),
                ),
                const SizedBox(height: AppSpace.sm),
                Row(
                  children: <Widget>[
                    Expanded(
                      child: Text(
                        'वर मंगल दोष: ${r.mangalDoshaBoy ? 'हाँ' : 'नहीं'}'
                        '${r.mangalBoyDetail.isEmpty ? '' : ' · ${r.mangalBoyDetail}'}',
                        style: AppType.text.bodySmall?.copyWith(
                          color: r.mangalDoshaBoy
                              ? colors.error
                              : colors.onSurfaceVariant,
                        ),
                      ),
                    ),
                    Expanded(
                      child: Text(
                        'वधू मंगल दोष: ${r.mangalDoshaGirl ? 'हाँ' : 'नहीं'}'
                        '${r.mangalGirlDetail.isEmpty ? '' : ' · ${r.mangalGirlDetail}'}',
                        textAlign: TextAlign.right,
                        style: AppType.text.bodySmall?.copyWith(
                          color: r.mangalDoshaGirl
                              ? colors.error
                              : colors.onSurfaceVariant,
                        ),
                      ),
                    ),
                  ],
                ),
              ],
            ),
          ),
        ),
        const SizedBox(height: AppSpace.md),
        Card(
          child: Column(
            children: <Widget>[
              for (int i = 0; i < r.kootas.length; i++) ...<Widget>[
                if (i > 0) const Divider(height: 1),
                Padding(
                  padding: const EdgeInsets.symmetric(
                      horizontal: AppSpace.md, vertical: AppSpace.sm),
                  child: Row(
                    children: <Widget>[
                      Expanded(
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: <Widget>[
                            Text(r.kootas[i].name,
                                style: AppType.text.titleSmall),
                            Text(
                                r.kootas[i].name == 'ग्रह मैत्री' &&
                                        _panchadha.isNotEmpty
                                    ? '${r.kootas[i].detail} · पञ्चधा: $_panchadha'
                                    : r.kootas[i].detail,
                                style: AppType.text.bodySmall
                                    ?.copyWith(color: colors.onSurfaceVariant)),
                          ],
                        ),
                      ),
                      Text(
                        '${_fmtScore(r.kootas[i].got)}/${_fmtScore(r.kootas[i].max)}',
                        style: AppType.text.titleSmall?.copyWith(
                          color: r.kootas[i].got == r.kootas[i].max
                              ? colors.tertiary
                              : (r.kootas[i].got == 0
                                  ? colors.error
                                  : colors.onSurface),
                        ),
                      ),
                    ],
                  ),
                ),
              ],
            ],
          ),
        ),
        const SizedBox(height: AppSpace.sm),
        Text(
          'गुण मिलान चन्द्र राशि/नक्षत्र और लग्न/चन्द्र/शुक्र से मंगल दोष पर आधारित है — '
          'निर्णय से पहले पूरी कुण्डली देखें।',
          style:
              AppType.text.labelSmall?.copyWith(color: colors.onSurfaceVariant),
        ),
      ],
    );
  }
}
