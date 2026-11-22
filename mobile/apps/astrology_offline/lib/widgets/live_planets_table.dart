// Live Sky Planets Table with horizontal scroll. Rule 12 compliant (< 250 lines).

import 'package:flutter/material.dart';
import '../engine/chart_calculator.dart';

class LivePlanetsTable extends StatelessWidget {
  const LivePlanetsTable({
    super.key,
    required this.chart,
    required this.isLive,
  });

  final ChartPayload chart;
  final bool isLive;

  @override
  Widget build(BuildContext context) {
    final colors = Theme.of(context).colorScheme;
    return Card(
      child: Padding(
        padding: const EdgeInsets.all(12),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Row(
              mainAxisAlignment: MainAxisAlignment.spaceBetween,
              children: [
                const Text(
                  'ग्रह स्पष्ट, गति एवं शर स्थिति',
                  style: TextStyle(fontWeight: FontWeight.bold, fontSize: 15),
                ),
                if (isLive)
                  Container(
                    padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 2),
                    decoration: BoxDecoration(
                      color: Colors.green.withAlpha(25),
                      borderRadius: BorderRadius.circular(12),
                      border: Border.all(color: Colors.green.withAlpha(80)),
                    ),
                    child: const Row(
                      mainAxisSize: MainAxisSize.min,
                      children: [
                        Icon(Icons.circle, size: 7, color: Colors.green),
                        SizedBox(width: 4),
                        Text(
                          'लाइव',
                          style: TextStyle(fontSize: 10, color: Colors.green, fontWeight: FontWeight.bold),
                        ),
                      ],
                    ),
                  ),
              ],
            ),
            const SizedBox(height: 4),
            Row(
              children: [
                Icon(Icons.swipe, size: 13, color: colors.onSurfaceVariant),
                const SizedBox(width: 4),
                Text(
                  'क्षैतिज स्क्रॉल करें (Swipe horizontally to view all)',
                  style: TextStyle(fontSize: 11, color: colors.onSurfaceVariant),
                ),
              ],
            ),
            const Divider(height: 16),
            SingleChildScrollView(
              scrollDirection: Axis.horizontal,
              child: DataTable(
                columnSpacing: 14,
                headingRowHeight: 38,
                dataRowMinHeight: 40,
                dataRowMaxHeight: 48,
                headingRowColor: WidgetStateProperty.all(colors.primary.withAlpha(20)),
                columns: const [
                  DataColumn(label: Text('ग्रह', style: TextStyle(fontWeight: FontWeight.bold))),
                  DataColumn(label: Text('राशि', style: TextStyle(fontWeight: FontWeight.bold))),
                  DataColumn(label: Text('रेखांश', style: TextStyle(fontWeight: FontWeight.bold))),
                  DataColumn(label: Text('दैनिक गति', style: TextStyle(fontWeight: FontWeight.bold))),
                  DataColumn(label: Text('स्थिति', style: TextStyle(fontWeight: FontWeight.bold))),
                  DataColumn(label: Text('शर (अक्षांश)', style: TextStyle(fontWeight: FontWeight.bold))),
                  DataColumn(label: Text('शर गति', style: TextStyle(fontWeight: FontWeight.bold))),
                  DataColumn(label: Text('नक्षत्र (पद)', style: TextStyle(fontWeight: FontWeight.bold))),
                ],
                rows: chart.planets.values.map((p) {
                  final statusColor = p.isRetrograde
                      ? Colors.deepOrange
                      : (p.gatiType == 'स्थिर' ? Colors.blueGrey : Colors.green);
                  return DataRow(
                    cells: [
                      DataCell(Text(p.nameHindi, style: const TextStyle(fontWeight: FontWeight.bold))),
                      DataCell(Text(p.rashiName)),
                      DataCell(Text(p.formattedDegree)),
                      DataCell(Text(p.formattedGati)),
                      DataCell(Container(
                        padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 2),
                        decoration: BoxDecoration(
                          color: statusColor.withAlpha(25),
                          borderRadius: BorderRadius.circular(4),
                        ),
                        child: Text(
                          p.gatiLabel,
                          style: TextStyle(fontSize: 11, fontWeight: FontWeight.bold, color: statusColor),
                        ),
                      )),
                      DataCell(Text(p.formattedShar)),
                      DataCell(Text(p.formattedSharGati)),
                      DataCell(Text('${p.nakshatraName} (${p.pada})')),
                    ],
                  );
                }).toList(),
              ),
            ),
          ],
        ),
      ),
    );
  }
}
