// Jaimini Chara Dasha tab — sign periods, dates and the running period.
// NASVEN Jyotish Offline. Rule 12 compliant (< 250 lines).

import 'package:flutter/material.dart';

import '../../engine/chara_dasha.dart';
import '../../engine/chart_calculator.dart';
import '../../theme/design_tokens.dart';

const List<String> _months = <String>[
  'जन', 'फ़र', 'मार्च', 'अप्रै', 'मई', 'जून',
  'जुल', 'अग', 'सित', 'अक्टू', 'नव', 'दिस',
];

class CharaDashaTab extends StatelessWidget {
  const CharaDashaTab({super.key, required this.chart, required this.tzOffsetHours});

  final ChartPayload chart;
  final double tzOffsetHours;

  String _date(DateTime utc) {
    final DateTime d = utc.add(Duration(minutes: (tzOffsetHours * 60).round()));
    return '${d.day} ${_months[d.month - 1]} ${d.year}';
  }

  @override
  Widget build(BuildContext context) {
    final ColorScheme colors = Theme.of(context).colorScheme;
    final CharaDashaResult result = CharaDashaResult.calculate(
      chart: chart,
      birthUtc: DateTime.parse(chart.computedAt),
    );
    final CharaDashaPeriod? current = result.currentAt(DateTime.now().toUtc());

    return ListView(
      padding: const EdgeInsets.fromLTRB(AppSpace.md, AppSpace.sm, AppSpace.md, AppSpace.xxl),
      children: <Widget>[
        Text(
          'जन्म-लग्न ${result.periods.first.rashiName} से आरंभ; '
          'हर राशि की अवधि उसके स्वामी की स्थिति से।',
          style: AppType.text.bodySmall?.copyWith(color: colors.onSurfaceVariant),
        ),
        const SizedBox(height: AppSpace.sm),
        Card(
          color: colors.primaryContainer,
          child: Padding(
            padding: const EdgeInsets.all(AppSpace.md),
            child: current == null
                ? Text('पहला बारह-राशि चक्र (${result.totalYears} वर्ष) पूरा हो चुका है।',
                    style: AppType.text.bodySmall)
                : Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: <Widget>[
                      Text('वर्तमान चर दशा',
                          style: AppType.text.labelSmall
                              ?.copyWith(color: colors.onPrimaryContainer)),
                      const SizedBox(height: AppSpace.xs),
                      Text('${current.rashiName} · ${current.lordName} · ${current.years} वर्ष',
                          style: AppType.text.titleSmall
                              ?.copyWith(color: colors.onPrimaryContainer)),
                      const SizedBox(height: AppSpace.xs),
                      Text('${_date(current.startUtc)} – ${_date(current.endUtc)}',
                          style: AppType.text.bodySmall
                              ?.copyWith(color: colors.onPrimaryContainer)),
                    ],
                  ),
          ),
        ),
        const SizedBox(height: AppSpace.md),
        Text(
          'सम्पूर्ण क्रम · ${result.forward ? 'सीधा' : 'उल्टा'} · '
          'कुल ${result.totalYears} वर्ष',
          style: AppType.text.titleSmall,
        ),
        const SizedBox(height: AppSpace.xs),
        for (final CharaDashaPeriod p in result.periods)
          Card(
            color: identical(p, current) ? colors.secondaryContainer : null,
            child: ListTile(
              dense: true,
              leading: CircleAvatar(
                radius: 16,
                child: Text('${p.rashi}', style: AppType.text.labelSmall),
              ),
              title: Text('${p.rashiName} · ${p.lordName} · ${p.years} वर्ष'),
              subtitle: Text(
                '${_date(p.startUtc)} – ${_date(p.endUtc)}'
                '${p.note.isEmpty ? '' : ' · ${p.note}'}',
                style: AppType.text.bodySmall,
              ),
            ),
          ),
        const SizedBox(height: AppSpace.sm),
        Text(
          'गणना BPHS 46.155–167 व जैमिनी सूत्र 1.1.25–28 के अनुसार; दिशा, '
          'स्वामी-चयन, उच्च/नीच समायोजन और 12-राशि क्रम सम्मिलित। उप-दशाएँ नहीं हैं।',
          style: AppType.text.bodySmall?.copyWith(color: colors.onSurfaceVariant),
        ),
      ],
    );
  }
}
