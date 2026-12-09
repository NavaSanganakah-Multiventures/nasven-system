// जातक के लिए गोचर — the live sky read from the client's own birth Moon.

import 'package:flutter/material.dart';

import '../data/client.dart';
import '../engine/chart_calculator.dart';
import '../engine/gochar_phala.dart';
import '../engine/tarabal_chandrabal.dart';
import '../theme/design_tokens.dart';
import 'gochar_calendar_screen.dart';

class NatalGocharScreen extends StatefulWidget {
  const NatalGocharScreen({super.key, required this.client});

  final Client client;

  @override
  State<NatalGocharScreen> createState() => _NatalGocharScreenState();
}

class _NatalGocharScreenState extends State<NatalGocharScreen> {
  ChartPayload? _natal;
  String? _error;

  @override
  void initState() {
    super.initState();
    final DateTime? birthUtc = widget.client.tryToUtcDateTime();
    if (birthUtc == null) {
      _error = 'जन्म तिथि या समय अमान्य है — कृपया जातक का विवरण सुधारें।';
    } else {
      _natal = ChartCalculator.computeChart(
        type: ChartType.d1,
        utcTime: birthUtc,
        latitude: widget.client.lat,
        longitude: widget.client.lon,
      );
    }
  }

  ChartPayload _transit() => ChartCalculator.computeChart(
        type: ChartType.d1,
        utcTime: DateTime.now().toUtc(),
        latitude: widget.client.lat,
        longitude: widget.client.lon,
      );

