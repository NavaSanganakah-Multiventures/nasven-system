// Live Sky Gochar (Transit) & Real-time Panchang. Rule 12 compliant (< 250 lines).

import 'dart:async';
import 'package:flutter/material.dart';
import '../engine/chart_calculator.dart';
import '../engine/panchang.dart';
import '../widgets/north_indian_chart.dart';
import '../widgets/live_planets_table.dart';

class LiveGocharScreen extends StatefulWidget {
  const LiveGocharScreen({super.key, this.active = true});

  /// The shell tells the screen when its tab is visible so the timers stop.
  final bool active;

  @override
  State<LiveGocharScreen> createState() => _LiveGocharScreenState();
}

class _LiveGocharScreenState extends State<LiveGocharScreen> {
  static const double defaultLat = 23.1765;
  static const double defaultLon = 75.7885;

  late DateTime _now;
  late ChartPayload _chart;
  PanchangDetail? _panchang;
  bool _loading = false, _isLive = true;
  Timer? _ticker;

  @override
  void initState() {
    super.initState();
    _compute(silent: true, refreshPanchang: true);
    if (_isLive) _startTicker();
  }

  @override
  void dispose() {
    _ticker?.cancel();
    super.dispose();
  }

  void _startTicker() {
    _ticker?.cancel();
    _ticker = Timer.periodic(const Duration(seconds: 1), (_) {
      if (mounted) _compute(silent: true);
    });
  }

  void _stopTicker() {
    _ticker?.cancel();
    _ticker = null;
  }

  void _toggleLive(bool val) {
    setState(() => _isLive = val);
    if (_isLive) {
      _compute(silent: true);
      _startTicker();
    } else {
      _stopTicker();
    }
  }

  void _compute({bool silent = false, bool refreshPanchang = false}) {
    if (!silent) setState(() => _loading = true);
    final now = DateTime.now();
    final utc = now.toUtc();
    final chart = ChartCalculator.computeChart(type: ChartType.d1, utcTime: utc, latitude: defaultLat, longitude: defaultLon);
    if (refreshPanchang || _panchang == null || now.second == 0 || !silent) {
      _panchang = PanchangEngine.calculatePanchang(utcTime: utc, latitude: defaultLat, longitude: defaultLon);
    }
    if (mounted) setState(() { _now = now; _chart = chart; _loading = false; });
  }

  @override
  Widget build(BuildContext context) {
    if (_loading || _panchang == null) return const Scaffold(body: Center(child: CircularProgressIndicator()));

    final timeStr = '${_now.hour.toString().padLeft(2, '0')}:${_now.minute.toString().padLeft(2, '0')}:${_now.second.toString().padLeft(2, '0')}';
    final dateStr = '${_now.year}-${_now.month.toString().padLeft(2, '0')}-${_now.day.toString().padLeft(2, '0')}';
    final colors = Theme.of(context).colorScheme;

    return Scaffold(
      appBar: AppBar(
        title: const Text('तात्कालिक गोचर'),
        actions: [
          Row(
            mainAxisSize: MainAxisSize.min,
            children: [
              Icon(Icons.circle, size: 8, color: _isLive ? Colors.green : Colors.grey),
              const SizedBox(width: 4),
              Text(_isLive ? 'लाइव' : 'स्थिर', style: TextStyle(fontSize: 11, fontWeight: FontWeight.bold, color: _isLive ? Colors.green : colors.onSurfaceVariant)),
              Transform.scale(scale: 0.75, child: Switch(value: _isLive, activeThumbColor: Colors.green, onChanged: _toggleLive)),
              IconButton(icon: const Icon(Icons.refresh, size: 20), tooltip: 'ताजा करें', onPressed: () => _compute(silent: false, refreshPanchang: true)),
            ],
          ),
        ],
      ),
      body: ListView(
        padding: const EdgeInsets.fromLTRB(16, 16, 16, 100),
        children: [
          _buildTimeBanner(dateStr, timeStr),
          const SizedBox(height: 16),
          Card(
            child: Padding(
              padding: const EdgeInsets.all(16),
              child: Column(
                children: [
                  const Text('वर्तमान आकाशीय लग्न कुण्डली', style: TextStyle(fontWeight: FontWeight.bold, fontSize: 16)),
                  const SizedBox(height: 4),
                  Text('उज्जैन वेधशाला मानक रेखांश (23.18° N, 75.79° E)', style: TextStyle(fontSize: 12, color: colors.onSurfaceVariant)),
                  const SizedBox(height: 12),
                  FittedBox(fit: BoxFit.scaleDown, child: NorthIndianChart(chart: _chart, size: 280)),
                ],
              ),
            ),
          ),
          const SizedBox(height: 16),
          _buildPanchangCard(),
          const SizedBox(height: 16),
          LivePlanetsTable(chart: _chart, isLive: _isLive),
        ],
      ),
    );
  }

  Widget _buildTimeBanner(String dateStr, String timeStr) {
    final colors = Theme.of(context).colorScheme;
    final sub = _isLive ? '🟢 जीवंत तात्कालिक गणना सक्रिय (1-सेकंड अद्यतन)' : '⏸ गणना स्थिर (Manual Refresh) · लाहिरी अयनांश';
    return Card(
      color: colors.primaryContainer.withAlpha(80),
      child: Padding(
        padding: const EdgeInsets.all(14),
        child: Row(
          children: [
            Icon(Icons.access_time_filled, color: colors.primary, size: 28),
            const SizedBox(width: 12),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text('तात्कालिक काल: $dateStr · $timeStr', style: const TextStyle(fontWeight: FontWeight.bold, fontSize: 14)),
                  const SizedBox(height: 2),
                  Text(sub, style: TextStyle(fontSize: 11, color: colors.onSurfaceVariant)),
                ],
              ),
            ),
          ],
        ),
      ),
    );
  }

  Widget _buildPanchangCard() {
    final p = _panchang!;
    return Card(
      child: Padding(
        padding: const EdgeInsets.all(16),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            const Text('आज का पंचांग', style: TextStyle(fontWeight: FontWeight.bold, fontSize: 15)),
            const Divider(height: 16),
            _infoRow('तिथि:', '${p.paksha} ${p.tithiName} (${p.tithiProgressPercent.toStringAsFixed(1)}%)'),
            _infoRow('वार:', p.vaarName),
            _infoRow('नक्षत्र:', '${p.nakshatraName} (चरण ${p.pada})'),
            _infoRow('योग:', p.yogaName),
            _infoRow('करण:', p.karanaName),
            _infoRow('सूर्योदय / सूर्यास्त:', '${p.sunriseTime} / ${p.sunsetTime}'),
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
        children: [
          Text(label, style: TextStyle(color: Theme.of(context).colorScheme.onSurfaceVariant)),
          Text(value, style: const TextStyle(fontWeight: FontWeight.w600)),
        ],
      ),
    );
  }
}
