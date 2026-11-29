// गोचर कैलेंडर — the next months of sign changes, retrogrades and sankrantis.

import 'package:flutter/foundation.dart';
import 'package:flutter/material.dart';

import '../engine/gochar_events.dart';
import '../theme/app_theme.dart';
import '../theme/design_tokens.dart';

class GocharCalendarScreen extends StatefulWidget {
  const GocharCalendarScreen({super.key});

  @override
  State<GocharCalendarScreen> createState() => _GocharCalendarScreenState();
}

class _GocharCalendarScreenState extends State<GocharCalendarScreen> {
  static const List<int> _horizons = <int>[90, 180, 365];

  int _days = 90;
  List<GocharEvent>? _events;
  bool _loading = true;
  String? _error;

  @override
  void initState() {
    super.initState();
    _scan();
  }

  Future<void> _scan() async {
    setState(() {
      _loading = true;
      _error = null;
    });
    try {
      final List<GocharEvent> events = await compute(
        scanGocharEvents,
        GocharScanArgs(fromMs: DateTime.now().toUtc().millisecondsSinceEpoch, days: _days),
      );
      if (!mounted) return;
      setState(() {
        _events = events;
        _loading = false;
      });
    } catch (e) {
      if (!mounted) return;
      setState(() {
        _error = '$e';
        _loading = false;
      });
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(
        title: const Text('गोचर कैलेंडर'),
        actions: <Widget>[
          IconButton(
            tooltip: 'फिर गिनें',
            icon: const Icon(Icons.refresh),
            onPressed: _loading ? null : _scan,
          ),
        ],
      ),
      body: Column(
        children: <Widget>[
          Padding(
            padding: const EdgeInsets.fromLTRB(AppSpace.md, AppSpace.sm, AppSpace.md, 0),
            child: Row(
              children: <Widget>[
                for (final int d in _horizons) ...<Widget>[
                  Padding(
                    padding: const EdgeInsets.only(right: AppSpace.xs),
                    child: ChoiceChip(
                      label: Text(spanLabel(d)),
                      selected: _days == d,
                      onSelected: (_) {
                        if (_days == d) return;
                        setState(() => _days = d);
                        _scan();
                      },
                    ),
                  ),
                ],
              ],
            ),
          ),
          Expanded(child: _body()),
        ],
      ),
    );
  }

  Widget _body() {
    final ColorScheme colors = Theme.of(context).colorScheme;

    if (_loading) {
      return const Center(
        child: Padding(
          padding: EdgeInsets.all(AppSpace.xl),
          child: Column(
            mainAxisAlignment: MainAxisAlignment.center,
            children: <Widget>[
              CircularProgressIndicator(),
              SizedBox(height: AppSpace.md),
              Text('आकाश की गणना चल रही है…'),
            ],
          ),
        ),
      );
    }
    if (_error != null) {
      return Center(child: Text('गणना नहीं हो सकी: $_error'));
    }
    final List<GocharEvent> events = _events ?? const <GocharEvent>[];
    if (events.isEmpty) {
      return const Center(child: Text('इस अवधि में कोई परिवर्तन नहीं मिला'));
    }

    // Group by month, keeping the scan order.
    final List<Widget> children = <Widget>[];
    String? lastKey;
    for (final GocharEvent e in events) {
      final DateTime local = e.atUtc.add(const Duration(minutes: 330));
      final String key = '${local.month}/${local.year}';
      if (key != lastKey) {
        lastKey = key;
        children.add(Padding(
          padding: const EdgeInsets.fromLTRB(AppSpace.xs, AppSpace.md, AppSpace.xs, AppSpace.xs),
          child: Text(_monthName(local.month) + ' ${local.year}',
              style: AppType.text.labelSmall?.copyWith(color: colors.onSurfaceVariant)),
        ));
      }
      children.add(_eventCard(e, local));
    }

    return ListView(
      padding: const EdgeInsets.fromLTRB(AppSpace.md, 0, AppSpace.md, AppSpace.xxl),
      children: <Widget>[
        Padding(
          padding: const EdgeInsets.symmetric(vertical: AppSpace.xs),
          child: Text(
            '${events.length} परिवर्तन · अगले ${spanLabel(_days)}',
            style: AppType.text.bodySmall?.copyWith(color: colors.onSurfaceVariant),
          ),
        ),
        ...children,
      ],
    );
  }

  Widget _eventCard(GocharEvent e, DateTime local) {
    final ColorScheme colors = Theme.of(context).colorScheme;
    final Color tone = switch (e.tone) {
      1 => colors.tertiary,
      2 => colors.secondary,
      _ => colors.primary,
    };

    return Card(
      margin: const EdgeInsets.only(bottom: AppSpace.xs),
      child: Padding(
        padding: const EdgeInsets.symmetric(horizontal: AppSpace.md, vertical: AppSpace.sm),
        child: Row(
          children: <Widget>[
            SizedBox(
              width: 46,
              child: Column(
                children: <Widget>[
                  Text('${local.day}',
                      style: AppType.text.titleSmall?.copyWith(color: colors.primary)),
                  Text(_monthShort(local.month),
                      style: AppType.text.labelSmall
                          ?.copyWith(color: colors.onSurfaceVariant)),
                ],
              ),
            ),
            const SizedBox(width: AppSpace.xs),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: <Widget>[
                  Text('${e.grahaHindi} — ${e.detail}', style: AppType.text.bodySmall),
                  Text(
                    '${e.kind} · ${local.hour.toString().padLeft(2, '0')}:'
                    '${local.minute.toString().padLeft(2, '0')}',
                    style: AppType.text.labelSmall?.copyWith(color: tone),
                  ),
                ],
              ),
            ),
          ],
        ),
      ),
    );
  }

  static String _monthName(int m) => const <String>[
        'जनवरी', 'फ़रवरी', 'मार्च', 'अप्रैल', 'मई', 'जून',
        'जुलाई', 'अगस्त', 'सितम्बर', 'अक्टूबर', 'नवम्बर', 'दिसम्बर',
      ][m - 1];

  static String _monthShort(int m) => const <String>[
        'जन', 'फ़र', 'मार्च', 'अप्रै', 'मई', 'जून',
        'जुल', 'अग', 'सित', 'अक्टू', 'नव', 'दिस',
      ][m - 1];
}
