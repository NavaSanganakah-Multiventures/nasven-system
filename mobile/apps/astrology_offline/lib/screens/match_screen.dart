// मिलान — अष्टकूट गुण मिलान between two saved clients.

import 'package:flutter/material.dart';
import '../data/client.dart';
import '../data/client_repository.dart';
import '../engine/chart_calculator.dart';
import '../engine/ephemeris.dart';
import '../engine/gun_milan.dart';
import '../theme/app_theme.dart';
import '../theme/design_tokens.dart';
import '../widgets/theme_toggle_button.dart';

class MatchScreen extends StatefulWidget {
  const MatchScreen({super.key});

  @override
  State<MatchScreen> createState() => _MatchScreenState();
}

class _MatchScreenState extends State<MatchScreen> {
  final ClientRepository _repo = ClientRepository();
  List<Client> _clients = <Client>[];
  Client? _boy;
  Client? _girl;
  GunMilanResult? _result;
  bool _loading = true;

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    final List<Client> list = await _repo.getClients(search: '', showArchived: false);
    if (mounted) {
      setState(() {
        _clients = list;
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
    setState(() {
      _charts.clear();
      _result = GunMilanEngine.calculate(
        boyMoon: _chartOf(boy).planets['moon']!,
        girlMoon: _chartOf(girl).planets['moon']!,
        boyMars: _chartOf(boy).planets['mars']!,
        girlMars: _chartOf(girl).planets['mars']!,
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
              subtitle: _loading ? 'लोड हो रहा है…' : '${_clients.length} जातक में से दो चुनें',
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
                        _picker('वर (Boy)', _boy,
                            (Client? c) => setState(() { _boy = c; _result = null; })),
                        const SizedBox(height: AppSpace.sm),
                        _picker('वधू (Girl)', _girl,
                            (Client? c) => setState(() { _girl = c; _result = null; })),
                        const SizedBox(height: AppSpace.md),
                        FilledButton(
                          onPressed: (_boy != null && _girl != null && _boy!.id != _girl!.id)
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
      child: Padding(
        padding: const EdgeInsets.all(AppSpace.md),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: <Widget>[
            Text(label, style: AppType.text.labelSmall?.copyWith(color: colors.onSurfaceVariant)),
            const SizedBox(height: AppSpace.xs),
            DropdownButtonHideUnderline(
              child: DropdownButton<int>(
                isExpanded: true,
                value: value?.id,
                hint: const Text('जातक चुनें'),
                items: <DropdownMenuItem<int>>[
                  for (final Client c in _clients)
                    DropdownMenuItem<int>(
                      value: c.id,
                      child: Text('${c.name} · ${c.dob}', overflow: TextOverflow.ellipsis),
                    ),
                ],
                onChanged: (int? id) {
                  if (id == null) return onChanged(null);
                  onChanged(_clients.firstWhere((Client c) => c.id == id));
                },
              ),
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
                Text('${r.total} / ${r.maxTotal} गुण',
                    style: AppType.text.displaySmall?.copyWith(color: colors.primary)),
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
                        'वर मंगल दोष: ${r.mangalDoshaBoy ? 'हाँ' : 'नहीं'}',
                        style: AppType.text.bodySmall?.copyWith(
                          color: r.mangalDoshaBoy ? colors.error : colors.onSurfaceVariant,
                        ),
                      ),
                    ),
                    Expanded(
                      child: Text(
                        'वधू मंगल दोष: ${r.mangalDoshaGirl ? 'हाँ' : 'नहीं'}',
                        textAlign: TextAlign.right,
                        style: AppType.text.bodySmall?.copyWith(
                          color: r.mangalDoshaGirl ? colors.error : colors.onSurfaceVariant,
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
                            Text(r.kootas[i].name, style: AppType.text.titleSmall),
                            Text(r.kootas[i].detail,
                                style: AppType.text.bodySmall
                                    ?.copyWith(color: colors.onSurfaceVariant)),
                          ],
                        ),
                      ),
                      Text(
                        '${r.kootas[i].got}/${r.kootas[i].max}',
                        style: AppType.text.titleSmall?.copyWith(
                          color: r.kootas[i].got == r.kootas[i].max
                              ? colors.tertiary
                              : (r.kootas[i].got == 0 ? colors.error : colors.onSurface),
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
          'गुण मिलान केवल चन्द्र राशि और नक्षत्र पर आधारित है — निर्णय से पहले पूरी कुण्डली देखें।',
          style: AppType.text.labelSmall?.copyWith(color: colors.onSurfaceVariant),
        ),
      ],
    );
  }
}