  @override
  Widget build(BuildContext context) {
    if (_error != null || _natal == null) {
      return Scaffold(
        appBar: AppBar(title: const Text('गोचर (जन्म-चन्द्र से)')),
        body: Center(
          child: Padding(
            padding: const EdgeInsets.all(AppSpace.lg),
            child: Text(
              _error ?? 'कुण्डली लोड नहीं हो पाई।',
              textAlign: TextAlign.center,
            ),
          ),
        ),
      );
    }

    final ColorScheme colors = Theme.of(context).colorScheme;
    final ChartPayload transit = _transit();
    final GocharPhalaResult result =
        GocharPhalaEngine.calculate(natal: _natal!, transit: transit);
    final TarabalChandrabalResult moonBala =
        TarabalChandrabalEngine.calculate(natal: _natal!, transit: transit);
    final tarabal = moonBala.tarabal;
    final chandrabal = moonBala.chandrabal;

    return Scaffold(
      appBar: AppBar(
        title: const Text('गोचर (जन्म-चन्द्र से)'),
        actions: <Widget>[
          IconButton(
            tooltip: 'गोचर कैलेंडर',
            icon: const Icon(Icons.route_outlined),
            onPressed: () => Navigator.of(context).push(
              MaterialPageRoute(builder: (_) => const GocharCalendarScreen()),
            ),
          ),
        ],
      ),
      body: ListView(
        padding: const EdgeInsets.fromLTRB(AppSpace.md, AppSpace.sm, AppSpace.md, AppSpace.xxl),
        children: <Widget>[
          Text(
            'जन्म-चन्द्र ${result.moonRashiName} से आज की गोचर स्थिति',
            style: AppType.text.bodySmall?.copyWith(color: colors.onSurfaceVariant),
          ),
          const SizedBox(height: AppSpace.sm),
          for (final GocharStatus s in result.statuses) ...<Widget>[
            Card(
              child: Padding(
                padding: const EdgeInsets.all(AppSpace.md),
                child: Row(
                  children: <Widget>[
                    Icon(
                      s.isActive ? Icons.warning_amber_rounded : Icons.check_circle_outline,
                      size: 20,
                      color: s.isActive
                          ? (s.severity >= 3 ? colors.error : colors.secondary)
                          : colors.tertiary,
                    ),
                    const SizedBox(width: AppSpace.sm),
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: <Widget>[
                          Text(s.title, style: AppType.text.titleSmall),
                          Text(s.detail,
                              style: AppType.text.bodySmall
                                  ?.copyWith(color: colors.onSurfaceVariant)),
                        ],
                      ),
                    ),
                  ],
                ),
              ),
            ),
            const SizedBox(height: AppSpace.xs),
          ],
          if (tarabal != null) ...<Widget>[
            Card(
              child: ListTile(
                leading: Icon(
                  tarabal.auspicious == false
                      ? Icons.warning_amber_rounded
                      : Icons.nightlight_round,
                  color: tarabal.auspicious == false
                      ? colors.error
                      : colors.tertiary,
                ),
                title: Text(
                  'ताराबल — ${tarabal.taraName} (${tarabal.quality})',
                  style: AppType.text.titleSmall,
                ),
                subtitle: Text(
                  tarabal.detail,
                  style: AppType.text.bodySmall
                      ?.copyWith(color: colors.onSurfaceVariant),
                ),
              ),
            ),
            const SizedBox(height: AppSpace.xs),
          ],
          if (chandrabal != null) ...<Widget>[
            Card(
              child: ListTile(
                leading: Icon(
                  Icons.dark_mode_outlined,
                  color: chandrabal.category == 'निर्बल'
                      ? colors.error
                      : (chandrabal.category == 'मध्यम'
                          ? colors.secondary
                          : colors.tertiary),
                ),
                title: Text(
                  'चन्द्रबल — ${chandrabal.category}',
                  style: AppType.text.titleSmall,
                ),
                subtitle: Text(
                  chandrabal.detail,
                  style: AppType.text.bodySmall
                      ?.copyWith(color: colors.onSurfaceVariant),
                ),
              ),
            ),
            const SizedBox(height: AppSpace.xs),
          ],
          const SizedBox(height: AppSpace.sm),
          Card(
            child: Column(
              children: <Widget>[
                for (int i = 0; i < result.rows.length; i++) ...<Widget>[
                  if (i > 0) const Divider(height: 1),
                  Padding(
                    padding: const EdgeInsets.symmetric(
                        horizontal: AppSpace.md, vertical: AppSpace.sm),
                    child: Row(
                      children: <Widget>[
                        Expanded(
                          child: Text(result.rows[i].grahaHindi,
                              style: AppType.text.titleSmall),
                        ),
                        Text(
                          result.rows[i].rashiName,
                          style: AppType.text.bodySmall
                              ?.copyWith(color: colors.onSurfaceVariant),
                        ),
                        const SizedBox(width: AppSpace.sm),
                        Container(
                          padding: const EdgeInsets.symmetric(
                              horizontal: AppSpace.xs, vertical: 2),
                          decoration: BoxDecoration(
                            color: colors.primary.withValues(alpha: 0.10),
                            borderRadius: AppRadius.chip,
                          ),
                          child: Text(
                            '${result.rows[i].houseFromMoon}वाँ',
                            style: AppType.text.labelSmall
                                ?.copyWith(color: colors.primary),
                          ),
                        ),
                        if (result.rows[i].retrograde) ...<Widget>[
                          const SizedBox(width: 4),
                          Text('व',
                              style: AppType.text.labelSmall
                                  ?.copyWith(color: colors.error)),
                        ],
                      ],
                    ),
                  ),
                ],
              ],
            ),
          ),
          const SizedBox(height: AppSpace.sm),
          Text(
            'भाव जन्म-चन्द्र से गिने गए हैं। साढ़े साती = शनि 12, 1 या 2 भाव में; '
            'ढैया = 4 या 8 भाव में; अष्टम शनि = 8वें भाव में। '
            'ताराबल = जन्म नक्षत्र से गोचर चन्द्र का तारा; '
            'चन्द्रबल = जन्म-चन्द्र से गोचर चन्द्र का भाव।',
            style: AppType.text.labelSmall?.copyWith(color: colors.onSurfaceVariant),
          ),
        ],
      ),
    );
  }
}
