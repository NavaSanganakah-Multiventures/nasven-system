// Graha Spashta: true, mean, aphelion and perihelion for every graha.

import 'package:flutter/material.dart';

import '../../engine/constants.dart';
import '../../engine/graha_research.dart';
import '../../theme/design_tokens.dart';
import 'research_context.dart';

class GrahaSpashtaTab extends StatelessWidget {
  const GrahaSpashtaTab({super.key, required this.controller});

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
        final List<GrahaResearchRow> vedic =
            result.rows.where((GrahaResearchRow r) => !r.outer).toList();
        final List<GrahaResearchRow> outer =
            result.rows.where((GrahaResearchRow r) => r.outer).toList();
        return ListView(
          padding: const EdgeInsets.fromLTRB(
            AppSpace.md,
            AppSpace.sm,
            AppSpace.md,
            AppSpace.xxl,
          ),
          children: <Widget>[
            _header(context, ctx, result),
            const SizedBox(height: AppSpace.md),
            _table(context, 'वैदिक नवग्रह', vedic),
            const SizedBox(height: AppSpace.md),
            _table(context, 'बाह्य ग्रह', outer),
            const SizedBox(height: AppSpace.sm),
            Text(
              'स्पष्ट = भू-केन्द्रीय निरयन रेखांश · मध्यम = J2000 mean elements · '
              'मंदोच्च/शीघ्रोच्च = सौर कक्षा के अपसौर/उपसौर।',
              style: AppType.text.labelSmall
                  ?.copyWith(color: Theme.of(context).colorScheme.onSurfaceVariant),
            ),
          ],
        );
      },
    );
  }

  Widget _header(
    BuildContext context,
    ResearchContext ctx,
    GrahaResearchResult result,
  ) {
    final ColorScheme colors = Theme.of(context).colorScheme;
    return Card(
      child: Padding(
        padding: const EdgeInsets.all(AppSpace.md),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: <Widget>[
            Text('ग्रह स्पष्ट · Research', style: AppType.text.titleMedium),
            const SizedBox(height: AppSpace.xs),
            Text(
              '${ctx.placeName} · ${_local(ctx.local)} · '
              'लग्न ${rashiNamesHindi[result.lagnaRashi - 1]}',
              style: AppType.text.bodySmall?.copyWith(color: colors.onSurfaceVariant),
            ),
            const SizedBox(height: 2),
            Text(
              'अयनांश ${result.ayanamsa.toStringAsFixed(4)}° · '
              'LST ${result.lstHours.toStringAsFixed(3)} h · '
              'क्रान्ति-वृत्त ${result.obliquity.toStringAsFixed(4)}°',
              style: AppType.text.labelSmall?.copyWith(color: colors.onSurfaceVariant),
            ),
          ],
        ),
      ),
    );
  }

  Widget _table(
    BuildContext context,
    String title,
    List<GrahaResearchRow> rows,
  ) {
    final ColorScheme colors = Theme.of(context).colorScheme;
    return Card(
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: <Widget>[
          Padding(
            padding: const EdgeInsets.fromLTRB(
              AppSpace.md,
              AppSpace.sm,
              AppSpace.md,
              AppSpace.xxs,
            ),
            child: Text(title, style: AppType.text.titleSmall),
          ),
          SingleChildScrollView(
            scrollDirection: Axis.horizontal,
            child: DataTable(
              columnSpacing: 14,
              headingRowHeight: 34,
              dataRowMinHeight: 30,
              dataRowMaxHeight: 40,
              headingRowColor: WidgetStatePropertyAll(
                colors.primary.withValues(alpha: 0.06),
              ),
              columns: const <DataColumn>[
                DataColumn(label: Text('ग्रह')),
                DataColumn(label: Text('राशि / अंश')),
                DataColumn(label: Text('नक्षत्र / पाद')),
                DataColumn(label: Text('स्पष्ट')),
                DataColumn(label: Text('मध्यम')),
                DataColumn(label: Text('मंदोच्च')),
                DataColumn(label: Text('शीघ्रोच्च')),
                DataColumn(label: Text('गति')),
                DataColumn(label: Text('दूरी')),
                DataColumn(label: Text('क्रान्ति')),
                DataColumn(label: Text('ऊँचाई / दिगंश')),
              ],
              rows: <DataRow>[
                for (final GrahaResearchRow row in rows)
                  DataRow(
                    cells: <DataCell>[
                      DataCell(Text(row.nameHindi,
                          style: const TextStyle(fontWeight: FontWeight.w600))),
                      DataCell(Text(
                          '${row.rashiName} ${row.degreeInRashi.toStringAsFixed(2)}°')),
                      DataCell(Text('${row.nakshatraName} (${row.pada})')),
                      DataCell(Text(_deg(row.trueLon))),
                      DataCell(Text(_deg(row.meanLon))),
                      DataCell(Text(row.hasMandoch ? _deg(row.mandoch) : '—')),
                      DataCell(Text(row.hasMandoch ? _deg(row.sheeghroch) : '—')),
                      DataCell(Text(
                        row.outer
                            ? '—'
                            : '${row.gati.abs().toStringAsFixed(3)}° ${row.gatiType}',
                        style: TextStyle(
                          color: row.retrograde ? colors.error : null,
                          fontWeight: row.retrograde ? FontWeight.w600 : null,
                        ),
                      )),
                      DataCell(Text(
                        row.distanceAu > 0
                            ? '${row.distanceAu.toStringAsFixed(3)} AU'
                            : '—',
                      )),
                      DataCell(Text('${row.declination.toStringAsFixed(1)}°')),
                      DataCell(Text(
                        '${row.altitude.toStringAsFixed(0)}° / '
                        '${row.azimuth.toStringAsFixed(0)}°',
                      )),
                    ],
                  ),
              ],
            ),
          ),
          const SizedBox(height: AppSpace.xs),
        ],
      ),
    );
  }

  static String _deg(double value) =>
      value.isNaN ? '—' : '${value.toStringAsFixed(2)}°';

  static String _local(DateTime local) {
    String two(int v) => v.toString().padLeft(2, '0');
    return '${two(local.day)}/${two(local.month)}/${local.year} '
        '${two(local.hour)}:${two(local.minute)}';
  }
}
