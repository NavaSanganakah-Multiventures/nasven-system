import 'package:flutter/material.dart';

import '../data/client.dart';
import '../engine/chart_calculator.dart';
import '../engine/dosha.dart';
import '../engine/ephemeris.dart';
import '../theme/design_tokens.dart';

/// Page showing Rashi/Nakshatra/Pada/Paya/Mool and basic dosha info for a chart.
class DoshaInfoScreen extends StatelessWidget {
  const DoshaInfoScreen({super.key, required this.client, required this.d1});

  final Client client;
  final ChartPayload d1;

  @override
  Widget build(BuildContext context) {
    final Map<String, PlanetPosition> planets = d1.planets;
    final PlanetPosition? moon = planets['moon'];
    final PlanetPosition? lagna = planets['lagna'];

    final MangalDoshaResult mangal = DoshaEngine.mangalDosha(
      lagnaRashi: d1.lagnaRashi,
      moonRashi: moon?.rashi ?? d1.lagnaRashi,
      planets: planets,
    );
    final KaalSarpResult kaalSarp = DoshaEngine.kaalSarp(planets: planets);
    final GandmoolResult? gandmool = moon == null ? null : DoshaEngine.gandmool(moon);
    final PayaResult? paya = moon == null ? null : DoshaEngine.paya(moon);

    return Scaffold(
      appBar: AppBar(title: const Text('राशि / नक्षत्र / दोष जानकारी')),
      body: ListView(
        padding: const EdgeInsets.all(AppSpacing.md),
        children: <Widget>[
          _sectionTitle(context, 'मूल जन्म विवरण'),
          _infoCard(context, <_RowData>[
            _RowData('नाम', client.name),
            _RowData('जन्म तिथि', client.dateOfBirth),
            _RowData('जन्म समय', client.timeOfBirth),
            _RowData('जन्म स्थान', client.place),
          ]),
          const SizedBox(height: AppSpacing.md),
          _sectionTitle(context, 'राशि / नक्षत्र / पद'),
          _infoCard(context, <_RowData>[
            _RowData('लग्न राशि', lagna?.rashiName ?? '—'),
            _RowData('चन्द्र राशि', moon?.rashiName ?? '—'),
            _RowData('जन्म नक्षत्र', moon == null ? '—' : '${moon.nakshatraName} (नक्षत्र ${moon.nakshatra})'),
            _RowData('चरण (पद)', moon == null ? '—' : '${moon.pada}'),
            _RowData('नक्षत्र स्वामी', moon?.nakshatraLord ?? '—'),
            _RowData('राशि स्वामी (चन्द्र)', moon?.rashiLord ?? '—'),
          ]),
          const SizedBox(height: AppSpacing.md),
          _sectionTitle(context, 'पाया / मूल (गांडमूल)'),
          _infoCard(context, <_RowData>[
            _RowData('नक्षत्र पाया', paya?.name ?? '—'),
            _RowData('गांडमूल', gandmool == null ? '—' : (gandmool.isGandmool ? 'हाँ (गांडमूल)' : 'नहीं')),
          ]),
          if (paya != null) _noteCard(context, paya.note),
          if (gandmool != null) _noteCard(context, gandmool.note),
          const SizedBox(height: AppSpacing.md),
          _sectionTitle(context, 'मंगल दोष'),
          _infoCard(context, <_RowData>[
            _RowData('मंगल दोष (कुल)', mangal.isDosha ? 'संभावित' : 'नहीं (मूल नियम अनुसार)'),
            _RowData('लग्न से मंगल भाव', mangal.lagnaHouse?.toString() ?? '—'),
            _RowData('लग्न से मंगल दोष', mangal.fromLagna ? 'हाँ' : 'नहीं'),
            _RowData('चन्द्र से मंगल भाव', mangal.moonHouse?.toString() ?? '—'),
            _RowData('चन्द्र से मंगल दोष', mangal.fromMoon ? 'हाँ' : 'नहीं'),
          ]),
          _noteCard(
            context,
            'नियम (सामान्य): लग्न/चन्द्र से 1, 2, 4, 7, 8, 12वें भाव में मंगल होने पर मांगलिक योग माना जाता है। अंतिम निर्णय पूर्ण कुंडली देखकर करें।',
          ),
          const SizedBox(height: AppSpacing.md),
          _sectionTitle(context, 'काल सर्प दोष'),
          _infoCard(context, <_RowData>[
            _RowData('काल सर्प (मूल नियम)', kaalSarp.isPossible ? 'संभावित' : 'नहीं'),
          ]),
          _noteCard(context, kaalSarp.note),
          const SizedBox(height: AppSpacing.lg),
          _noteCard(
            context,
            'नोट: यह जानकारी गणना/शैक्षिक सहायता हेतु है। दोष/उपाय का अंतिम निर्णय योग्य विद्वान द्वारा पूर्ण कुंडली देखकर करें।',
            muted: true,
          ),
        ],
      ),
    );
  }

  Widget _sectionTitle(BuildContext context, String text) {
    return Padding(
      padding: const EdgeInsets.only(bottom: AppSpacing.sm),
      child: Text(
        text,
        style: Theme.of(context).textTheme.titleMedium?.copyWith(fontWeight: FontWeight.w700),
      ),
    );
  }

  Widget _infoCard(BuildContext context, List<_RowData> rows) {
    final ColorScheme colors = Theme.of(context).colorScheme;
    return Card(
      child: Padding(
        padding: const EdgeInsets.all(AppSpacing.md),
        child: Column(
          children: rows
              .map(
                (_RowData r) => Padding(
                  padding: const EdgeInsets.symmetric(vertical: 6),
                  child: Row(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: <Widget>[
                      Expanded(
                        flex: 4,
                        child: Text(r.label, style: TextStyle(color: colors.onSurfaceVariant)),
                      ),
                      Expanded(
                        flex: 5,
                        child: Text(r.value, style: const TextStyle(fontWeight: FontWeight.w600)),
                      ),
                    ],
                  ),
                ),
              )
              .toList(),
        ),
      ),
    );
  }

  Widget _noteCard(BuildContext context, String text, {bool muted = false}) {
    final ColorScheme colors = Theme.of(context).colorScheme;
    return Padding(
      padding: const EdgeInsets.only(top: AppSpacing.sm),
      child: Container(
        width: double.infinity,
        padding: const EdgeInsets.all(AppSpacing.md),
        decoration: BoxDecoration(
          color: muted ? colors.surfaceContainerLow : colors.surfaceContainerHighest,
          borderRadius: BorderRadius.circular(AppRadii.md),
          border: Border.all(color: colors.outlineVariant),
        ),
        child: Text(text, style: TextStyle(color: colors.onSurfaceVariant, height: 1.5)),
      ),
    );
  }
}

class _RowData {
  const _RowData(this.label, this.value);
  final String label;
  final String value;
}
