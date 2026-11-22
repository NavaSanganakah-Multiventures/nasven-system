// Live Sky Gochar (Transit) and Real-time Panchang Screen.
// NASVEN Jyotish Offline. Pure Dart. Rule 12 compliant (< 250 lines).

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
  // Default coordinates: Ujjain, India (Standard Vedic Meridian)
  static const double defaultLat = 23.1765;
  static const double defaultLon = 75.7885;

  late DateTime _now;
  late ChartPayload _chart;
  late PanchangDetail _panchang;
  bool _loading = false;

  @override
  void initState() {
    super.initState();
    _compute();
  }

  void _compute() {
    setState(() => _loading = true);
    final now = DateTime.now();
    final utc = now.toUtc();
    final chart = ChartCalculator.computeChart(
      type: ChartType.d1,
      utcTime: utc,
      latitude: defaultLat,
      longitude: defaultLon,
    );
    final panchang = PanchangEngine.calculatePanchang(
      utcTime: utc,
      latitude: defaultLat,
      longitude: defaultLon,
    );

    setState(() {
      _now = now;
      _chart = chart;
      _panchang = panchang;
      _loading = false;
    });
  }

  @override
  Widget build(BuildContext context) {
    if (_loading) {
      return const Scaffold(body: Center(child: CircularProgressIndicator()));
    }

    final timeStr = '${_now.hour.toString().padLeft(2, '0')}:${_now.minute.toString().padLeft(2, '0')}:${_now.second.toString().padLeft(2, '0')}';
    final dateStr = '${_now.year}-${_now.month.toString().padLeft(2, '0')}-${_now.day.toString().padLeft(2, '0')}';

    return Scaffold(
      appBar: AppBar(
        title: const Text('तात्कालिक गोचर (Live Sky)'),
        actions: [
          IconButton(
            icon: const Icon(Icons.refresh),
            tooltip: 'ताजा करें (Refresh)',
            onPressed: _compute,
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
                  Text('उज्जैन वेधशाला मानक रेखांश (23.18° N, 75.79° E)', style: TextStyle(fontSize: 12, color: Theme.of(context).colorScheme.onSurfaceVariant)),
                  const SizedBox(height: 16),
                  NorthIndianChart(chart: _chart, size: 300),
                ],
              ),
            ),
          ),
          const SizedBox(height: 16),
          _buildPanchangCard(),
          const SizedBox(height: 16),
          _buildPlanetsCard(),
        ],
      ),
    );
  }

  Widget _buildTimeBanner(String dateStr, String timeStr) {
    return Card(
      color: Theme.of(context).colorScheme.primaryContainer.withAlpha(80),
      child: Padding(
        padding: const EdgeInsets.all(14),
        child: Row(
          children: [
            Icon(Icons.access_time_filled, color: Theme.of(context).colorScheme.primary, size: 28),
            const SizedBox(width: 12),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text('तात्कालिक काल: $dateStr · $timeStr', style: const TextStyle(fontWeight: FontWeight.bold, fontSize: 14)),
                  const SizedBox(height: 2),
                  Text('लाहिरी चित्रापक्ष अयनांश · 100% शुद्ध खगोलीय स्थिति', style: TextStyle(fontSize: 11, color: Theme.of(context).colorScheme.onSurfaceVariant)),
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

  Widget _buildPlanetsCard() {
    final theme = Theme.of(context);
    return Card(
      child: Padding(
        padding: const EdgeInsets.all(16),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            const Text('ग्रह स्थिति (Sky Transit)', style: TextStyle(fontWeight: FontWeight.bold, fontSize: 15)),
            const Divider(height: 16),
            ..._chart.planets.values.map((p) {
              final deg = p.degreeInRashi.floor();
              final min = ((p.degreeInRashi - deg) * 60).floor();
              return Padding(
                padding: const EdgeInsets.symmetric(vertical: 4),
                child: Row(
                  children: [
                    SizedBox(width: 60, child: Text(p.nameHindi, style: const TextStyle(fontWeight: FontWeight.bold))),
                    SizedBox(width: 70, child: Text(p.rashiName, style: TextStyle(color: theme.colorScheme.onSurface))),
                    Expanded(child: Text('$deg° ${min.toString().padLeft(2, '0')}\'', style: const TextStyle(fontWeight: FontWeight.w600))),
                    Text('${p.nakshatraName} (${p.pada})', style: TextStyle(fontSize: 12, color: theme.colorScheme.onSurfaceVariant)),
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
