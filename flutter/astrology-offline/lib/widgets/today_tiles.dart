// "आज" डैशबोर्ड की टाइलें — केवल दिखाना; गणना lib/data/today_summary.dart में है।

import 'package:flutter/material.dart';

import '../data/client.dart';
import '../data/today_summary.dart';
import '../theme/design_tokens.dart';

/// पैसा → ₹, भारतीय अंक-समूहन (12,34,567) के साथ।
String formatRupees(int paise) {
  final int rupees = (paise / 100).round();
  final String sign = rupees < 0 ? '-' : '';
  final String digits = rupees.abs().toString();
  if (digits.length <= 3) return '$sign₹$digits';
  final String tail = digits.substring(digits.length - 3);
  String head = digits.substring(0, digits.length - 3);
  final List<String> groups = <String>[tail];
  while (head.length > 2) {
    groups.insert(0, head.substring(head.length - 2));
    head = head.substring(0, head.length - 2);
  }
  groups.insert(0, head);
  return '$sign₹${groups.join(',')}';
}

String clientNameOf(TodaySummary summary, int? clientId) {
  final Client? c = clientId == null ? null : summary.clientsById[clientId];
  return c?.name ?? 'अज्ञात जातक';
}

String whenLabelOf(TodaySummary summary, String dateKeyValue) {
  final DateTime? date = TodaySummary.parseDateKey(dateKeyValue);
  if (date == null) return dateKeyValue;
  final int diff = date.difference(summary.date).inDays;
  if (diff < -1) return '${-diff} दिन बकाया';
  if (diff == -1) return 'कल बकाया था';
  if (diff == 0) return 'आज';
  if (diff == 1) return 'कल';
  return '$diff दिन बाद';
}

/// एक खंड: शीर्षक + टाइलें, या खाली होने पर शांत एक-पंक्ति संदेश।
class TodaySection extends StatelessWidget {
  const TodaySection({
    super.key,
    required this.title,
    required this.emptyText,
    required this.children,
  });

  final String title;

  /// खंड खाली हो तो यही दिखेगा; भरा हो तो null (children दिखेंगे)।
  final String? emptyText;
  final List<Widget> children;

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.only(top: AppSpace.xl),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: <Widget>[
          Text(title, style: AppType.text.titleMedium),
          const SizedBox(height: AppSpace.xs),
          if (emptyText != null)
            Card(
              margin: EdgeInsets.zero,
              child: Padding(
                padding: AppSpace.card,
                child: Text(emptyText!,
                    style: AppType.text.bodySmall?.copyWith(
                        color: Theme.of(context).colorScheme.onSurfaceVariant)),
              ),
            )
          else
            for (int i = 0; i < children.length; i++) ...<Widget>[
              if (i > 0) const SizedBox(height: AppSpace.xs),
              children[i],
            ],
        ],
      ),
    );
  }
}

class TodayTileCard extends StatelessWidget {
  const TodayTileCard({super.key, required this.onTap, required this.child});

  final VoidCallback? onTap;
  final Widget child;

  @override
  Widget build(BuildContext context) {
    return Card(
      margin: EdgeInsets.zero,
      child: InkWell(
        borderRadius: AppRadius.card,
        onTap: onTap,
        child: Padding(padding: const EdgeInsets.all(AppSpace.md), child: child),
      ),
    );
  }
}


/// चार मुख्य आँकड़े: आज की बैठक, बकाया, इस माह दक्षिणा, जातक-संख्या।
class TodayStatsRow extends StatelessWidget {
  const TodayStatsRow({super.key, required this.summary});

  final TodaySummary summary;

  @override
  Widget build(BuildContext context) {
    final ColorScheme colors = Theme.of(context).colorScheme;
    Widget stat(String value, String label) => Expanded(
          child: Card(
            margin: EdgeInsets.zero,
            child: Padding(
              padding: const EdgeInsets.symmetric(
                  vertical: AppSpace.sm, horizontal: AppSpace.xxs),
              child: Column(
                children: <Widget>[
                  Text(value,
                      style: AppType.text.titleMedium
                          ?.copyWith(color: colors.primary)),
                  const SizedBox(height: 2),
                  Text(label,
                      textAlign: TextAlign.center,
                      style: AppType.text.labelSmall
                          ?.copyWith(color: colors.onSurfaceVariant)),
                ],
              ),
            ),
          ),
        );
    final TodaySummary s = summary;
    return Row(
      children: <Widget>[
        stat('${s.todayConsultations.length}', 'आज की बैठक'),
        const SizedBox(width: AppSpace.xs),
        stat('${s.dueReminders.length}', 'बकाया स्मरण'),
        const SizedBox(width: AppSpace.xs),
        stat(formatRupees(s.monthFeesPaise), 'इस माह दक्षिणा'),
        const SizedBox(width: AppSpace.xs),
        stat('${s.activeClientCount}', 'जातक'),
      ],
    );
  }
}

class TodayStatusChip extends StatelessWidget {
  const TodayStatusChip({super.key, required this.label, required this.color});

  final String label;
  final Color color;

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.symmetric(
          horizontal: AppSpace.xs, vertical: AppSpace.xxs),
      decoration: BoxDecoration(
        color: color.withValues(alpha: 0.12),
        borderRadius: AppRadius.chip,
      ),
      child: Text(label, style: AppType.text.labelSmall?.copyWith(color: color)),
    );
  }
}
