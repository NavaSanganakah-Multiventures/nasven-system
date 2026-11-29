// The sun/moon switch used in headers and app bars.

import 'package:flutter/material.dart';
import '../theme/theme_controller.dart';

class ThemeToggleButton extends StatelessWidget {
  const ThemeToggleButton({super.key, this.onHero = false});

  final bool onHero;

  @override
  Widget build(BuildContext context) {
    final bool isDark = Theme.of(context).brightness == Brightness.dark;
    final Color color = onHero ? Colors.white : Theme.of(context).colorScheme.onSurface;

    return IconButton(
      tooltip: isDark ? 'लाइट मोड' : 'डार्क मोड',
      icon: Icon(isDark ? Icons.light_mode_rounded : Icons.dark_mode_rounded, color: color),
      onPressed: () => ThemeController.instance.toggle(Theme.of(context).brightness),
    );
  }
}
