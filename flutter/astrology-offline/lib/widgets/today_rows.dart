// "आज" डैशबोर्ड की पंक्तियाँ — बैठक, स्मरण, जन्मदिन। साझा कार्ड: today_tiles.dart।

import 'package:flutter/material.dart';

import '../data/consultation.dart';
import '../data/reminder.dart';
import '../data/today_summary.dart';
import '../theme/design_tokens.dart';
import 'today_tiles.dart';

class TodayConsultationTile extends StatelessWidget {
  const TodayConsultationTile({
    super.key,
    required this.summary,
    required this.consultation,
    required this.onTap,
  });

  final TodaySummary summary;
  final Consultation consultation;
  final VoidCallback? onTap;

  @override
  Widget build(BuildContext context) {
    final Consultation c = consultation;
    final ColorScheme colors = Theme.of(context).colorScheme;
    final String subject =
        (c.subject != null && c.subject!.isNotEmpty) ? ' · ${c.subject}' : '';
    return TodayTileCard(
      onTap: onTap,
      child: Row(
        children: <Widget>[
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: <Widget>[
                Text(clientNameOf(summary, c.clientId),
                    style: AppType.text.titleSmall),
                const SizedBox(height: 2),
                Text('${c.modeHindi}$subject',
                    style: AppType.text.bodySmall
                        ?.copyWith(color: colors.onSurfaceVariant)),
              ],
            ),
          ),
          if (c.feePaise > 0)
            Text(formatRupees(c.feePaise),
                style: AppType.text.labelLarge?.copyWith(color: colors.primary)),
          const SizedBox(width: AppSpace.xs),
          TodayStatusChip(
            label: c.statusHindi,
            color: c.status == 'planned' ? colors.primary : colors.onSurfaceVariant,
          ),
        ],
      ),
    );
  }
}

class TodayReminderTile extends StatelessWidget {
  const TodayReminderTile({
    super.key,
    required this.summary,
    required this.reminder,
    required this.isDue,
    required this.onTap,
    required this.onToggleDone,
  });

  final TodaySummary summary;
  final Reminder reminder;

  /// बकाया स्मरण पर चेकबॉक्स दिखता है (यहीं से पूर्ण किया जा सके)।
  final bool isDue;
  final VoidCallback? onTap;
  final VoidCallback? onToggleDone;

  @override
  Widget build(BuildContext context) {
    final Reminder r = reminder;
    final ColorScheme colors = Theme.of(context).colorScheme;
    final String name = clientNameOf(summary, r.clientId);
    final String title = (r.note != null && r.note!.isNotEmpty)
        ? r.note!
        : '$name — ${r.kindHindi}';
    return TodayTileCard(
      onTap: onTap,
      child: Row(
        children: <Widget>[
          if (isDue)
            Checkbox(value: false, onChanged: (_) => onToggleDone?.call())
          else
            const SizedBox(width: 48),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: <Widget>[
                Text(title, style: AppType.text.titleSmall),
                const SizedBox(height: 2),
                Text('$name · ${r.kindHindi} · ${whenLabelOf(summary, r.dueOn)}',
                    style: AppType.text.bodySmall
                        ?.copyWith(color: colors.onSurfaceVariant)),
              ],
            ),
          ),
          const Icon(Icons.chevron_right),
        ],
      ),
    );
  }
}

class TodayBirthdayTile extends StatelessWidget {
  const TodayBirthdayTile({
    super.key,
    required this.birthday,
    required this.onTap,
  });

  final UpcomingBirthday birthday;
  final VoidCallback? onTap;

  @override
  Widget build(BuildContext context) {
    final UpcomingBirthday b = birthday;
    final ColorScheme colors = Theme.of(context).colorScheme;
    final String when = b.daysFromNow == 0
        ? 'आज जन्मदिन है · ${b.turningAge} वर्ष के हुए'
        : b.daysFromNow == 1
            ? 'कल · ${b.turningAge} वर्ष के होंगे'
            : '${b.daysFromNow} दिन बाद · ${b.turningAge} वर्ष के होंगे';
    return TodayTileCard(
      onTap: onTap,
      child: Row(
        children: <Widget>[
          Container(
            width: AppSize.avatar,
            height: AppSize.avatar,
            alignment: Alignment.center,
            decoration: BoxDecoration(
              color: colors.primary.withValues(alpha: 0.10),
              shape: BoxShape.circle,
            ),
            child: Text(b.clientName.characters.first,
                style: AppType.text.titleMedium?.copyWith(color: colors.primary)),
          ),
          const SizedBox(width: AppSpace.sm),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: <Widget>[
                Text(b.clientName, style: AppType.text.titleSmall),
                const SizedBox(height: 2),
                Text(when,
                    style: AppType.text.bodySmall
                        ?.copyWith(color: colors.onSurfaceVariant)),
              ],
            ),
          ),
          const Icon(Icons.cake_outlined),
        ],
      ),
    );
  }
}

