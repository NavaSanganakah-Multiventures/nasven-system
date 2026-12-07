// ग्रह परिचय — the classical association sheet for one graha, or the index of
// all nine. Reference only: the table carries sources, never an instruction.
// Rule 12 compliant (< 250 lines).

import 'package:flutter/material.dart';

import '../../content/notices.dart';
import '../../engine/graha_reference.dart';
import '../../theme/design_tokens.dart';

class GrahaReferenceScreen extends StatelessWidget {
  const GrahaReferenceScreen({super.key, this.grahaId});

  /// When null the screen lists all nine grahas; otherwise only this one.
  final String? grahaId;

  @override
  Widget build(BuildContext context) {
    final ColorScheme colors = Theme.of(context).colorScheme;
    final List<GrahaReference> items = grahaId == null
        ? grahaReferences
        : <GrahaReference>[
            grahaReferenceFor(grahaId!) ?? grahaReferences.first,
          ];

    return Scaffold(
      appBar: AppBar(title: const Text('ग्रह परिचय')),
      body: ListView(
        padding: const EdgeInsets.fromLTRB(
            AppSpace.md, AppSpace.sm, AppSpace.md, AppSpace.xxl),
        children: <Widget>[
          Text(
            'शास्त्रीय ग्रह-साहचर्य, स्रोत के नाम के साथ — संदर्भ के लिए, निर्देश के लिए नहीं।',
            style: AppType.text.bodySmall?.copyWith(color: colors.onSurfaceVariant),
          ),
          const SizedBox(height: AppSpace.sm),
          for (final GrahaReference r in items) _GrahaCard(graha: r),
          if (grahaId == null) ...<Widget>[
            const SizedBox(height: AppSpace.md),
            const _NoteBlock(
              title: 'ग्रह-दिशा और दिग्बल दिशा एक नहीं हैं',
              body: 'ग्रह-दिशा वह दिक्-स्वामित्व है जो ज्योतिष-रत्नाकर देता है; '
                  'दिग्बल दिशा वह दिशा है जिसमें ग्रह बलवान होता है (बृहत् पराशर होरा '
                  'शास्त्र, षड्बल)। दोनों अलग अवधारणाएँ हैं, इसलिए अलग पंक्तियों में हैं।',
            ),
            const SizedBox(height: AppSpace.sm),
            _NoteBlock(
              title: 'स्रोत',
              body: grahaReferenceSources.join('\n\n'),
            ),
            const SizedBox(height: AppSpace.md),
            Text(
              researchOutputNotice,
              style: AppType.text.labelSmall?.copyWith(color: colors.onSurfaceVariant),
            ),
          ],
        ],
      ),
    );
  }
}

class _GrahaCard extends StatelessWidget {
  const _GrahaCard({required this.graha});

  final GrahaReference graha;

  @override
  Widget build(BuildContext context) {
    final ColorScheme colors = Theme.of(context).colorScheme;
    final List<List<String>> rows = <List<String>>[
      <String>['स्वराशि', graha.swaRashi],
      <String>['उच्च', graha.uccha],
      <String>['नीच', graha.neecha],
      <String>['मूलत्रिकोण', graha.moolatrikona],
      <String>['रत्न (साहचर्य)', graha.ratna],
      <String>['धातु (साहचर्य)', graha.dhatu],
      <String>['वृक्ष', graha.vriksha],
      <String>['वृक्ष-वर्ग', graha.vrikshaVarga],
      <String>['वस्त्र-रंग', graha.ranga],
      <String>['ग्रह-दिशा', graha.disha],
      <String>['दिग्बल दिशा', graha.digbala],
      <String>['लिंग', graha.linga],
      <String>['शुभ / पाप', graha.prakriti],
      <String>['अनाज', graha.anaj],
      <String>['क्षेत्र', graha.kshetra],
      <String>['स्वाद', graha.swad],
    ];

    return Card(
      margin: const EdgeInsets.only(bottom: AppSpace.sm),
      child: Padding(
        padding: const EdgeInsets.all(AppSpace.md),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: <Widget>[
            Text(graha.nameHindi, style: AppType.text.titleLarge),
            const SizedBox(height: AppSpace.xs),
            for (final List<String> row in rows) ...<Widget>[
              Padding(
                padding: const EdgeInsets.symmetric(vertical: 3),
                child: Row(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: <Widget>[
                    Expanded(
                      flex: 4,
                      child: Text(row[0],
                          style: AppType.text.bodySmall
                              ?.copyWith(color: colors.onSurfaceVariant)),
                    ),
                    const SizedBox(width: AppSpace.xs),
                    Expanded(
                      flex: 5,
                      child: Text(row[1],
                          textAlign: TextAlign.right,
                          style: AppType.text.titleSmall),
                    ),
                  ],
                ),
              ),
            ],
            if (graha.matBhed.isNotEmpty) ...<Widget>[
              const SizedBox(height: AppSpace.xs),
              Text(
                'मतभेद: ${graha.matBhed}',
                style: AppType.text.labelSmall?.copyWith(color: colors.secondary),
              ),
            ],
          ],
        ),
      ),
    );
  }
}

class _NoteBlock extends StatelessWidget {
  const _NoteBlock({required this.title, required this.body});

  final String title;
  final String body;

  @override
  Widget build(BuildContext context) {
    final ColorScheme colors = Theme.of(context).colorScheme;
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: <Widget>[
        Text(title, style: AppType.text.titleSmall),
        const SizedBox(height: 2),
        Text(body,
            style: AppType.text.labelSmall?.copyWith(color: colors.onSurfaceVariant)),
      ],
    );
  }
}
