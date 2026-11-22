// Live Sky Gochar (Transit) and Real-time Panchang Screen.
// Instant real-time calculation ticker with toggle switch.
// NASVEN Jyotish Offline. Pure Dart. Rule 12 compliant (< 250 lines).

import 'dart:async';
import 'package:flutter/material.dart';
import '../engine/chart_calculator.dart';
import '../engine/panchang.dart';
import '../widgets/north_indian_chart.dart';

class LiveGocharScreen extends StatefulWidget {
  const LiveGocharScreen({super.key});

  @override
  State<LiveGocharScreen> createState() => _LiveGocharScreenState();
}

class _LiveGocharScreenState extends State<LiveGocharScreen> {
  static const double defaultLat = 23.1765;
  static const double defaultLon = 75.7885;

  late DateTime _now;
  late ChartPayload _chart;
  late PanchangDetail _panchang;
  bool _loading = false;
  bool _isLive = true;
  Timer? _ticker;

  @override
  void initState() {
    super.initState();
    _compute(silent: true);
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

  void _compute({bool silent = false}) {
    if (!silent) setState(() => _loading = true);
    final now = DateTime.now();
    final utc = now.toUtc();
    final chart = ChartCalculator.computeChart(type: ChartType.d1, utcTime: utc, latitude: defaultLat, longitude: defaultLon);
    final panchang = PanchangEngine.calculatePanchang(utcTime: utc, latitude: defaultLat, longitude: defaultLon);
    if (mounted) setState(() { _now = now; _chart = chart; _panchang = panchang; _loading = false; });
  }

  @override
  Widget build(BuildContext context) {
    if (_loading) return const Scaffold(body: Center(child: CircularProgressIndicator()));

    final timeStr = '${_now.hour.toString().padLeft(2, '0')}:${_now.minute.toString().padLeft(2, '0')}:${_now.second.toString().padLeft(2, '0')}';
    final dateStr = '${_now.year}-${_now.month.toString().padLeft(2, '0')}-${_now.day.toString().padLeft(2, '0')}';
    final colors = Theme.of(context).colorScheme;

    return Scaffold(
      appBar: AppBar(
        title: const Text('तात्कालिक गोचर (Live Sky)'),
        actions: [
          Row(
            mainAxisSize: MainAxisSize.min,
            children: [
              Icon(Icons.circle, size: 9, color: _isLive ? Colors.green : Colors.grey),
              const SizedBox(width: 4),
              Text(_isLive ? 'लाइव' : 'स्थिर', style: TextStyle(fontSize: 12, fontWeight: FontWeight.bold, color: _isLive ? Colors.green : colors.onSurfaceVariant)),
              Transform.scale(
                scale: 0.8,
                child: Switch(value: _isLive, activeThumbColor: Colors.green, onChanged: _toggleLive),
              ),
              IconButton(icon: const Icon(Icons.refresh), tooltip: 'ताजा करें', onPressed: () => _compute(silent: false)),
            ],
          ),
        ],
      ),
      body: ListView(
        padding: const EdgeInsets.all(16),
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
                  const SizedBox(height: 16),
                  NorthIndianChart(chart: _chart, size: 300),
                ],
              ),
            ),
          ),
          const SizedBox(height: 16),
          _buildPanchangCard(),
          const SizedBox(height: 16),
          _buildPlanetsCard(colors),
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
    return Card(
      child: Padding(
        padding: const EdgeInsets.all(16),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            const Text('आज का पंचांग', style: TextStyle(fontWeight: FontWeight.bold, fontSize: 15)),
            const Divider(height: 16),
            _infoRow('तिथि:', '${_panchang.paksha} ${_panchang.tithiName} (${_panchang.tithiProgressPercent.toStringAsFixed(1)}%)'),
            _infoRow('वार:', _panchang.vaarName),
            _infoRow('नक्षत्र:', '${_panchang.nakshatraName} (चरण ${_panchang.pada})'),
            _infoRow('योग:', _panchang.yogaName),
            _infoRow('करण:', _panchang.karanaName),
            _infoRow('सूर्योदय / सूर्यास्त:', '${_panchang.sunriseTime} / ${_panchang.sunsetTime}'),
          ],
        ),
      ),
    );
  }

  Widget _buildPlanetsCard(ColorScheme colors) {
    return Card(
      child: Padding(
        padding: const EdgeInsets.all(16),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Row(
              mainAxisAlignment: MainAxisAlignment.spaceBetween,
              children: [
                const Text('ग्रह स्थिति (Sky Transit)', style: TextStyle(fontWeight: FontWeight.bold, fontSize: 15)),
                if (_isLive)
                  Container(
                    padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 2),
                    decoration: BoxDecoration(color: Colors.green.withAlpha(25), borderRadius: BorderRadius.circular(12), border: Border.all(color: Colors.green.withAlpha(80))),
                    child: const Row(
                      mainAxisSize: MainAxisSize.min,
                      children: [
                        Icon(Icons.circle, size: 8, color: Colors.green),
                        SizedBox(width: 4),
                        Text('रियल-टाइम', style: TextStyle(fontSize: 11, color: Colors.green, fontWeight: FontWeight.bold)),
                      ],
                    ),
                  ),
              ],
            ),
            const Divider(height: 16),
            ..._chart.planets.values.map((p) {
              final deg = p.degreeInRashi.floor();
              final minFrac = (p.degreeInRashi - deg) * 60;
              final min = minFrac.floor();
              final sec = ((minFrac - min) * 60).floor();
              final degStr = "$deg° ${min.toString().padLeft(2, '0')}' ${sec.toString().padLeft(2, '0')}\"";
              return Padding(
                padding: const EdgeInsets.symmetric(vertical: 4),
                child: Row(
                  children: [
                    SizedBox(width: 55, child: Text(p.nameHindi, style: const TextStyle(fontWeight: FontWeight.bold))),
                    SizedBox(width: 65, child: Text(p.rashiName, style: TextStyle(color: colors.onSurface))),
                    Expanded(child: Text(degStr, style: const TextStyle(fontWeight: FontWeight.w600))),
                    Text('${p.nakshatraName} (${p.pada})', style: TextStyle(fontSize: 12, color: colors.onSurfaceVariant)),
                  ],
                ),
              );
            }),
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
