// Planetary positions table tab.
// NASVEN Jyotish Offline.

import 'package:flutter/material.dart';
import '../../engine/chart_calculator.dart';
import '../../engine/ephemeris.dart';

const Map<String, String> planetHindiNames = {
  'lagna': 'लग्न (Lagna)',
  'sun': 'सूर्य (Surya)',
  'moon': 'चन्द्र (Chandra)',
  'mars': 'मंगल (Mangal)',
  'mercury': 'बुध (Budha)',
  'jupiter': 'गुरु (Guru)',
  'venus': 'शुक्र (Shukra)',
  'saturn': 'शनि (Shani)',
  'rahu': 'राहु (Rahu)',
  'ketu': 'केतु (Ketu)',
};

class GrahasTab extends StatelessWidget {
  const GrahasTab({super.key, required this.chart});

  final ChartPayload chart;

  @override
  Widget build(BuildContext context) {
    final planetsList = [
      'lagna',
      'sun',
      'moon',
      'mars',
      'mercury',
      'jupiter',
      'venus',
      'saturn',
      'rahu',
      'ketu',
    ];

    return ListView(
      padding: const EdgeInsets.all(12),
      children: [
        Card(
          elevation: 0,
          shape: RoundedRectangleBorder(
            borderRadius: BorderRadius.circular(12),
            side: BorderSide(color: Theme.of(context).colorScheme.outline),
          ),
          child: SingleChildScrollView(
            scrollDirection: Axis.horizontal,
            child: DataTable(
              columnSpacing: 14,
              headingRowColor: WidgetStateProperty.all(Theme.of(context).colorScheme.primary.withAlpha(20)),
              columns: const [
                DataColumn(label: Text('ग्रह', style: TextStyle(fontWeight: FontWeight.bold))),
                DataColumn(label: Text('राशि', style: TextStyle(fontWeight: FontWeight.bold))),
                DataColumn(label: Text('अंश (Deg)', style: TextStyle(fontWeight: FontWeight.bold))),
                DataColumn(label: Text('नक्षत्र (पद)', style: TextStyle(fontWeight: FontWeight.bold))),
                DataColumn(label: Text('नक्षत्र स्वामी', style: TextStyle(fontWeight: FontWeight.bold))),
                DataColumn(label: Text('राशि स्वामी', style: TextStyle(fontWeight: FontWeight.bold))),
                DataColumn(label: Text('स्थिति', style: TextStyle(fontWeight: FontWeight.bold))),
              ],
              rows: planetsList.map((key) {
                final pos = chart.planets[key];
                if (pos == null) return const DataRow(cells: []);
                return _buildRow(key, pos);
              }).where((row) => row.cells.isNotEmpty).toList(),
            ),
          ),
        ),
      ],
    );
  }

  DataRow _buildRow(String key, PlanetPosition pos) {
    final deg = pos.degreeInRashi.floor();
    final minFrac = (pos.degreeInRashi - deg) * 60;
    final min = minFrac.floor();
    final sec = ((minFrac - min) * 60).round();
    final formattedDeg = "$deg° ${min.toString().padLeft(2, '0')}' ${sec.toString().padLeft(2, '0')}\"";

    final name = planetHindiNames[key] ?? key;
    final isRetroNode = key == 'rahu' || key == 'ketu';

    return DataRow(
      cells: [
        DataCell(Text(name, style: const TextStyle(fontWeight: FontWeight.w600))),
        DataCell(Text(pos.rashiName)),
        DataCell(Text(formattedDeg)),
        DataCell(Text('${pos.nakshatraName} (${pos.pada})')),
        DataCell(Text(pos.nakshatraLord)),
        DataCell(Text(pos.rashiLord)),
        DataCell(
          key == 'lagna'
              ? const Text('—')
              : isRetroNode
                  ? const Text('वक्री (R)', style: TextStyle(color: Colors.red, fontWeight: FontWeight.bold))
                  : const Text('मार्गी (D)', style: TextStyle(color: Colors.green)),
        ),
      ],
    );
  }
}
