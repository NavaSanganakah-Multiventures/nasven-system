import 'package:flutter/material.dart';

import '../data/client.dart';
import '../engine/chart_calculator.dart';
import '../engine/dosha.dart';
import '../engine/ephemeris.dart';
import '../engine/kundli_basic.dart';
import '../theme/design_tokens.dart';

/// Standalone page showing Rashi/Nakshatra/Pada/Paya/Mool and basic dosha
/// info for a chart. Opened from the विश्लेषण hub tile and the kundli ⋮
/// menu; the same content is also embedded as a tab in ChartScreen.
class DoshaInfoScreen extends StatelessWidget {
  const DoshaInfoScreen({super.key, required this.client, required this.d1});

  final Client client;
  final ChartPayload d1;

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(title: const Text('राशि / नक्षत्र / दोष जानकारी')),
      body: DoshaInfoBody(client: client, d1: d1),
    );
  }
}

/// Scrollable dosha-details body shared by [DoshaInfoScreen] and the
/// 'पाया / राशि' tab in ChartScreen (between Lagna and Chandra kundli).
class DoshaInfoBody extends StatelessWidget {
  const DoshaInfoBody({super.key, required this.client, required this.d1});

  final Client client;
  final ChartPayload d1;

  @override
  Widget build(BuildContext context) {
    final Map<String, PlanetPosition> planets = d1.planets;
    final PlanetPosition? moon = planets['moon'];
    final PlanetPosition? lagna = planets['lagna'];
    final PlanetPosition? sun = planets['sun'];

    final MangalDoshaResult? mangal = moon == null || planets['mars'] == null
        ? null
        : DoshaEngine.mangalDosha(
            lagnaRashi: d1.lagnaRashi,
            moonRashi: moon.rashi,
            planets: planets,
          );
    final KaalSarpResult kaalSarp = DoshaEngine.kaalSarp(planets: planets);
    final GandmoolResult? gandmool =
        moon == null ? null : DoshaEngine.gandmool(moon);
    final PayaResult? paya = moon == null ? null : DoshaEngine.paya(moon);
    final NakshatraProfile? profile =
        moon == null ? null : KundliBasicEngine.fromMoon(moon);

    return ListView(
        padding: const EdgeInsets.all(AppSpace.md),
        children: <Widget>[
          _sectionTitle(context, 'मूल जन्म विवरण'),
          _infoCard(context, <_RowData>[
            _RowData('नाम', client.name),
            _RowData('जन्म तिथि', client.dob),
            _RowData('जन्म समय', client.tob),
            _RowData('जन्म स्थान', client.placeName),
          ]),
          const SizedBox(height: AppSpace.md),
          _sectionTitle(context, 'राशि / नक्षत्र / पद'),
          _infoCard(context, <_RowData>[
            _RowData('लग्न राशि',
                lagna?.rashiName ?? KundliBasicEngine.rashiName(d1.lagnaRashi)),
            _RowData(
                'लग्न राशि स्वामी',
                lagna?.rashiLord ??
                    KundliBasicEngine.rashiLordName(d1.lagnaRashi)),
            _RowData('चन्द्र राशि', moon?.rashiName ?? '—'),
            _RowData('चन्द्र राशि स्वामी', moon?.rashiLord ?? '—'),
            _RowData('सूर्य राशि', sun?.rashiName ?? '—'),
            _RowData(
                'जन्म नक्षत्र (चन्द्र)',
                moon == null
                    ? '—'
                    : '${moon.nakshatraName} (नं. ${moon.nakshatra})'),
            _RowData('चरण (पद)', moon == null ? '—' : '${moon.pada}'),
            _RowData('नक्षत्र स्वामी', moon?.nakshatraLord ?? '—'),
          ]),
          _noteCard(context,
              'राशि = चन्द्र जिस राशि में हो (जन्म राशि)। नक्षत्र/पद = चन्द्र नक्षत्र और उसका चरण।',
              muted: true),
          const SizedBox(height: AppSpace.md),
          _sectionTitle(context, 'नक्षत्र आधारित विवरण'),
          _infoCard(context, <_RowData>[
            _RowData('गण', profile?.gana ?? '—'),
            _RowData('योनि', profile?.yoni ?? '—'),
            _RowData('नाड़ी', profile?.nadi ?? '—'),
            _RowData('वर्ण (राशि से)', profile?.varna ?? '—'),
            _RowData('वश्य (राशि से)', profile?.vashya ?? '—'),
          ]),
          const SizedBox(height: AppSpace.md),
          _sectionTitle(context, 'पाया / मूल (गांडमूल)'),
          _infoCard(context, <_RowData>[
            _RowData('नक्षत्र पाया', paya?.name ?? '—'),
            _RowData(
                'गांडमूल',
                gandmool == null
                    ? '—'
                    : (gandmool.isGandmool ? 'हाँ (गांडमूल)' : 'नहीं')),
          ]),
          if (paya != null) _noteCard(context, paya.note),
          if (gandmool != null) _noteCard(context, gandmool.note),
          _noteCard(context,
              'गांडमूल नक्षत्र (सामान्य): अश्विनी, अश्लेषा, मघा, ज्येष्ठा, मूल, रेवती।',
              muted: true),
          const SizedBox(height: AppSpace.md),
          _sectionTitle(context, 'मंगल दोष'),
          _infoCard(context, <_RowData>[
            _RowData(
                'मंगल दोष (कुल)',
                mangal == null
                    ? 'ग्रह स्थिति अधूरी'
                    : (mangal.isDosha ? 'संभावित' : 'नहीं (मूल नियम अनुसार)')),
            _RowData('लग्न से मंगल भाव', mangal?.lagnaHouse?.toString() ?? '—'),
            _RowData('लग्न से मंगल दोष',
                mangal == null ? '—' : (mangal.fromLagna ? 'हाँ' : 'नहीं')),
            _RowData(
                'चन्द्र से मंगल भाव', mangal?.moonHouse?.toString() ?? '—'),
            _RowData('चन्द्र से मंगल दोष',
                mangal == null ? '—' : (mangal.fromMoon ? 'हाँ' : 'नहीं')),
          ]),
          _noteCard(
            context,
            'नियम (सामान्य): लग्न/चन्द्र से 1, 2, 4, 7, 8, 12वें भाव में मंगल होने पर मांगलिक योग माना जाता है। कुछ स्थितियों में दोष का परिहार भी देखा जाता है; अंतिम निर्णय पूर्ण कुंडली देखकर करें।',
          ),
          const SizedBox(height: AppSpace.md),
          _sectionTitle(context, 'काल सर्प दोष'),
          _infoCard(context, <_RowData>[
            _RowData(
                'काल सर्प (मूल नियम)',
                !kaalSarp.isDataComplete
                    ? 'ग्रह स्थिति अधूरी'
                    : (kaalSarp.isPossible ? 'संभावित' : 'नहीं')),
          ]),
          _noteCard(context, kaalSarp.note),
          _noteCard(context,
              'मूल नियम: यदि सभी सात मुख्य ग्रह (सूर्य, चन्द्र, मंगल, बुध, गुरु, शुक्र, शनि) राहु और केतु के एक ही ओर आ जाएँ तो काल सर्प योग बनता है। इसके प्रकार/फल के लिए पूर्ण कुंडली देखें।',
              muted: true),
          const SizedBox(height: AppSpace.lg),
          _noteCard(
            context,
            'नोट: यह जानकारी गणना/शैक्षिक सहायता हेतु है। दोष/उपाय का अंतिम निर्णय योग्य विद्वान द्वारा पूर्ण कुंडली देखकर करें।',
            muted: true,
          ),
        ],
    );
  }

