// Live Sky Gochar (Transit) & Real-time Panchang.
//
// The astronomy is pre-computed in an isolate by [GocharTimeline] and
// interpolated once per second, so the UI thread never runs an ephemeris
// calculation. The ticker also stops when the tab is not visible.

import 'dart:async';

import 'package:flutter/material.dart';

import '../engine/chart_calculator.dart';
import '../engine/gochar_timeline.dart';
import '../engine/panchang.dart';
import '../widgets/live_planets_table.dart';
import '../widgets/north_indian_chart.dart';

class LiveGocharScreen extends StatefulWidget {
  const LiveGocharScreen({super.key, this.active = true});

  /// The shell tells the screen when its tab is visible so the timer stops.
  final bool active;

  @override
  State<LiveGocharScreen> createState() => _LiveGocharScreenState();
}

class _LiveGocharScreenState extends State<LiveGocharScreen> {
  static const double defaultLat = 23.1765;
  static const double defaultLon = 75.7885;

  final GocharTimeline _timeline = GocharTimeline(
    latitude: defaultLat,
    longitude: defaultLon,
  );

  DateTime _now = DateTime.now();
  ChartPayload? _chart;
  PanchangDetail? _panchang;
  DateTime? _panchangAt;
  bool _loading = true;
  bool _isLive = true;
  Timer? _ticker;

  @override
  void initState() {
    super.initState();
    _warmUp();
    if (widget.active && _isLive) _startTicker();
  }

  @override
  void didUpdateWidget(covariant LiveGocharScreen oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (widget.active == oldWidget.active) return;
    if (widget.active && _isLive) {
      _startTicker();
    } else {
      _stopTicker();
    }
  }

  @override
  void dispose() {
    _ticker?.cancel();
    super.dispose();
  }

  Future<void> _warmUp() async {
    await _timeline.warmUp();
    if (!mounted) return;
    _tick();
    setState(() => _loading = false);
  }

  void _startTicker() {
    _ticker?.cancel();
    _tick();
    _ticker = Timer.periodic(const Duration(seconds: 1), (_) {
      if (!mounted) return;
      unawaited(_timeline.ensureAhead(DateTime.now()));
      _tick();
    });
  }

  void _stopTicker() {
    _ticker?.cancel();
    _ticker = null;
  }

  void _toggleLive(bool value) {
    setState(() => _isLive = value);
    if (_isLive && widget.active) {
      _startTicker();
    } else {
      _stopTicker();
    }
    if (_isLive) _tick();
  }

  void _manualRefresh() {
    _panchangAt = null;
    _tick();
  }

  void _tick() {
    final DateTime now = DateTime.now();
    final ChartPayload? chart = _timeline.frameAt(now);
    if (chart == null) return;
    _refreshPanchang(now);
    if (!mounted) return;
    setState(() {
      _now = now;
      _chart = chart;
    });
  }

  void _refreshPanchang(DateTime now) {
    final DateTime? last = _panchangAt;
    if (last != null && now.difference(last).inSeconds < 30) return;
    _panchangAt = now;
    _panchang = PanchangEngine.calculatePanchang(
      utcTime: now.toUtc(),
      latitude: defaultLat,
      longitude: defaultLon,
    );
  }

