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
        _buildSunCard(context),
        const SizedBox(height: 12),
        _buildPanchangaCard(context),
      ],
    );
  }

  Widget _buildSunCard(BuildContext context) {
    final colors = Theme.of(context).colorScheme;
    return Card(
      elevation: 0,
      color: colors.primaryContainer.withAlpha(80),
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.circular(12),
        side: BorderSide(color: colors.primary, width: 1),
      ),
      child: Padding(
        padding: const EdgeInsets.all(16),
        child: Row(
          mainAxisAlignment: MainAxisAlignment.spaceAround,
          children: [
            Column(
              children: [
                Icon(Icons.wb_sunny_outlined, color: colors.secondary, size: 28),
                const SizedBox(height: 4),
                Text('सूर्योदय (Sunrise)', style: TextStyle(fontSize: 12, color: colors.onSurfaceVariant)),
                const SizedBox(height: 2),
                Text(panchang.sunriseTime, style: const TextStyle(fontSize: 16, fontWeight: FontWeight.bold)),
              ],
            ),
            Container(height: 40, width: 1, color: colors.primary.withAlpha(60)),
            Column(
              children: [
                const Icon(Icons.nightlight_round_outlined, color: Colors.indigo, size: 28),
                const SizedBox(height: 4),
                Text('सूर्यास्त (Sunset)', style: TextStyle(fontSize: 12, color: colors.onSurfaceVariant)),
                const SizedBox(height: 2),
                Text(panchang.sunsetTime, style: const TextStyle(fontSize: 16, fontWeight: FontWeight.bold)),
              ],
            ),
          ],
        ),
      ),
    );
  }

  Widget _buildPanchangaCard(BuildContext context) {
    return Card(
      elevation: 0,
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.circular(12),
        side: BorderSide(color: Theme.of(context).colorScheme.outline),
      ),
      child: Padding(
        padding: const EdgeInsets.all(16),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            const Text('वैदिक पंचांग के पाँच अंग', style: TextStyle(fontWeight: FontWeight.bold, fontSize: 16)),
            const Divider(height: 20),
            _buildItem(
              context: context,
              icon: Icons.brightness_6,
              title: 'वार (Day)',
              value: panchang.vaarName,
            ),
            const Divider(height: 16),
            _buildItem(
              context: context,
              icon: Icons.calendar_today,
              title: 'तिथि (Tithi)',
              value: '${panchang.tithiName} (${panchang.paksha} पक्ष)',
              subtitle: 'प्रगति: ${panchang.tithiProgressPercent.toStringAsFixed(1)}% व्यतीत'
                  '${panchang.tithiEndLabel.isEmpty ? '' : ' · समाप्ति ${panchang.tithiEndLabel}'}',
            ),
            const Divider(height: 16),
            _buildItem(
              context: context,
              icon: Icons.stars,
              title: 'नक्षत्र (Nakshatra)',
              value: '${panchang.nakshatraName} (पद ${panchang.pada})',
              subtitle: 'नक्षत्र स्वामी: ${panchang.nakshatraLord}'
                  '${panchang.nakshatraEndLabel.isEmpty ? '' : ' · समाप्ति ${panchang.nakshatraEndLabel}'}',
            ),
            const Divider(height: 16),
            _buildItem(
              context: context,
              icon: Icons.all_inclusive,
              title: 'योग (Nitya Yoga)',
              value: panchang.yogaName,
            ),
            const Divider(height: 16),
            _buildItem(
              context: context,
              icon: Icons.timelapse,
              title: 'करण (Karana)',
              value: panchang.karanaName,
            ),
            const Divider(height: 16),
            _buildItem(
              context: context,
              icon: Icons.nightlight_round_outlined,
              title: 'चन्द्रोदय (Moonrise)',
              value: panchang.moonriseTime.isEmpty ? '—' : panchang.moonriseTime,
            ),
            const Divider(height: 16),
            _buildItem(
              context: context,
              icon: Icons.mode_night_outlined,
              title: 'चन्द्रास्त (Moonset)',
              value: panchang.moonsetTime.isEmpty ? '—' : panchang.moonsetTime,
            ),
          ],
        ),
      ),
    );
  }

  Widget _buildItem({
    required BuildContext context,
    required IconData icon,
    required String title,
    required String value,
    String? subtitle,
  }) {
    final colors = Theme.of(context).colorScheme;
    return Row(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Icon(icon, size: 20, color: colors.primary),
        const SizedBox(width: 12),
        Expanded(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(title, style: TextStyle(fontSize: 12, color: colors.onSurfaceVariant)),
              const SizedBox(height: 2),
              Text(value, style: const TextStyle(fontSize: 15, fontWeight: FontWeight.bold)),
              if (subtitle != null) ...[
                const SizedBox(height: 2),
                Text(subtitle, style: TextStyle(fontSize: 12, color: colors.onSurface)),
              ],
            ],
          ),
        ),
      ],
    );
  }
}