  Widget _sectionTitle(BuildContext context, String text) {
    return Padding(
      padding: const EdgeInsets.only(bottom: AppSpace.sm),
      child: Text(
        text,
        style: Theme.of(context)
            .textTheme
            .titleMedium
            ?.copyWith(fontWeight: FontWeight.w700),
      ),
    );
  }

  Widget _infoCard(BuildContext context, List<_RowData> rows) {
    final ColorScheme colors = Theme.of(context).colorScheme;
    return Card(
      child: Padding(
        padding: const EdgeInsets.all(AppSpace.md),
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
                        child: Text(r.label,
                            style: TextStyle(color: colors.onSurfaceVariant)),
                      ),
                      const SizedBox(width: AppSpace.xs),
                      Expanded(
                        flex: 5,
                        child: Text(r.value,
                            style:
                                const TextStyle(fontWeight: FontWeight.w600)),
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
      padding: const EdgeInsets.only(top: AppSpace.sm),
      child: Container(
        width: double.infinity,
        padding: const EdgeInsets.all(AppSpace.md),
        decoration: BoxDecoration(
          color: muted
              ? colors.surfaceContainerLow
              : colors.surfaceContainerHighest,
          borderRadius: BorderRadius.circular(AppRadius.md),
          border: Border.all(color: colors.outlineVariant),
        ),
        child: Text(text,
            style: TextStyle(color: colors.onSurfaceVariant, height: 1.5)),
      ),
    );
  }
}

class _RowData {
  const _RowData(this.label, this.value);
  final String label;
  final String value;
}
