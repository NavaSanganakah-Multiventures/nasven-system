// A generic fact list — the shape most of the analysis screens need.

import 'package:flutter/material.dart';
import '../../theme/design_tokens.dart';

class FactRow {
  const FactRow({required this.label, required this.value, this.note, this.tone = 0});

  final String label;
  final String value;
  final String? note;

  /// 0 neutral, 1 good, 2 caution, 3 bad
  final int tone;
}

class FactsScreen extends StatelessWidget {
  const FactsScreen({
    super.key,
    required this.title,
    this.subtitle,
    required this.rows,
    this.footer,
  });

  final String title;
  final String? subtitle;
  final List<FactRow> rows;
  final String? footer;

  Color _toneColor(ColorScheme c, int tone) => switch (tone) {
        1 => c.tertiary,
        2 => c.secondary,
        3 => c.error,
        _ => c.onSurface,
      };

  @override
  Widget build(BuildContext context) {
    final ColorScheme colors = Theme.of(context).colorScheme;

    return Scaffold(
      appBar: AppBar(title: Text(title)),
      body: ListView(
        padding: const EdgeInsets.fromLTRB(AppSpace.md, AppSpace.sm, AppSpace.md, AppSpace.xxl),
        children: <Widget>[
          if (subtitle != null) ...<Widget>[
            Text(subtitle!,
                style: AppType.text.bodySmall?.copyWith(color: colors.onSurfaceVariant)),
            const SizedBox(height: AppSpace.sm),
          ],
          Card(
            child: Column(
              children: <Widget>[
                for (int i = 0; i < rows.length; i++) ...<Widget>[
                  if (i > 0) const Divider(height: 1),
                  Padding(
                    padding: const EdgeInsets.symmetric(
                        horizontal: AppSpace.md, vertical: AppSpace.sm),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: <Widget>[
                        Row(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: <Widget>[
                            Expanded(
                              flex: 4,
                              child: Text(rows[i].label,
                                  style: AppType.text.bodySmall
                                      ?.copyWith(color: colors.onSurfaceVariant)),
                            ),
                            const SizedBox(width: AppSpace.xs),
                            Expanded(
                              flex: 5,
                              child: Text(
                                rows[i].value,
                                textAlign: TextAlign.right,
                                style: AppType.text.titleSmall
                                    ?.copyWith(color: _toneColor(colors, rows[i].tone)),
                              ),
                            ),
                          ],
                        ),
                        if (rows[i].note != null) ...<Widget>[
                          const SizedBox(height: 2),
                          Text(rows[i].note!,
                              style: AppType.text.labelSmall
                                  ?.copyWith(color: colors.onSurfaceVariant)),
                        ],
                      ],
                    ),
                  ),
                ],
              ],
            ),
          ),
          if (footer != null) ...<Widget>[
            const SizedBox(height: AppSpace.md),
            Text(footer!,
                style: AppType.text.labelSmall?.copyWith(color: colors.onSurfaceVariant)),
          ],
        ],
      ),
    );
  }
}
