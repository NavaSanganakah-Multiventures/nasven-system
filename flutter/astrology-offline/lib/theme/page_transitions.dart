// "नक्षत्र-रात" page motion — a short shared-axis drift (M3-style) for every
// route in the app: the incoming page eases in from a slight rightward
// offset while fading, the outgoing page stays put under it. One builder,
// applied from AppTheme, so every push in the app moves the same way.
// Reduced-motion users (MediaQuery.disableAnimations) get no movement.

import 'package:flutter/material.dart';

class NakshatraPageTransitionsBuilder extends PageTransitionsBuilder {
  const NakshatraPageTransitionsBuilder();

  @override
  Widget buildTransitions<T>(
    PageRoute<T> route,
    BuildContext context,
    Animation<double> animation,
    Animation<double> secondaryAnimation,
    Widget child,
  ) {
    if (MediaQuery.of(context).disableAnimations) return child;
    final Animation<double> curved =
        CurvedAnimation(parent: animation, curve: Curves.easeOutCubic);
    final Animation<Offset> slide = Tween<Offset>(
      begin: const Offset(0.045, 0),
      end: Offset.zero,
    ).animate(curved);
    return FadeTransition(
      opacity: curved,
      child: SlideTransition(position: slide, child: child),
    );
  }
}

/// The builder set AppTheme installs for every platform. (Not const:
/// the map mixes builder instances; this app targets Android first.)
final PageTransitionsTheme nakshatraPageTransitions = PageTransitionsTheme(
  builders: <TargetPlatform, PageTransitionsBuilder>{
    TargetPlatform.android: const NakshatraPageTransitionsBuilder(),
    TargetPlatform.iOS: const FadeUpwardsPageTransitionsBuilder(),
    TargetPlatform.linux: const FadeUpwardsPageTransitionsBuilder(),
    TargetPlatform.macOS: const FadeUpwardsPageTransitionsBuilder(),
    TargetPlatform.windows: const FadeUpwardsPageTransitionsBuilder(),
    TargetPlatform.fuchsia: const FadeUpwardsPageTransitionsBuilder(),
  },
);
