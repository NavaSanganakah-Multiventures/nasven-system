// Calculation notes: the values behind the Research table and sky map.

import 'package:flutter/material.dart';

import '../../data/geo_format.dart';
import '../../engine/constants.dart';
import '../../engine/graha_research.dart';
import '../../theme/design_tokens.dart';
import 'research_context.dart';

class CalculationTab extends StatelessWidget {
  const CalculationTab({super.key, required this.controller});

  final ResearchController controller;

  @override
  Widget build(BuildContext context) {
    return ValueListenableBuilder<ResearchContext>(
      valueListenable: controller,
      builder: (BuildContext context, ResearchContext ctx, _) {
        final GrahaResearchResult result = GrahaResearchEngine.calculate(
          utc: ctx.utc,
          latitude: ctx.latitude,
          longitude: ctx.longitude,
        );
        final ColorScheme colors = Theme.of(context).colorScheme;
        return ListView(
          padding: const EdgeInsets.fromLTRB(
            AppSpace.md,
            AppSpace.sm,
            AppSpace.md,
            AppSpace.xxl,
          ),
          children: <Widget>[
            _card(context, 'स्थान', <Widget>[
              _row(context, 'नाम', ctx.placeName),
              _row(context, 'अक्षांश', formatLatitude(ctx.latitude)),
              _row(context, 'देशांतर', formatLongitude(ctx.longitude)),
              _row(context, 'टाइमज़ोन', formatUtcOffset(ctx.tzOffset)),
            ]),
            const SizedBox(height: AppSpace.sm),
            _card(context, 'समय और अयनांश', <Widget>[
              _row(context, 'UTC', _utc(ctx.utc)),
              _row(context, 'स्थानीय', _local(ctx.local)),
              _row(context, 'LST', '${result.lstHours.toStringAsFixed(4)} h'),
              _row(context, 'लाहिरी अयनांश', '${result.ayanamsa.toStringAsFixed(5)}°'),
              _row(context, 'क्रान्ति-वृत्त', '${result.obliquity.toStringAsFixed(5)}°'),
            ]),
            const SizedBox(height: AppSpace.sm),
            _card(context, 'लग्न', <Widget>[
              _row(context, 'निरयन रेखांश', '${result.lagnaLongitude.toStringAsFixed(4)}°'),
              _row(context, 'राशि', rashiNamesHindi[result.lagnaRashi - 1]),
              _row(context, 'गणना', 'सूर्योदय-सिद्ध स्थानीय साइडरियल टाइम + अयनांश'),
            ]),
            const SizedBox(height: AppSpace.sm),
            Card(
              child: Padding(
                padding: const EdgeInsets.all(AppSpace.md),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: <Widget>[
                    Text('मॉडल नोट', style: AppType.text.titleSmall),
                    const SizedBox(height: AppSpace.xs),
                    Text(
                      'स्पष्ट (true) — भू-केन्द्रीय निरयन रेखांश, वही मान जो कुण्डली में है।\n'
                      'मध्यम (mean) — J2000 mean elements + Kepler समीकरण; '
                      'ग्रहों के लिए यह भू-केन्द्रीय mean longitude है।\n'
                      'मंदोच्च / शीघ्रोच्च — कक्षा के अपसौर/उपसौर (heliocentric); '
                      'शास्त्रीय epicycle मंदोच्च से अलग हो सकता है।\n'
                      'सूर्य/चन्द्र — अपसौर/उपसौर; राहु/केतु — mean node के अलावा कुछ नहीं।',
                      style: AppType.text.bodySmall
                          ?.copyWith(color: colors.onSurfaceVariant),
                    ),
                  ],
                ),
              ),
            ),
            const SizedBox(height: AppSpace.sm),
            Text(
              'यह Research दृश्य है, पंचांग-सिद्धांत नहीं। किसी भी निर्णय से पहले '
              'शास्त्रीय ग्रंथ और अपनी परंपरा से मिलान करें।',
              style: AppType.text.labelSmall
                  ?.copyWith(color: colors.onSurfaceVariant),
            ),
          ],
        );
      },
    );
  }

  Widget _card(BuildContext context, String title, List<Widget> rows) {
    return Card(
      child: Padding(
        padding: const EdgeInsets.all(AppSpace.md),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: <Widget>[
            Text(title, style: AppType.text.titleSmall),
            const Divider(height: AppSpace.md),
            ...rows,
          ],
        ),
      ),
    );
  }

  Widget _row(BuildContext context, String label, String value) {
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: 3),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: <Widget>[
          Expanded(
            child: Text(
              label,
              style: AppType.text.bodySmall?.copyWith(
                color: Theme.of(context).colorScheme.onSurfaceVariant,
              ),
            ),
          ),
          const SizedBox(width: AppSpace.xs),
          Flexible(
            child: Text(
              value,
              textAlign: TextAlign.right,
              style: AppType.text.bodySmall
                  ?.copyWith(fontWeight: FontWeight.w600),
            ),
          ),
        ],
      ),
    );
  }

  static String _utc(DateTime utc) {
    String two(int v) => v.toString().padLeft(2, '0');
    return '${utc.year}-${two(utc.month)}-${two(utc.day)} '
        '${two(utc.hour)}:${two(utc.minute)}:${two(utc.second)}';
  }

  static String _local(DateTime local) {
    String two(int v) => v.toString().padLeft(2, '0');
    return '${local.year}-${two(local.month)}-${two(local.day)} '
        '${two(local.hour)}:${two(local.minute)}:${two(local.second)}';
  }
}
