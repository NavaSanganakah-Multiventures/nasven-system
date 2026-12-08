// "आज" टैब की टाइलें — केवल दिखाना; गणना lib/data/today_summary.dart में है।

import 'package:flutter/material.dart';

import '../data/today_summary.dart';
import '../theme/design_tokens.dart';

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

class TodayBirthdayTile extends StatelessWidget {
  const TodayBirthdayTile({
    super.key,
    required this.birthday,
    required this.onTap,
    this.heroTag,
  });

  final UpcomingBirthday birthday;
  final VoidCallback? onTap;

  /// When set, the avatar flies into the kundli screen (shared element).
  final String? heroTag;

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
          _avatarTile(b, colors, heroTag),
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

Widget _avatarTile(UpcomingBirthday b, ColorScheme colors, String? heroTag) {
  final Widget box = Container(
    width: AppSize.avatar,
    height: AppSize.avatar,
    alignment: Alignment.center,
    decoration: BoxDecoration(
      color: colors.primary.withValues(alpha: 0.10),
      shape: BoxShape.circle,
    ),
    child: Text(
        b.clientName.isEmpty ? 'ज' : b.clientName.characters.first,
        style: AppType.text.titleMedium?.copyWith(color: colors.primary)),
  );
  if (heroTag == null) return box;
  return Hero(tag: heroTag, child: box);
}
