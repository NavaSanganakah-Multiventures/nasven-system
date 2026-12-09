// Yogini Dasha display list and active-period card (Rule 12 < 250 lines).

import 'package:flutter/material.dart';

import '../engine/yogini_dasha.dart';

class YoginiDashaView extends StatelessWidget {
  const YoginiDashaView({super.key, required this.result});

  final YoginiDashaResult result;

  static String _fmtDate(DateTime dt) =>
      '${dt.day.toString().padLeft(2, '0')}/${dt.month.toString().padLeft(2, '0')}/${dt.year}';

  @override
  Widget build(BuildContext context) {
    final YoginiMahadashaPeriod? currentMd = result.currentMahadasha;
    final YoginiAntardashaPeriod? currentAd = result.currentAntardasha;
    final YoginiPratyantarPeriod? currentPd = result.currentPratyantar;

    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: <Widget>[
        if (currentMd != null && currentAd != null)
          _activeCard(context, currentMd, currentAd, currentPd),
        const SizedBox(height: 12),
        Padding(
          padding: const EdgeInsets.symmetric(horizontal: 4, vertical: 4),
          child: Text(
            'योगिनी दशा चक्र (36 वर्ष) · जन्म शेष: '
            '${result.balanceYearsAtBirth.toStringAsFixed(2)} वर्ष '
            '(${result.startingYogini} · ${result.startingLord})',
            style: const TextStyle(fontSize: 14, fontWeight: FontWeight.bold),
          ),
        ),
        for (final YoginiMahadashaPeriod md in result.mahadashas)
          _mahadashaTile(context, md, currentMd),
      ],
    );
  }

  Widget _activeCard(
    BuildContext context,
    YoginiMahadashaPeriod md,
    YoginiAntardashaPeriod ad,
    YoginiPratyantarPeriod? pd,
  ) {
    final ColorScheme colors = Theme.of(context).colorScheme;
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
          children: <Widget>[
            Row(
              children: <Widget>[
                Icon(Icons.access_time_filled, size: 18, color: colors.primary),
                const SizedBox(width: 8),
                const Text(
                  'वर्तमान सक्रिय योगिनी दशा',
                  style: TextStyle(fontWeight: FontWeight.bold),
                ),
              ],
            ),
            const Divider(height: 16),
            Text(
              '${md.yoginiName} (${md.lordHindi}) · ${ad.yoginiName} (${ad.lordHindi})',
              style: TextStyle(
                fontSize: 17,
                fontWeight: FontWeight.bold,
                color: colors.primary,
              ),
            ),
            const SizedBox(height: 6),
            Text(
              'अवधि: ${_fmtDate(ad.startDate)} से ${_fmtDate(ad.endDate)} तक',
              style: TextStyle(fontSize: 13, color: colors.onSurfaceVariant),
            ),
            if (pd != null) ...<Widget>[
              const SizedBox(height: 4),
              Text(
                'प्रत्यंतर: ${pd.yoginiName} (${pd.lordHindi}) · '
                '${_fmtDate(pd.startDate)} → ${_fmtDate(pd.endDate)}',
                style: TextStyle(
                  fontSize: 13,
                  fontWeight: FontWeight.w600,
                  color: colors.primary,
                ),
              ),
            ],
          ],
        ),
      ),
    );
  }

  Widget _mahadashaTile(
    BuildContext context,
    YoginiMahadashaPeriod md,
    YoginiMahadashaPeriod? currentMd,
  ) {
    final ColorScheme colors = Theme.of(context).colorScheme;
    final bool isCurrentMd =
        currentMd != null && currentMd.startDate == md.startDate;
    final DateTime now = DateTime.now();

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
          backgroundColor:
              isCurrentMd ? colors.primary : colors.surfaceContainerHighest,
          foregroundColor: isCurrentMd ? colors.onPrimary : colors.onSurface,
          child: Text(
            md.yoginiName.characters.first,
            style: const TextStyle(fontSize: 12, fontWeight: FontWeight.bold),
          ),
        ),
        title: Text(
          '${md.yoginiName} (${md.lordHindi}) — ${md.durationYears.toInt()} वर्ष',
          style: TextStyle(
            fontWeight: isCurrentMd ? FontWeight.bold : FontWeight.w600,
          ),
        ),
        subtitle: Text(
          '${_fmtDate(md.startDate)} से ${_fmtDate(md.endDate)}',
          style: TextStyle(fontSize: 12, color: colors.onSurfaceVariant),
        ),
        children: md.antardashas.map((YoginiAntardashaPeriod ad) {
          final bool isCurrentAd = ad.contains(now);
          return Material(
            color: isCurrentAd ? colors.primary.withAlpha(25) : Colors.transparent,
            child: ExpansionTile(
              dense: true,
              tilePadding: const EdgeInsets.symmetric(horizontal: 24),
              childrenPadding:
                  const EdgeInsets.only(left: 40, right: 16, bottom: 8),
              title: Text(
                '${md.yoginiName} - ${ad.yoginiName} (${ad.lordHindi})',
                style: TextStyle(
                  fontWeight: isCurrentAd ? FontWeight.bold : FontWeight.normal,
                ),
              ),
              subtitle: Text(
                '${_fmtDate(ad.startDate)} → ${_fmtDate(ad.endDate)}',
                style: TextStyle(
                  fontSize: 11,
                  color: isCurrentAd ? colors.primary : colors.onSurfaceVariant,
                  fontWeight: isCurrentAd ? FontWeight.bold : FontWeight.normal,
                ),
              ),
              children: YoginiDashaEngine.pratyantardashas(ad).map((pd) {
                final bool isCurrentPd = pd.contains(now);
                return Padding(
                  padding: const EdgeInsets.symmetric(vertical: 2, horizontal: 8),
                  child: Row(
                    children: <Widget>[
                      Expanded(
                        child: Text(
                          '${pd.yoginiName} (${pd.lordHindi})',
                          style: TextStyle(
                            fontSize: 12,
                            fontWeight:
                                isCurrentPd ? FontWeight.bold : FontWeight.normal,
                            color: isCurrentPd ? colors.primary : colors.onSurface,
                          ),
                        ),
                      ),
                      Text(
                        '${_fmtDate(pd.startDate)} → ${_fmtDate(pd.endDate)}',
                        style: TextStyle(
                          fontSize: 11,
                          color:
                              isCurrentPd ? colors.primary : colors.onSurfaceVariant,
                        ),
                      ),
                    ],
                  ),
                );
              }).toList(),
            ),
          );
        }).toList(),
      ),
    );
  }
}
