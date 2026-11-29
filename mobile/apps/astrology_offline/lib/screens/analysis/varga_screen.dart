// Divisional charts — pick a varga, see the chart.

import 'package:flutter/material.dart';
import '../../engine/chart_calculator.dart';
import '../../engine/varga.dart';
import '../../theme/design_tokens.dart';
import '../../widgets/north_indian_chart.dart';

class VargaScreen extends StatefulWidget {
  const VargaScreen({super.key, required this.d1});

  final ChartPayload d1;

  @override
  State<VargaScreen> createState() => _VargaScreenState();
}

class _VargaScreenState extends State<VargaScreen> {
  int _divisions = 9;

  @override
  Widget build(BuildContext context) {
    final ColorScheme colors = Theme.of(context).colorScheme;
    final VargaInfo info = vargaList.firstWhere((VargaInfo v) => v.divisions == _divisions);
    final ChartPayload chart = VargaEngine.buildChart(widget.d1, _divisions);

    return Scaffold(
      appBar: AppBar(title: const Text('वर्ग कुण्डली')),
      body: ListView(
        padding: const EdgeInsets.fromLTRB(AppSpace.md, AppSpace.sm, AppSpace.md, AppSpace.xxl),
        children: <Widget>[
          Text(
            'राशि के 30° को ${_divisions == 1 ? 'एक' : '$_divisions'} भागों में बाँटकर बनी कुण्डली',
            style: AppType.text.bodySmall?.copyWith(color: colors.onSurfaceVariant),
          ),
          const SizedBox(height: AppSpace.sm),
          SingleChildScrollView(
            scrollDirection: Axis.horizontal,
            child: Row(
              children: <Widget>[
                for (final VargaInfo v in vargaList) ...<Widget>[
                  Padding(
                    padding: const EdgeInsets.only(right: AppSpace.xs),
                    child: ChoiceChip(
                      label: Text(v.nameHindi),
                      selected: v.divisions == _divisions,
                      onSelected: (_) => setState(() => _divisions = v.divisions),
                    ),
                  ),
                ],
              ],
            ),
          ),
          const SizedBox(height: AppSpace.md),
          Card(
            child: Padding(
              padding: const EdgeInsets.all(AppSpace.md),
              child: Column(
                children: <Widget>[
                  Text(info.nameHindi, style: AppType.text.titleSmall),
                  const SizedBox(height: AppSpace.sm),
                  RepaintBoundary(
                    child: FittedBox(
                      fit: BoxFit.scaleDown,
                      child: NorthIndianChart(chart: chart, size: 300),
                    ),
                  ),
                ],
              ),
            ),
          ),
          const SizedBox(height: AppSpace.md),
          Card(
            child: Column(
              children: <Widget>[
                for (final String id in <String>[
                  'lagna', 'sun', 'moon', 'mars', 'mercury', 'jupiter', 'venus', 'saturn', 'rahu', 'ketu',
                ])
                  if (chart.planets[id] != null)
                    ListTile(
                      dense: true,
                      title: Text(chart.planets[id]!.nameHindi),
                      trailing: Text(
                        '${chart.planets[id]!.rashiName} · ${chart.planets[id]!.formattedDegree}',
                        style: AppType.text.bodySmall,
                      ),
                    ),
              ],
            ),
          ),
        ],
      ),
    );
  }
}
