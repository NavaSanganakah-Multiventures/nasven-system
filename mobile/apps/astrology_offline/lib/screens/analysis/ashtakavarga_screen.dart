// अष्टकवर्ग — bindu table per graha and the Sarvashtakavarga total.

import 'package:flutter/material.dart';
import '../../engine/ashtakavarga.dart';
import '../../engine/chart_calculator.dart';
import '../../engine/constants.dart';
import '../../theme/design_tokens.dart';

class AshtakavargaScreen extends StatefulWidget {
  const AshtakavargaScreen({super.key, required this.d1});

  final ChartPayload d1;

  @override
  State<AshtakavargaScreen> createState() => _AshtakavargaScreenState();
}

class _AshtakavargaScreenState extends State<AshtakavargaScreen> {
  late final AshtakavargaResult _result = AshtakavargaEngine.calculate(widget.d1);

  static const Map<String, String> _names = <String, String>{
    'sun': 'सूर्य', 'moon': 'चन्द्र', 'mars': 'मंगल', 'mercury': 'बुध',
    'jupiter': 'गुरु', 'venus': 'शुक्र', 'saturn': 'शनि',
  };

  @override
  Widget build(BuildContext context) {
    final ColorScheme colors = Theme.of(context).colorScheme;

    return Scaffold(
      appBar: AppBar(title: const Text('अष्टकवर्ग')),
      body: ListView(
        padding: const EdgeInsets.fromLTRB(AppSpace.md, AppSpace.sm, AppSpace.md, AppSpace.xxl),
        children: <Widget>[
          Text(
            'सर्वाष्टकवर्ग का कुल योग ${_result.total} बिन्दु — शास्त्र में 337 बिन्दु माने गए हैं।',
            style: AppType.text.bodySmall?.copyWith(color: colors.onSurfaceVariant),
          ),
          const SizedBox(height: AppSpace.sm),
          Card(
            child: SingleChildScrollView(
              scrollDirection: Axis.horizontal,
              child: DataTable(
                columnSpacing: 14,
                headingRowHeight: 36,
                dataRowMinHeight: 34,
                dataRowMaxHeight: 38,
                columns: <DataColumn>[
                  const DataColumn(label: Text('राशि')),
                  for (final String g in ashtakavargaGrahas)
                    DataColumn(label: Text(_names[g] ?? g)),
                  const DataColumn(label: Text('सर्व')),
                ],
                rows: <DataRow>[
                  for (int r = 0; r < 12; r++)
                    DataRow(
                      cells: <DataCell>[
                        DataCell(Text(rashiNamesHindi[r])),
                        for (final String g in ashtakavargaGrahas)
                          DataCell(Text('${_result.bav[g]![r]}')),
                        DataCell(Text(
                          '${_result.sav[r]}',
                          style: TextStyle(
                            fontWeight: FontWeight.w700,
                            color: _result.sav[r] >= 28 ? colors.tertiary : colors.onSurface,
                          ),
                        )),
                      ],
                    ),
                ],
              ),
            ),
          ),
          const SizedBox(height: AppSpace.md),
          Card(
            child: Padding(
              padding: const EdgeInsets.all(AppSpace.md),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: <Widget>[
                  Text('राशि अनुसार सर्व बिन्दु', style: AppType.text.titleSmall),
                  const SizedBox(height: AppSpace.xs),
                  for (int r = 0; r < 12; r++)
                    Padding(
                      padding: const EdgeInsets.symmetric(vertical: 3),
                      child: Row(
                        children: <Widget>[
                          SizedBox(
                            width: 70,
                            child: Text(rashiNamesHindi[r], style: AppType.text.bodySmall),
                          ),
                          Expanded(
                            child: ClipRRect(
                              borderRadius: AppRadius.chip,
                              child: LinearProgressIndicator(
                                value: (_result.sav[r] / 40).clamp(0.0, 1.0),
                                minHeight: 8,
                                backgroundColor: colors.surfaceContainerHighest,
                              ),
                            ),
                          ),
                          const SizedBox(width: AppSpace.xs),
                          SizedBox(
                            width: 46,
                            child: Text('${_result.sav[r]}',
                                textAlign: TextAlign.right,
                                style: AppType.text.labelMedium),
                          ),
                        ],
                      ),
                    ),
                ],
              ),
            ),
          ),
          const SizedBox(height: AppSpace.sm),
          Text(
            'स्रोत: पराशर भिन्नाष्टकवर्ग सारणी। 28+ बिन्दु वाली राशि गोचर में शुभ मानी जाती है।',
            style: AppType.text.labelSmall?.copyWith(color: colors.onSurfaceVariant),
          ),
        ],
      ),
    );
  }
}
