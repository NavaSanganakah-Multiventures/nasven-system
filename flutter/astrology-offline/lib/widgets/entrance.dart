// List entrance stagger ("नक्षत्र-रात" motion, phase 3).
//
// Items already on screen do not animate again: only the first few rows
// (index-capped) ease in on mount, each delayed a little more than the one
// above it. Deep-scroll positions render statically, and reduced-motion
// users get no movement at all.

import 'package:flutter/material.dart';

class StaggerIn extends StatelessWidget {
  const StaggerIn({super.key, required this.index, required this.child});

  final int index;
  final Widget child;

  /// Rows beyond this never animate (they are usually deep-scroll slots).
  static const int maxAnimatedIndex = 8;

  @override
  Widget build(BuildContext context) {
    if (MediaQuery.of(context).disableAnimations ||
        index > maxAnimatedIndex) {
      return child;
    }
    final int beginMs = index * 45;
    final int totalMs = 300 + beginMs;
    return TweenAnimationBuilder<double>(
      tween: Tween<double>(begin: 0, end: 1),
      duration: Duration(milliseconds: totalMs),
      curve: Interval(beginMs / totalMs, 1, curve: Curves.easeOut),
      builder: (BuildContext context, double v, Widget? c) => Opacity(
        opacity: v,
        child: Transform.translate(
          offset: Offset(0, (1 - v) * 10),
          child: c,
        ),
      ),
      child: child,
    );
  }
}