  @override
  Widget build(BuildContext context) {
    final ChartPayload? chart = _chart;
    final PanchangDetail? panchang = _panchang;
    if (_loading || chart == null || panchang == null) {
      return const Scaffold(body: Center(child: CircularProgressIndicator()));
    }

    final String timeStr = '${_now.hour.toString().padLeft(2, '0')}:'
        '${_now.minute.toString().padLeft(2, '0')}:'
        '${_now.second.toString().padLeft(2, '0')}';
    final String dateStr = '${_now.year}-'
        '${_now.month.toString().padLeft(2, '0')}-'
        '${_now.day.toString().padLeft(2, '0')}';
    final ColorScheme colors = Theme.of(context).colorScheme;

    return Scaffold(
      appBar: AppBar(
        title: const Text('तात्कालिक गोचर'),
        actions: <Widget>[
          Row(
            mainAxisSize: MainAxisSize.min,
            children: <Widget>[
              Icon(Icons.circle,
                  size: 8, color: _isLive ? Colors.green : Colors.grey),
              const SizedBox(width: 4),
              Text(
                _isLive ? 'लाइव' : 'स्थिर',
                style: TextStyle(
                  fontSize: 11,
                  fontWeight: FontWeight.bold,
                  color: _isLive ? Colors.green : colors.onSurfaceVariant,
                ),
              ),
              Transform.scale(
                scale: 0.75,
                child: Switch(
                  value: _isLive,
                  activeThumbColor: Colors.green,
                  onChanged: _toggleLive,
                ),
              ),
              IconButton(
                icon: const Icon(Icons.refresh, size: 20),
                tooltip: 'ताजा करें',
                onPressed: _manualRefresh,
              ),
            ],
          ),
        ],
      ),
      body: ListView(
        padding: const EdgeInsets.fromLTRB(16, 16, 16, 100),
        children: <Widget>[
          _buildTimeBanner(dateStr, timeStr),
          const SizedBox(height: 16),
          Card(
            child: Padding(
              padding: const EdgeInsets.all(16),
              child: Column(
                children: <Widget>[
                  const Text(
                    'वर्तमान आकाशीय लग्न कुण्डली',
                    style: TextStyle(fontWeight: FontWeight.bold, fontSize: 16),
                  ),
                  const SizedBox(height: 4),
                  Text(
                    'उज्जैन वेधशाला मानक रेखांश (23.18° N, 75.79° E)',
                    style:
                        TextStyle(fontSize: 12, color: colors.onSurfaceVariant),
                  ),
                  const SizedBox(height: 12),
                  FittedBox(
                    fit: BoxFit.scaleDown,
                    child: NorthIndianChart(chart: chart, size: 280),
                  ),
                ],
              ),
            ),
          ),
          const SizedBox(height: 16),
          _buildPanchangCard(panchang),
          const SizedBox(height: 16),
          LivePlanetsTable(chart: chart, isLive: _isLive),
        ],
      ),
    );
  }

  Widget _buildTimeBanner(String dateStr, String timeStr) {
    final ColorScheme colors = Theme.of(context).colorScheme;
    final String sub = _isLive
        ? '🟢 जीवंत तात्कालिक गणना सक्रिय (1-सेकंड अद्यतन)'
        : '⏸ गणना स्थिर (Manual Refresh) · लाहिरी अयनांश';
    return Card(
      color: colors.primaryContainer.withAlpha(80),
      child: Padding(
        padding: const EdgeInsets.all(14),
        child: Row(
          children: <Widget>[
            Icon(Icons.access_time_filled, color: colors.primary, size: 28),
            const SizedBox(width: 12),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: <Widget>[
                  Text(
                    'तात्कालिक काल: $dateStr · $timeStr',
                    style: const TextStyle(
                        fontWeight: FontWeight.bold, fontSize: 14),
                  ),
                  const SizedBox(height: 2),
                  Text(sub,
                      style: TextStyle(
                          fontSize: 11, color: colors.onSurfaceVariant)),
                ],
              ),
            ),
          ],
        ),
      ),
    );
  }

  Widget _buildPanchangCard(PanchangDetail p) {
    return Card(
      child: Padding(
        padding: const EdgeInsets.all(16),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: <Widget>[
            const Text('आज का पंचांग',
                style: TextStyle(fontWeight: FontWeight.bold, fontSize: 15)),
            const Divider(height: 16),
            _infoRow('तिथि:',
                '${p.paksha} ${p.tithiName} (${p.tithiProgressPercent.toStringAsFixed(1)}%)'),
            _infoRow('वार:', p.vaarName),
            _infoRow('नक्षत्र:', '${p.nakshatraName} (चरण ${p.pada})'),
            _infoRow('योग:', p.yogaName),
            _infoRow('करण:', p.karanaName),
            _infoRow(
                'सूर्योदय / सूर्यास्त:', '${p.sunriseTime} / ${p.sunsetTime}'),
          ],
        ),
      ),
    );
  }

  Widget _infoRow(String label, String value) {
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: 4),
      child: Row(
        mainAxisAlignment: MainAxisAlignment.spaceBetween,
        children: <Widget>[
          Text(label,
              style: TextStyle(
                  color: Theme.of(context).colorScheme.onSurfaceVariant)),
          Text(value, style: const TextStyle(fontWeight: FontWeight.w600)),
        ],
      ),
    );
  }
}
