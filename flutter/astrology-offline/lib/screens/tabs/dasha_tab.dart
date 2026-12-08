// Vimshottari Dasha display tab.
// NASVEN Jyotish Offline.

import 'package:flutter/material.dart';
import '../../engine/dasha.dart';
import '../../engine/dasha_levels.dart';

class DashaTab extends StatelessWidget {
  const DashaTab({super.key, required this.dashaResult});

  final DashaTreeResult dashaResult;

  @override
  Widget build(BuildContext context) {
    final currentMd = dashaResult.currentMahadasha;
    final currentAd = dashaResult.currentAntardasha;
    final currentPd = dashaResult.currentPratyantar;
    final currentSd = dashaResult.currentSukshma;
    final currentPran = dashaResult.currentPran;

    return ListView(
      padding: const EdgeInsets.all(12),
      children: [
        if (currentMd != null && currentAd != null)
          _buildActiveCard(
            context,
            currentMd,
            currentAd,
            pd: currentPd,
            sd: currentSd,
            pran: currentPran,
          ),
        const SizedBox(height: 12),
        Padding(
          padding: const EdgeInsets.symmetric(horizontal: 4, vertical: 4),
          child: Text(
            'विंशोत्तरी महादशा चक्र (120 वर्ष) · जन्म शेष: ${dashaResult.balanceYearsAtBirth.toStringAsFixed(2)} वर्ष (${dashaResult.startingLord})',
            style: const TextStyle(fontSize: 14, fontWeight: FontWeight.bold),
          ),
        ),
        ...dashaResult.mahadashas.map((md) => _buildMahadashaTile(context, md, currentMd)),
      ],
    );
  }

