// Visual Chart View Tab (D1, Moon, D9, Gochar).
// NASVEN Jyotish Offline.

import 'package:flutter/material.dart';
import '../../engine/chart_calculator.dart';
import '../../engine/constants.dart';
import '../../widgets/north_indian_chart.dart';
import '../../widgets/south_indian_chart.dart';

class ChartViewTab extends StatefulWidget {
  const ChartViewTab({
    super.key,
    required this.chart,
    required this.title,
    required this.subtitle,
  });

  final ChartPayload chart;
  final String title;
  final String subtitle;

  @override
  State<ChartViewTab> createState() => _ChartViewTabState();
}

class _ChartViewTabState extends State<ChartViewTab> {
  bool _south = false;

  @override
  Widget build(BuildContext context) {
    final ChartPayload chart = widget.chart;
    final lagnaHouse = chart.houses[1];
    final lagnaRashiName = lagnaHouse?.rashiName ?? 'मेष';

    return ListView(
      padding: const EdgeInsets.fromLTRB(16, 12, 16, 96),
      children: [
        Row(
          mainAxisAlignment: MainAxisAlignment.spaceBetween,
          children: [
            Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(widget.title, style: const TextStyle(fontSize: 18, fontWeight: FontWeight.bold)),
                Text(widget.subtitle, style: TextStyle(fontSize: 12, color: Theme.of(context).colorScheme.onSurfaceVariant)),
              ],
            ),
            Chip(
              label: Text('लग्न: $lagnaRashiName', style: const TextStyle(fontWeight: FontWeight.bold, fontSize: 12)),
              backgroundColor: Theme.of(context).colorScheme.primary.withAlpha(30),
              side: BorderSide.none,
            ),
          ],
        ),
        const SizedBox(height: 8),
        Align(
          alignment: Alignment.centerLeft,
          child: SegmentedButton<bool>(
            segments: const <ButtonSegment<bool>>[
              ButtonSegment<bool>(value: false, label: Text('उत्तर')),
              ButtonSegment<bool>(value: true, label: Text('दक्षिण')),
            ],
            selected: <bool>{_south},
            showSelectedIcon: false,
            onSelectionChanged: (Set<bool> selection) =>
                setState(() => _south = selection.first),
          ),
        ),
        const SizedBox(height: 12),
        FittedBox(
          fit: BoxFit.scaleDown,
          child: _south
              ? SouthIndianChart(chart: chart, size: 300)
              : NorthIndianChart(chart: chart, size: 300),
        ),
        const SizedBox(height: 16),
        _buildInfoCard(context, lagnaRashiName),
      ],
    );
  }

  Widget _buildInfoCard(BuildContext context, String lagnaRashiName) {
    int kendraCount = 0;
    int trikonaCount = 0;

    for (final h in [1, 4, 7, 10]) {
      kendraCount += widget.chart.houses[h]?.planets.length ?? 0;
    }
    for (final h in [1, 5, 9]) {
      trikonaCount += widget.chart.houses[h]?.planets.length ?? 0;
    }

    return Card(
      elevation: 0,
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.circular(12),
        side: BorderSide(color: Theme.of(context).colorScheme.outline),
      ),
      child: Padding(
        padding: const EdgeInsets.all(12),
        child: Column(
          children: [
            _buildRow(context, 'अयनांश (Ayanamsa)', 'चित्रापक्षीय लाहिरी (Chitra Lahiri)'),
            const Divider(height: 12),
            _buildRow(context, 'गणना इंजन (Engine)', engineVersion),
            const Divider(height: 12),
            _buildRow(context, 'प्रथम भाव (लग्न)', '$lagnaRashiName (राशि ${widget.chart.lagnaRashi})'),
            const Divider(height: 12),
            _buildRow(context, 'केन्द्र भाव (1, 4, 7, 10)', '$kendraCount ग्रह'),
            const Divider(height: 12),
            _buildRow(context, 'त्रिकोण भाव (1, 5, 9)', '$trikonaCount ग्रह'),
          ],
        ),
      ),
    );
  }

  Widget _buildRow(BuildContext context, String label, String value) {
    return Row(
      mainAxisAlignment: MainAxisAlignment.spaceBetween,
      children: [
        Text(label, style: TextStyle(fontSize: 13, color: Theme.of(context).colorScheme.onSurfaceVariant)),
        Text(value, style: const TextStyle(fontSize: 13, fontWeight: FontWeight.w600)),
      ],
    );
  }
}
