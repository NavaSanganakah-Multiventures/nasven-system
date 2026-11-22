// Vimshottari Dasha display tab.
// NASVEN Jyotish Offline.

import 'package:flutter/material.dart';
import '../../engine/dasha.dart';

class DashaTab extends StatelessWidget {
  const DashaTab({super.key, required this.dashaResult});

  final DashaTreeResult dashaResult;

  @override
  Widget build(BuildContext context) {
    final currentMd = dashaResult.currentMahadasha;
    final currentAd = dashaResult.currentAntardasha;

    return ListView(
      padding: const EdgeInsets.all(12),
      children: [
        if (currentMd != null && currentAd != null)
          _buildActiveCard(currentMd, currentAd),
        const SizedBox(height: 12),
        Padding(
          padding: const EdgeInsets.symmetric(horizontal: 4, vertical: 4),
          child: Text(
            'विंशोत्तरी महादशा चक्र (120 वर्ष) · जन्म शेष: ${dashaResult.balanceYearsAtBirth.toStringAsFixed(2)} वर्ष (${dashaResult.startingLord})',
            style: const TextStyle(fontSize: 14, fontWeight: FontWeight.bold),
          ),
        ),
        ...dashaResult.mahadashas.map((md) => _buildMahadashaTile(md, currentMd)),
      ],
    );
  }

  Widget _buildActiveCard(MahadashaPeriod md, AntardashaPeriod ad) {
    return Card(
      elevation: 0,
      color: const Color(0xFF8A6D3B).withAlpha(25),
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.circular(12),
        side: const BorderSide(color: Color(0xFF8A6D3B), width: 1.2),
      ),
      child: Padding(
        padding: const EdgeInsets.all(16),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            const Row(
              children: [
                Icon(Icons.access_time_filled, size: 18, color: Color(0xFF8A6D3B)),
                SizedBox(width: 8),
                Text('वर्तमान सक्रिय दशा (Current Dasha)', style: TextStyle(fontWeight: FontWeight.bold)),
              ],
            ),
            const Divider(height: 16),
            Text(
              '${md.lordHindi} महादशा · ${ad.lordHindi} अंतर्दशा',
              style: const TextStyle(fontSize: 18, fontWeight: FontWeight.bold, color: Color(0xFF4A3614)),
            ),
            const SizedBox(height: 6),
            Text(
              'अवधि: ${_formatDate(ad.startDate)} से ${_formatDate(ad.endDate)} तक',
              style: const TextStyle(fontSize: 13, color: Colors.black87),
            ),
          ],
        ),
      ),
    );
  }

  Widget _buildMahadashaTile(MahadashaPeriod md, MahadashaPeriod? currentMd) {
    final isCurrentMd = currentMd?.lord == md.lord;

    return Card(
      elevation: 0,
      margin: const EdgeInsets.symmetric(vertical: 4),
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.circular(10),
        side: BorderSide(
          color: isCurrentMd ? const Color(0xFF8A6D3B) : Colors.grey.shade300,
          width: isCurrentMd ? 1.5 : 1,
        ),
      ),
      child: ExpansionTile(
        initiallyExpanded: isCurrentMd,
        leading: CircleAvatar(
          radius: 16,
          backgroundColor: isCurrentMd ? const Color(0xFF8A6D3B) : Colors.grey.shade200,
          foregroundColor: isCurrentMd ? Colors.white : Colors.black87,
          child: Text(
            md.lordHindi.isNotEmpty ? md.lordHindi[0] : 'द',
            style: const TextStyle(fontSize: 12, fontWeight: FontWeight.bold),
          ),
        ),
        title: Text(
          '${md.lordHindi} महादशा (${md.durationYears.toStringAsFixed(1)} वर्ष)',
          style: TextStyle(fontWeight: isCurrentMd ? FontWeight.bold : FontWeight.w600),
        ),
        subtitle: Text(
          '${_formatDate(md.startDate)} से ${_formatDate(md.endDate)}',
          style: const TextStyle(fontSize: 12, color: Colors.black54),
        ),
        children: md.antardashas.map((ad) {
          final now = DateTime.now();
          final isCurrentAd = now.isAfter(ad.startDate) && now.isBefore(ad.endDate);
          return Container(
            color: isCurrentAd ? const Color(0xFF8A6D3B).withAlpha(15) : null,
            child: ListTile(
              dense: true,
              contentPadding: const EdgeInsets.symmetric(horizontal: 24),
              title: Text(
                '${md.lordHindi} - ${ad.lordHindi}',
                style: TextStyle(fontWeight: isCurrentAd ? FontWeight.bold : FontWeight.normal),
              ),
              trailing: Text(
                '${_formatDate(ad.startDate)} → ${_formatDate(ad.endDate)}',
                style: TextStyle(
                  fontSize: 11,
                  color: isCurrentAd ? const Color(0xFF8A6D3B) : Colors.black54,
                  fontWeight: isCurrentAd ? FontWeight.bold : FontWeight.normal,
                ),
              ),
            ),
          );
        }).toList(),
      ),
    );
  }

  static String _formatDate(DateTime dt) =>
      '${dt.day.toString().padLeft(2, '0')}/${dt.month.toString().padLeft(2, '0')}/${dt.year}';
}