  Widget _buildActiveCard(
    BuildContext context,
    MahadashaPeriod md,
    AntardashaPeriod ad, {
    PratyantardashaPeriod? pd,
    SukshmaPeriod? sd,
    PranPeriod? pran,
  }) {
    final colors = Theme.of(context).colorScheme;
    return Card(
      elevation: 0,
      color: colors.primaryContainer.withAlpha(80),
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.circular(12),
        side: BorderSide(color: colors.primary, width: 1.2),
      ),
      child: Padding(
        padding: const EdgeInsets.all(16),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Row(
              children: [
                Icon(Icons.access_time_filled, size: 18, color: colors.primary),
                const SizedBox(width: 8),
                const Text('वर्तमान सक्रिय दशा (Current Dasha)', style: TextStyle(fontWeight: FontWeight.bold)),
              ],
            ),
            const Divider(height: 16),
            Text(
              '${md.lordHindi} महादशा · ${ad.lordHindi} अंतर्दशा',
              style: TextStyle(fontSize: 18, fontWeight: FontWeight.bold, color: Theme.of(context).colorScheme.primary),
            ),
            const SizedBox(height: 6),
            Text(
              'अवधि: ${_formatDate(ad.startDate)} से ${_formatDate(ad.endDate)} तक',
              style: TextStyle(fontSize: 13, color: Theme.of(context).colorScheme.onSurfaceVariant),
            ),
            if (pd != null) ...[
              const SizedBox(height: 4),
              Text(
                'प्रत्यंतर: ${pd.lordHindi}'
                '${sd == null ? '' : ' · सूक्ष्म: ${sd.lordHindi}'}'
                '${pran == null ? '' : ' · प्राण: ${pran.lordHindi}'}',
                style: TextStyle(
                  fontSize: 13,
                  fontWeight: FontWeight.w600,
                  color: Theme.of(context).colorScheme.primary,
                ),
              ),
            ],
          ],
        ),
      ),
    );
  }

  Widget _buildMahadashaTile(BuildContext context, MahadashaPeriod md, MahadashaPeriod? currentMd) {
    final colors = Theme.of(context).colorScheme;
    final isCurrentMd = currentMd?.lord == md.lord;

    return Card(
      elevation: 0,
      margin: const EdgeInsets.symmetric(vertical: 4),
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.circular(10),
        side: BorderSide(
          color: isCurrentMd ? colors.primary : colors.outline,
          width: isCurrentMd ? 1.5 : 1,
        ),
      ),
      child: ExpansionTile(
        initiallyExpanded: isCurrentMd,
        leading: CircleAvatar(
          radius: 16,
          backgroundColor: isCurrentMd ? colors.primary : colors.surfaceContainerHighest,
          foregroundColor: isCurrentMd ? colors.onPrimary : colors.onSurface,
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
          style: TextStyle(fontSize: 12, color: colors.onSurfaceVariant),
        ),
        children: md.antardashas.map((ad) {
          final now = DateTime.now();
          final isCurrentAd = now.isAfter(ad.startDate) && now.isBefore(ad.endDate);
          return Container(
            color: isCurrentAd ? colors.primary.withAlpha(25) : null,
            // Expanding an antardasha reveals its nine pratyantardashas, so the
            // tab answers "what runs this month", not only "this year".
            child: ExpansionTile(
              dense: true,
              tilePadding: const EdgeInsets.symmetric(horizontal: 24),
              childrenPadding: const EdgeInsets.only(left: 44, right: 16, bottom: 8),
              title: Text(
                '${md.lordHindi} - ${ad.lordHindi}',
                style: TextStyle(fontWeight: isCurrentAd ? FontWeight.bold : FontWeight.normal),
              ),
              subtitle: Text(
                '${_formatDate(ad.startDate)} → ${_formatDate(ad.endDate)}',
                style: TextStyle(
                  fontSize: 11,
                  color: isCurrentAd ? colors.primary : colors.onSurfaceVariant,
                  fontWeight: isCurrentAd ? FontWeight.bold : FontWeight.normal,
                ),
              ),
              children: DashaEngine.pratyantardashas(ad).map((pd) {
                final bool isCurrentPd = pd.contains(DateTime.now());
                return ExpansionTile(
                  dense: true,
                  tilePadding: const EdgeInsets.only(left: 12, right: 8),
                  childrenPadding: const EdgeInsets.only(left: 28, right: 8, bottom: 6),
                  title: Text(
                    pd.lordHindi,
                    style: TextStyle(
                      fontSize: 12,
                      fontWeight: isCurrentPd ? FontWeight.bold : FontWeight.normal,
                      color: isCurrentPd ? colors.primary : colors.onSurface,
                    ),
                  ),
                  subtitle: Text(
                    '${_formatDate(pd.startDate)} → ${_formatDate(pd.endDate)}',
                    style: TextStyle(
                      fontSize: 11,
                      color: isCurrentPd ? colors.primary : colors.onSurfaceVariant,
                    ),
                  ),
                  children: sukshmadashas(pd).map((sd) {
                    final bool isCurrentSd = sd.contains(DateTime.now());
                    return ExpansionTile(
                      dense: true,
                      tilePadding: const EdgeInsets.only(left: 4, right: 8),
                      childrenPadding: const EdgeInsets.only(left: 20, right: 8, bottom: 4),
                      title: Text(
                        sd.lordHindi,
                        style: TextStyle(
                          fontSize: 11.5,
                          fontWeight: isCurrentSd ? FontWeight.bold : FontWeight.normal,
                          color: isCurrentSd ? colors.primary : colors.onSurface,
                        ),
                      ),
                      subtitle: Text(
                        '${_formatDateTime(sd.startDate)} → ${_formatDateTime(sd.endDate)}',
                        style: TextStyle(
                          fontSize: 10.5,
                          color: isCurrentSd ? colors.primary : colors.onSurfaceVariant,
                        ),
                      ),
                      children: prandashas(sd).map((pr) {
                        final bool isCurrentPr = pr.contains(DateTime.now());
                        return Padding(
                          padding: const EdgeInsets.symmetric(vertical: 2, horizontal: 8),
                          child: Row(
                            children: <Widget>[
                              Expanded(
                                child: Text(
                                  pr.lordHindi,
                                  style: TextStyle(
                                    fontSize: 11.5,
                                    fontWeight: isCurrentPr ? FontWeight.bold : FontWeight.normal,
                                    color: isCurrentPr ? colors.primary : colors.onSurface,
                                  ),
                                ),
                              ),
                              Text(
                                '${_formatDateTime(pr.startDate)} → ${_formatDateTime(pr.endDate)}',
                                style: TextStyle(
                                  fontSize: 10.5,
                                  color: isCurrentPr ? colors.primary : colors.onSurfaceVariant,
                                ),
                              ),
                            ],
                          ),
                        );
                      }).toList(),
                    );
                  }).toList(),
                );
              }).toList(),
            ),
          );
        }).toList(),
      ),
    );
  }

  static String _formatDate(DateTime dt) =>
      '${dt.day.toString().padLeft(2, '0')}/${dt.month.toString().padLeft(2, '0')}/${dt.year}';

  static String _formatDateTime(DateTime dt) =>
      '${_formatDate(dt)} ${dt.hour.toString().padLeft(2, '0')}:${dt.minute.toString().padLeft(2, '0')}';
}
