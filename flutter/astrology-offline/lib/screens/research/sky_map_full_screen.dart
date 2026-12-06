// Immersive sky map: the same controller, without the Research chrome.

import 'package:flutter/material.dart';

import '../../engine/sky_frame.dart';
import '../../theme/design_tokens.dart';
import '../../widgets/sky_map_view.dart';
import 'research_context.dart';

class SkyMapFullScreen extends StatelessWidget {
  const SkyMapFullScreen({super.key, required this.controller});

  final ResearchController controller;

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: const Color(0xFF02040A),
      appBar: AppBar(
        backgroundColor: const Color(0xFF02040A),
        foregroundColor: Colors.white,
        title: const Text('आकाश मानचित्र'),
      ),
      body: ValueListenableBuilder<ResearchContext>(
        valueListenable: controller,
        builder: (BuildContext context, ResearchContext ctx, _) {
          final SkyFrame frame = buildSkyFrame(SkyFrameArgs(
            utcMs: ctx.utc.millisecondsSinceEpoch,
            latitude: ctx.latitude,
            longitude: ctx.longitude,
          ));
          return ListView(
            padding: const EdgeInsets.fromLTRB(
              AppSpace.md,
              AppSpace.sm,
              AppSpace.md,
              AppSpace.xxl,
            ),
            children: <Widget>[
              Text(
                '${ctx.placeName} · ${_local(ctx.local)} · '
                '${ctx.live ? 'लाइव' : (ctx.playing ? 'टाइम-लैप्स' : 'स्थिर')}',
                style: AppType.text.bodySmall
                    ?.copyWith(color: Colors.white70),
              ),
              const SizedBox(height: AppSpace.xs),
              SkyMapView(frame: frame),
            ],
          );
        },
      ),
    );
  }

  static String _local(DateTime local) {
    String two(int v) => v.toString().padLeft(2, '0');
    return '${two(local.day)}/${two(local.month)}/${local.year} '
        '${two(local.hour)}:${two(local.minute)}';
  }
}
