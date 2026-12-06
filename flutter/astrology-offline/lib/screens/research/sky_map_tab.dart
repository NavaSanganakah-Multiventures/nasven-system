// The 3D sky map tab: builds a SkyFrame in an isolate, then hands it to the
// gesture surface.

import 'dart:async';

import 'package:flutter/foundation.dart';
import 'package:flutter/material.dart';

import '../../engine/sky_frame.dart';
import '../../theme/design_tokens.dart';
import '../../widgets/sky_map_view.dart';
import 'research_context.dart';
import 'sky_map_full_screen.dart';

class SkyMapTab extends StatefulWidget {
  const SkyMapTab({super.key, required this.controller});

  final ResearchController controller;

  @override
  State<SkyMapTab> createState() => _SkyMapTabState();
}

class _SkyMapTabState extends State<SkyMapTab> {
  SkyFrame? _frame;
  ResearchContext? _shown;
  bool _loading = true;
  int _request = 0;
  Timer? _debounce;

  @override
  void initState() {
    super.initState();
    widget.controller.addListener(_onContext);
    _build(widget.controller.value);
  }

  @override
  void dispose() {
    _debounce?.cancel();
    widget.controller.removeListener(_onContext);
    super.dispose();
  }

  void _onContext() {
    _debounce?.cancel();
    _debounce = Timer(const Duration(milliseconds: 180), () {
      _build(widget.controller.value);
    });
  }

  Future<void> _build(ResearchContext ctx) async {
    final int id = ++_request;
    if (mounted) setState(() => _loading = true);
    final SkyFrameArgs args = SkyFrameArgs(
      utcMs: ctx.utc.millisecondsSinceEpoch,
      latitude: ctx.latitude,
      longitude: ctx.longitude,
    );
    SkyFrame frame;
    try {
      frame = await compute(buildSkyFrame, args);
    } catch (_) {
      // An isolate that cannot carry the frame must never break the map.
      frame = buildSkyFrame(args);
    }
    if (!mounted || id != _request) return;
    setState(() {
      _frame = frame;
      _shown = ctx;
      _loading = false;
    });
  }

  @override
  Widget build(BuildContext context) {
    final SkyFrame? frame = _frame;
    final ResearchContext? shown = _shown;
    return ListView(
      padding: const EdgeInsets.fromLTRB(
        AppSpace.md,
        AppSpace.sm,
        AppSpace.md,
        AppSpace.xxl,
      ),
      children: <Widget>[
        if (_loading && frame == null)
          const LinearProgressIndicator(minHeight: 2),
        if (frame != null)
          SkyMapView(frame: frame)
        else
          const SizedBox(
            height: 360,
            child: Center(child: CircularProgressIndicator()),
          ),
        const SizedBox(height: AppSpace.sm),
        if (shown != null) _info(context, shown, frame),
      ],
    );
  }

  Widget _info(BuildContext context, ResearchContext ctx, SkyFrame? frame) {
    final ColorScheme colors = Theme.of(context).colorScheme;
    return Card(
      child: Padding(
        padding: const EdgeInsets.all(AppSpace.md),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: <Widget>[
            Text('आकाश मानचित्र · 3D', style: AppType.text.titleSmall),
            const SizedBox(height: AppSpace.xs),
            Text(
              '${ctx.placeName} · ${_local(ctx.local)} · '
              '${ctx.live ? 'लाइव · 15s' : 'स्थिर'} · ड्रैग करें, पिंच से ज़ूम',
              style: AppType.text.bodySmall?.copyWith(color: colors.onSurfaceVariant),
            ),
            if (frame != null) ...<Widget>[
              const SizedBox(height: 2),
              Text(
                'लग्न दिगंश ${frame.lagnaAzimuth.toStringAsFixed(1)}° · '
                'ऊँचाई ${frame.lagnaAltitude.toStringAsFixed(1)}° · '
                'LST ${frame.lstHours.toStringAsFixed(3)} h',
                style: AppType.text.labelSmall?.copyWith(color: colors.onSurfaceVariant),
              ),
            ],
            const SizedBox(height: AppSpace.xs),
            Text(
              'ग्लोब = पूरा आकाश (चमकीले = सामने, धुंधले = पीछे) · डोम = सीमित दृश्य · '
              'सफेद बिंदु = तारे · रंगीन गोले = ग्रह · पीली रेखा = क्रान्ति-वृत्त · '
              'नीला क्रॉस = लग्न।',
              style: AppType.text.labelSmall?.copyWith(color: colors.onSurfaceVariant),
            ),
            const SizedBox(height: AppSpace.xs),
            Align(
              alignment: Alignment.centerRight,
              child: OutlinedButton.icon(
                onPressed: () => Navigator.of(context).push(
                  MaterialPageRoute<void>(
                    builder: (_) => SkyMapFullScreen(controller: widget.controller),
                  ),
                ),
                icon: const Icon(Icons.fullscreen, size: 18),
                label: const Text('फुल स्क्रीन'),
              ),
            ),
          ],
        ),
      ),
    );
  }

  static String _local(DateTime local) {
    String two(int v) => v.toString().padLeft(2, '0');
    return '${two(local.day)}/${two(local.month)}/${local.year} '
        '${two(local.hour)}:${two(local.minute)}';
  }
}
