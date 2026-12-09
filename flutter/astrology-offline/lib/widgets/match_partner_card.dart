import 'package:flutter/material.dart';

import '../data/client.dart';
import '../engine/chart_calculator.dart';
import '../engine/ephemeris.dart';
import '../theme/design_tokens.dart';
import 'client_picker.dart';
import 'north_indian_chart.dart';

/// Picker card opening [showClientPicker] for वर / वधू partner selection.
class MatchPartnerPicker extends StatelessWidget {
  const MatchPartnerPicker({
    super.key,
    required this.label,
    required this.value,
    required this.clients,
    required this.onChanged,
  });

  final String label;
  final Client? value;
  final List<Client> clients;
  final ValueChanged<Client?> onChanged;

  @override
  Widget build(BuildContext context) {
    final ColorScheme colors = Theme.of(context).colorScheme;
    final Client? selected = value;
    return Card(
      child: ListTile(
        leading: Icon(
          selected == null ? Icons.person_search_outlined : Icons.person,
          color: colors.primary,
        ),
        title: Text(selected?.name ?? 'जातक चुनें', style: AppType.text.titleSmall),
        subtitle: Text(
          selected == null
              ? label
              : '$label · ${selected.dob} · ${selected.placeName}',
          maxLines: 1,
          overflow: TextOverflow.ellipsis,
          style: AppType.text.bodySmall?.copyWith(color: colors.onSurfaceVariant),
        ),
        trailing: Icon(Icons.search, color: colors.onSurfaceVariant),
        onTap: () async {
          final Client? picked =
              await showClientPicker(context, clients, title: label);
          if (picked != null) onChanged(picked);
        },
      ),
    );
  }
}

/// Compact card displaying partner name, Chandra nakshatra/pada, and mini D1 chart.
class MatchPartnerCard extends StatelessWidget {
  const MatchPartnerCard({
    super.key,
    required this.label,
    required this.client,
    required this.chart,
  });

  final String label;
  final Client client;
  final ChartPayload chart;

  @override
  Widget build(BuildContext context) {
    final ColorScheme colors = Theme.of(context).colorScheme;
    final PlanetPosition? moon = chart.planets['moon'];
    final String moonLabel = moon == null
        ? 'चन्द्र स्थिति अनुपलब्ध'
        : '${moon.rashiName} · ${moon.nakshatraName} (${moon.pada})';

    return Card(
      child: Padding(
        padding: const EdgeInsets.all(AppSpace.xs),
        child: Column(
          children: <Widget>[
            Text(
              '$label: ${client.name}',
              maxLines: 1,
              overflow: TextOverflow.ellipsis,
              style: AppType.text.titleSmall,
            ),
            const SizedBox(height: 2),
            Text(
              moonLabel,
              style: AppType.text.labelSmall?.copyWith(
                color: colors.onSurfaceVariant,
              ),
            ),
            const SizedBox(height: AppSpace.xs),
            FittedBox(
              fit: BoxFit.scaleDown,
              child: NorthIndianChart(chart: chart, size: 150),
            ),
          ],
        ),
      ),
    );
  }
}
