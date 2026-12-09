// Ashtakoota Gun Milan result cards and report trigger, extracted from MatchScreen (Rule 12).

import 'package:flutter/material.dart';

import '../engine/gun_milan.dart';
import '../theme/design_tokens.dart';

class MatchResultView extends StatelessWidget {
  const MatchResultView({
    super.key,
    required this.result,
    required this.panchadha,
    required this.onPrintReport,
  });

  final GunMilanResult result;
  final String panchadha;
  final VoidCallback onPrintReport;

  static String fmtScore(double v) =>
      v == v.roundToDouble() ? '${v.toInt()}' : v.toStringAsFixed(1);

  @override
  Widget build(BuildContext context) {
    final ColorScheme colors = Theme.of(context).colorScheme;
    final double ratio = result.total / result.maxTotal;

    return Column(
      children: <Widget>[
        Card(
          child: Padding(
            padding: const EdgeInsets.all(AppSpace.lg),
            child: Column(
              children: <Widget>[
                Text(
                  '${fmtScore(result.total)} / ${fmtScore(result.maxTotal)} गुण',
                  style: AppType.text.displaySmall
                      ?.copyWith(color: colors.primary),
                ),
                const SizedBox(height: AppSpace.xxs),
                Text(result.verdict, style: AppType.text.titleSmall),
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
                        'वर मंगल दोष: ${result.mangalDoshaBoy ? 'हाँ' : 'नहीं'}'
                        '${result.mangalBoyDetail.isEmpty ? '' : ' · ${result.mangalBoyDetail}'}',
                        style: AppType.text.bodySmall?.copyWith(
                          color: result.mangalDoshaBoy
                              ? colors.error
                              : colors.onSurfaceVariant,
                        ),
                      ),
                    ),
                    Expanded(
                      child: Text(
                        'वधू मंगल दोष: ${result.mangalDoshaGirl ? 'हाँ' : 'नहीं'}'
                        '${result.mangalGirlDetail.isEmpty ? '' : ' · ${result.mangalGirlDetail}'}',
                        textAlign: TextAlign.right,
                        style: AppType.text.bodySmall?.copyWith(
                          color: result.mangalDoshaGirl
                              ? colors.error
                              : colors.onSurfaceVariant,
                        ),
                      ),
                    ),
                  ],
                ),
                const SizedBox(height: AppSpace.md),
                OutlinedButton.icon(
                  onPressed: onPrintReport,
                  icon: const Icon(Icons.print_outlined),
                  label: const Text('प्रिंट / PDF मिलान रिपोर्ट'),
                ),
              ],
            ),
          ),
        ),
        const SizedBox(height: AppSpace.md),
        Card(
          child: Column(
            children: <Widget>[
              for (int i = 0; i < result.kootas.length; i++) ...<Widget>[
                if (i > 0) const Divider(height: 1),
                Padding(
                  padding: const EdgeInsets.symmetric(
                    horizontal: AppSpace.md,
                    vertical: AppSpace.sm,
                  ),
                  child: Row(
                    children: <Widget>[
                      Expanded(
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: <Widget>[
                            Text(result.kootas[i].name,
                                style: AppType.text.titleSmall),
                            Text(
                              result.kootas[i].name == 'ग्रह मैत्री' &&
                                      panchadha.isNotEmpty
                                  ? '${result.kootas[i].detail} · पञ्चधा: $panchadha'
                                  : result.kootas[i].detail,
                              style: AppType.text.bodySmall
                                  ?.copyWith(color: colors.onSurfaceVariant),
                            ),
                          ],
                        ),
                      ),
                      Text(
                        '${fmtScore(result.kootas[i].got)}/${fmtScore(result.kootas[i].max)}',
                        style: AppType.text.titleSmall?.copyWith(
                          color: result.kootas[i].got == result.kootas[i].max
                              ? colors.tertiary
                              : (result.kootas[i].got == 0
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
