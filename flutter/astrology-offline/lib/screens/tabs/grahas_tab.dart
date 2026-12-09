// Planetary positions table tab.
// NASVEN Jyotish Offline. Rule 12 compliant (< 250 lines).

import 'package:flutter/material.dart';
import '../../engine/chart_calculator.dart';
import '../../engine/ephemeris.dart';
import '../../engine/kp_sublord.dart';
import '../analysis/graha_reference_screen.dart';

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
    const planetsList = [
      'lagna', 'sun', 'moon', 'mars', 'mercury',
      'jupiter', 'venus', 'saturn', 'rahu', 'ketu',
    ];
    final colors = Theme.of(context).colorScheme;

    return ListView(
      padding: const EdgeInsets.fromLTRB(12, 12, 12, 96),
      children: [
        Padding(
          padding: const EdgeInsets.only(bottom: 8, left: 4),
          child: Row(
            children: [
              Icon(Icons.swipe, size: 14, color: colors.onSurfaceVariant),
              const SizedBox(width: 6),
              Text('स्क्रॉल करें · ग्रह के नाम पर टैप करें (Tap a graha for its परिचय)',
                  style: TextStyle(fontSize: 11, color: colors.onSurfaceVariant)),
            ],
          ),
        ),
        Card(
          elevation: 0,
          shape: RoundedRectangleBorder(
            borderRadius: BorderRadius.circular(12),
            side: BorderSide(color: colors.outline),
          ),
          child: SingleChildScrollView(
            scrollDirection: Axis.horizontal,
            child: DataTable(
              columnSpacing: 16,
              showCheckboxColumn: false,
              headingRowColor: WidgetStateProperty.all(colors.primary.withAlpha(20)),
              columns: const [
                DataColumn(label: Text('ग्रह', style: TextStyle(fontWeight: FontWeight.bold))),
                DataColumn(label: Text('राशि', style: TextStyle(fontWeight: FontWeight.bold))),
                DataColumn(label: Text('रेखांश (Lon)', style: TextStyle(fontWeight: FontWeight.bold))),
                DataColumn(label: Text('नक्षत्र (पद)', style: TextStyle(fontWeight: FontWeight.bold))),
                DataColumn(label: Text('दैनिक गति', style: TextStyle(fontWeight: FontWeight.bold))),
                DataColumn(label: Text('स्थिति (गति)', style: TextStyle(fontWeight: FontWeight.bold))),
                DataColumn(label: Text('शर / अक्षांश (Lat)', style: TextStyle(fontWeight: FontWeight.bold))),
                DataColumn(label: Text('शर गति', style: TextStyle(fontWeight: FontWeight.bold))),
                DataColumn(label: Text('नक्षत्र स्वामी', style: TextStyle(fontWeight: FontWeight.bold))),
                DataColumn(label: Text('राशि स्वामी', style: TextStyle(fontWeight: FontWeight.bold))),
              ],
              rows: planetsList.map((key) {
                final pos = chart.planets[key];
                if (pos == null) return const DataRow(cells: []);
                return _buildRow(context, key, pos);
              }).where((row) => row.cells.isNotEmpty).toList(),
            ),
          ),
        ),
        const SizedBox(height: 12),
        _buildKpCard(context, planetsList),
      ],
    );
  }

  Widget _buildKpCard(BuildContext context, List<String> planetsList) {
    final ColorScheme colors = Theme.of(context).colorScheme;
    return Card(
      elevation: 0,
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.circular(12),
        side: BorderSide(color: colors.outline),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Padding(
            padding: const EdgeInsets.fromLTRB(12, 10, 12, 4),
            child: Text(
              'KP उप-स्वामी (Krishnamurti Sub-lord)',
              style: TextStyle(fontWeight: FontWeight.bold, color: colors.primary),
            ),
          ),
          SingleChildScrollView(
            scrollDirection: Axis.horizontal,
            child: DataTable(
              columnSpacing: 16,
              headingRowHeight: 34,
              dataRowMinHeight: 30,
              dataRowMaxHeight: 40,
              headingRowColor:
                  WidgetStateProperty.all(colors.primary.withValues(alpha: 0.08)),
              columns: const [
                DataColumn(label: Text('ग्रह', style: TextStyle(fontWeight: FontWeight.bold))),
                DataColumn(label: Text('नक्षत्र (पाद)', style: TextStyle(fontWeight: FontWeight.bold))),
                DataColumn(label: Text('नक्षत्र स्वामी', style: TextStyle(fontWeight: FontWeight.bold))),
                DataColumn(label: Text('उप स्वामी', style: TextStyle(fontWeight: FontWeight.bold))),
                DataColumn(label: Text('प्रति स्वामी', style: TextStyle(fontWeight: FontWeight.bold))),
                DataColumn(label: Text('उप सीमा', style: TextStyle(fontWeight: FontWeight.bold))),
              ],
              rows: planetsList.map((key) {
                final pos = chart.planets[key];
                if (pos == null) return const DataRow(cells: []);
                final kp = KpSublord.forLongitude(pos.nirayanaLon);
                return DataRow(cells: [
                  DataCell(Text(planetHindiNames[key] ?? key,
                      style: const TextStyle(fontWeight: FontWeight.w600))),
                  DataCell(Text('${kp.nakshatraName} (${kp.pada})')),
                  DataCell(Text(kp.nakshatraLord)),
                  DataCell(Text(kp.subLord,
                      style: TextStyle(
                          fontWeight: FontWeight.bold, color: colors.primary))),
                  DataCell(Text(kp.pratiLord)),
                  DataCell(Text(kp.subLordSpan)),
                ]);
              }).where((row) => row.cells.isNotEmpty).toList(),
            ),
          ),
          Padding(
            padding: const EdgeInsets.fromLTRB(12, 6, 12, 10),
            child: Text(
              'नक्षत्र के 13°20\' को विंशोत्तरी अनुपात (7/120 … 17/120) में नौ '
              'उप-भागों में बाँटा गया है; प्रति स्वामी उसी विधि से उप के भीतर।',
              style: TextStyle(fontSize: 11, color: colors.onSurfaceVariant),
            ),
          ),
        ],
      ),
    );
  }

  DataRow _buildRow(BuildContext context, String key, PlanetPosition pos) {
    final name = planetHindiNames[key] ?? key;
    final isLagna = key == 'lagna';
    final isRetro = pos.gatiType == 'वक्री';
    final isStation = pos.gatiType == 'स्थिर';

    final scheme = Theme.of(context).colorScheme;
    final statusColor = isLagna
        ? scheme.onSurfaceVariant
        : (isRetro ? scheme.error : (isStation ? scheme.secondary : scheme.tertiary));

    return DataRow(
      // Tapping a graha opens its classical reference sheet. लग्न is not a
      // graha, so it has no sheet and no tap.
      onSelectChanged: isLagna ? null : (bool? _) => _openReference(context, key),
      cells: [
        DataCell(Text(name, style: const TextStyle(fontWeight: FontWeight.w600))),
        DataCell(Text(pos.rashiName)),
        DataCell(Text(pos.formattedDegree)),
        DataCell(Text('${pos.nakshatraName} (${pos.pada})')),
        DataCell(Text(isLagna ? '—' : '${pos.formattedGati} / दिन')),
        DataCell(
          Text(
            isLagna ? '—' : '${pos.gatiType} (${pos.gatiLabel})',
            style: TextStyle(color: statusColor, fontWeight: FontWeight.bold),
          ),
        ),
        DataCell(Text(isLagna ? '—' : pos.formattedShar)),
        DataCell(Text(isLagna ? '—' : pos.formattedSharGati)),
        DataCell(Text(pos.nakshatraLord)),
        DataCell(Text(pos.rashiLord)),
      ],
    );
  }

  void _openReference(BuildContext context, String grahaId) {
    Navigator.of(context).push(
      MaterialPageRoute<void>(
        builder: (_) => GrahaReferenceScreen(grahaId: grahaId),
      ),
    );
  }
}
