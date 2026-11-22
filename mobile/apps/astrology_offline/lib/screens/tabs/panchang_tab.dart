// Vedic Panchang display tab.
// NASVEN Jyotish Offline.

import 'package:flutter/material.dart';
import '../../engine/panchang.dart';

class PanchangTab extends StatelessWidget {
  const PanchangTab({super.key, required this.panchang});

  final PanchangDetail panchang;

  @override
  Widget build(BuildContext context) {
    return ListView(
      padding: const EdgeInsets.all(16),
      children: [
        _buildSunCard(),
        const SizedBox(height: 12),
        _buildPanchangaCard(),
      ],
    );
  }

  Widget _buildSunCard() {
    return Card(
      elevation: 0,
      color: const Color(0xFF8A6D3B).withAlpha(20),
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.circular(12),
        side: const BorderSide(color: Color(0xFF8A6D3B), width: 1),
      ),
      child: Padding(
        padding: const EdgeInsets.all(16),
        child: Row(
          mainAxisAlignment: MainAxisAlignment.spaceAround,
          children: [
            Column(
              children: [
                const Icon(Icons.wb_sunny_outlined, color: Colors.orange, size: 28),
                const SizedBox(height: 4),
                const Text('सूर्योदय (Sunrise)', style: TextStyle(fontSize: 12, color: Colors.black54)),
                const SizedBox(height: 2),
                Text(panchang.sunriseTime, style: const TextStyle(fontSize: 16, fontWeight: FontWeight.bold)),
              ],
            ),
            Container(height: 40, width: 1, color: const Color(0xFF8A6D3B).withAlpha(50)),
            Column(
              children: [
                const Icon(Icons.nightlight_round_outlined, color: Colors.indigo, size: 28),
                const SizedBox(height: 4),
                const Text('सूर्यास्त (Sunset)', style: TextStyle(fontSize: 12, color: Colors.black54)),
                const SizedBox(height: 2),
                Text(panchang.sunsetTime, style: const TextStyle(fontSize: 16, fontWeight: FontWeight.bold)),
              ],
            ),
          ],
        ),
      ),
    );
  }

  Widget _buildPanchangaCard() {
    return Card(
      elevation: 0,
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.circular(12),
        side: BorderSide(color: Colors.grey.shade300),
      ),
      child: Padding(
        padding: const EdgeInsets.all(16),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            const Text('वैदिक पंचांग के पाँच अंग', style: TextStyle(fontWeight: FontWeight.bold, fontSize: 16)),
            const Divider(height: 20),
            _buildItem(
              icon: Icons.brightness_6,
              title: 'वार (Day)',
              value: panchang.vaarName,
            ),
            const Divider(height: 16),
            _buildItem(
              icon: Icons.calendar_today,
              title: 'तिथि (Tithi)',
              value: '${panchang.tithiName} (${panchang.paksha} पक्ष)',
              subtitle: 'प्रगति: ${panchang.tithiProgressPercent.toStringAsFixed(1)}% व्यतीत',
            ),
            const Divider(height: 16),
            _buildItem(
              icon: Icons.stars,
              title: 'नक्षत्र (Nakshatra)',
              value: '${panchang.nakshatraName} (पद ${panchang.pada})',
              subtitle: 'नक्षत्र स्वामी: ${panchang.nakshatraLord}',
            ),
            const Divider(height: 16),
            _buildItem(
              icon: Icons.all_inclusive,
              title: 'योग (Nitya Yoga)',
              value: panchang.yogaName,
            ),
            const Divider(height: 16),
            _buildItem(
              icon: Icons.timelapse,
              title: 'करण (Karana)',
              value: panchang.karanaName,
            ),
          ],
        ),
      ),
    );
  }

  Widget _buildItem({
    required IconData icon,
    required String title,
    required String value,
    String? subtitle,
  }) {
    return Row(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Icon(icon, size: 20, color: const Color(0xFF8A6D3B)),
        const SizedBox(width: 12),
        Expanded(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(title, style: const TextStyle(fontSize: 12, color: Colors.black54)),
              const SizedBox(height: 2),
              Text(value, style: const TextStyle(fontSize: 15, fontWeight: FontWeight.bold)),
              if (subtitle != null) ...[
                const SizedBox(height: 2),
                Text(subtitle, style: const TextStyle(fontSize: 12, color: Colors.black87)),
              ],
            ],
          ),
        ),
      ],
    );
  }
}
