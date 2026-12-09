import 'package:flutter/material.dart';

import '../theme/app_theme.dart';

/// Renders any backend calculation JSON as clean, readable cards:
/// - nested maps become titled sections
/// - lists become chips (strings) or stacked cards (objects)
/// - scalars become label/value rows
///
/// Every calculation tool gets a presentable result view for free.
class ResultView extends StatelessWidget {
  const ResultView({super.key, required this.data, this.topKeys});

  final Map<String, dynamic> data;
  /// When given, only these keys render (with nested detail), in this order.
  final List<String>? topKeys;

  @override
  Widget build(BuildContext context) {
    final entries = topKeys != null
        ? [
            for (final k in topKeys!)
              if (data[k] != null) MapEntry(k, data[k]),
          ]
        : data.entries.toList();
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        for (final entry in entries) _node(entry.key, entry.value),
      ],
    );
  }

  Widget _node(String key, dynamic value) {
    if (value is Map<String, dynamic>) return _section(key, value);
    if (value is List) return _listSection(key, value);
    return _row(key, value);
  }

  Widget _section(String title, Map<String, dynamic> map) {
    return Padding(
      padding: const EdgeInsets.only(bottom: 10),
      child: Card(
        child: Padding(
          padding: const EdgeInsets.all(14),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(_title(title),
                  style: const TextStyle(fontWeight: FontWeight.w800, fontSize: 14)),
              const SizedBox(height: 8),
              for (final e in map.entries) _node(e.key, e.value),
            ],
          ),
        ),
      ),
    );
  }

  Widget _listSection(String title, List<dynamic> list) {
    // String list -> chips
    if (list.isNotEmpty && list.every((e) => e is String || e is num)) {
      return Padding(
        padding: const EdgeInsets.only(bottom: 10),
        child: Card(
          child: Padding(
            padding: const EdgeInsets.all(14),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(_title(title),
                    style:
                        const TextStyle(fontWeight: FontWeight.w800, fontSize: 14)),
                const SizedBox(height: 8),
                Wrap(
                  spacing: 6,
                  runSpacing: 6,
                  children: [
                    for (final item in list)
                      Chip(
                        label: Text('$item',
                            style: const TextStyle(fontSize: 11)),
                        backgroundColor: AppColors.surfaceRaised,
                        side: const BorderSide(color: AppColors.border),
                      ),
                  ],
                ),
              ],
            ),
          ),
        ),
      );
    }

    // Object list -> stacked mini-cards
    return Padding(
      padding: const EdgeInsets.only(bottom: 10),
      child: Card(
        child: Padding(
          padding: const EdgeInsets.all(14),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(_title(title),
                  style: const TextStyle(fontWeight: FontWeight.w800, fontSize: 14)),
              const SizedBox(height: 6),
              for (final item in list)
                if (item is Map<String, dynamic>)
                  Padding(
                    padding: const EdgeInsets.only(top: 8),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        for (final e in item.entries) _node(e.key, e.value),
                        const Divider(height: 10, color: AppColors.border),
                      ],
                    ),
                  ),
            ],
          ),
        ),
      ),
    );
  }

  Widget _row(String label, dynamic value) {
    if (value == null) return const SizedBox.shrink();
    final text = value is bool ? (value ? 'हाँ' : 'नहीं') : '$value';
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: 3),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Expanded(
            flex: 2,
            child: Text(_title(label),
                style: const TextStyle(fontSize: 12, color: AppColors.textSecondary)),
          ),
          Expanded(
            flex: 3,
            child: Text(text,
                style: const TextStyle(fontSize: 12.5, height: 1.35)),
          ),
        ],
      ),
    );
  }

  String _title(String key) => key
      .replaceAllMapped(RegExp(r'([a-z])([A-Z])'), (m) => '${m[1]} ${m[2]}')
      .replaceAll('_', ' ')
      .trim();
}
