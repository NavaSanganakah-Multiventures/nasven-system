// Research: graha spashta, the 3D sky map and the calculation notes.
//
// The whole screen shares one place and one time. The control bar updates a
// ValueNotifier; every tab listens to it.

import 'dart:async';

import 'package:flutter/material.dart';

import '../../data/city.dart';
import '../../data/client.dart';
import '../../engine/panchang.dart';
import '../../theme/design_tokens.dart';
import '../../widgets/city_picker.dart';
import 'calculation_tab.dart';
import 'graha_spashta_tab.dart';
import 'research_context.dart';
import 'sky_map_tab.dart';

class ResearchScreen extends StatefulWidget {
  const ResearchScreen({super.key, this.client});

  final Client? client;

  @override
  State<ResearchScreen> createState() => _ResearchScreenState();
}

class _ResearchScreenState extends State<ResearchScreen> {
  late final ResearchController _controller;
  Timer? _liveTimer;
  Timer? _playTimer;

  @override
  void initState() {
    super.initState();
    final Client? client = widget.client;
    _controller = ResearchController(ResearchContext(
      baseUtc: DateTime.now().toUtc(),
      offsetHours: 0,
      latitude: client?.lat ?? 23.1765,
      longitude: client?.lon ?? 75.7885,
      placeName: client?.placeName ?? 'उज्जैन, मध्य प्रदेश',
      tzOffset: client?.tzOffset ?? 5.5,
    ));
    _liveTimer = Timer.periodic(const Duration(seconds: 15), (_) {
      if (_controller.value.live) {
        _controller.setBaseTime(DateTime.now().toUtc());
      }
    });
    _playTimer = Timer.periodic(const Duration(seconds: 1), (_) {
      if (_controller.value.playing) {
        _controller.advance(const Duration(minutes: 10));
      }
    });
  }

  @override
  void dispose() {
    _liveTimer?.cancel();
    _playTimer?.cancel();
    _controller.dispose();
    super.dispose();
  }

  Future<void> _pickCity() async {
    final City? city = await showCityPicker(context);
    if (city == null) return;
    _controller.setPlace(
      latitude: city.latitude,
      longitude: city.longitude,
      placeName: city.placeLabel,
      tzOffset: city.tzOffset,
    );
  }

  Future<void> _pickDateTime() async {
    final ResearchContext ctx = _controller.value;
    final DateTime local = ctx.local;
    final DateTime? date = await showDatePicker(
      context: context,
      initialDate: local,
      firstDate: DateTime(1900),
      lastDate: DateTime(2100),
    );
    if (date == null || !mounted) return;
    final TimeOfDay? time = await showTimePicker(
      context: context,
      initialTime: TimeOfDay.fromDateTime(local),
    );
    if (time == null) return;
    final DateTime picked = DateTime(
      date.year,
      date.month,
      date.day,
      time.hour,
      time.minute,
    );
    // Wall-clock fields, not a device-local instant: the phone may be in a
    // different timezone than the chart, and subtracting twice shifts the sky.
    final DateTime utc = PanchangEngine.utcFromWallClock(picked, ctx.tzOffset);
    _controller.setLive(false);
    _controller.setBaseTime(utc);
  }

  void _now() {
    _controller.setLive(false);
    _controller.setBaseTime(DateTime.now().toUtc());
  }

  void _birth() {
    final DateTime? utc = widget.client?.tryToUtcDateTime();
    if (utc == null) return;
    _controller.setLive(false);
    _controller.setBaseTime(utc);
  }

  @override
  Widget build(BuildContext context) {
    return DefaultTabController(
      length: 3,
      child: Scaffold(
        appBar: AppBar(
          title: const Text('Research · आकाश'),
          bottom: const TabBar(
            isScrollable: true,
            tabAlignment: TabAlignment.start,
            tabs: <Tab>[
              Tab(text: 'ग्रह स्पष्ट'),
              Tab(text: 'आकाश मानचित्र'),
              Tab(text: 'गणना'),
            ],
          ),
        ),
        body: Column(
          children: <Widget>[
            _ControlBar(
              controller: _controller,
              canUseBirth: widget.client != null,
              onPickCity: _pickCity,
              onPickTime: _pickDateTime,
              onNow: _now,
              onBirth: _birth,
            ),
            Expanded(
              child: TabBarView(
                children: <Widget>[
                  GrahaSpashtaTab(controller: _controller),
                  SkyMapTab(controller: _controller),
                  CalculationTab(controller: _controller),
                ],
              ),
            ),
          ],
        ),
      ),
    );
  }
}

class _ControlBar extends StatelessWidget {
  const _ControlBar({
    required this.controller,
    required this.canUseBirth,
    required this.onPickCity,
    required this.onPickTime,
    required this.onNow,
    required this.onBirth,
  });

  final ResearchController controller;
  final bool canUseBirth;
  final VoidCallback onPickCity;
  final VoidCallback onPickTime;
  final VoidCallback onNow;
  final VoidCallback onBirth;

  @override
  Widget build(BuildContext context) {
    return ValueListenableBuilder<ResearchContext>(
      valueListenable: controller,
      builder: (BuildContext context, ResearchContext ctx, _) {
        return Padding(
          padding: const EdgeInsets.fromLTRB(
            AppSpace.md,
            AppSpace.xs,
            AppSpace.md,
            0,
          ),
          child: Card(
            child: Padding(
              padding: const EdgeInsets.all(AppSpace.sm),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: <Widget>[
                  Wrap(
                    spacing: AppSpace.xs,
                    runSpacing: AppSpace.xs,
                    children: <Widget>[
                      ActionChip(
                        avatar: const Icon(Icons.location_on_outlined, size: 16),
                        label: Text(ctx.placeName),
                        onPressed: onPickCity,
                      ),
                      ActionChip(
                        avatar: const Icon(Icons.schedule, size: 16),
                        label: Text(_local(ctx.local)),
                        onPressed: onPickTime,
                      ),
                      FilterChip(
                        avatar: Icon(
                          Icons.circle,
                          size: 10,
                          color: ctx.live ? Colors.green : Colors.grey,
                        ),
                        label: Text(ctx.live ? 'लाइव · 15s' : 'लाइव'),
                        selected: ctx.live,
                        onSelected: controller.setLive,
                      ),
                      ActionChip(
                        avatar: Icon(
                          ctx.playing ? Icons.pause : Icons.play_arrow,
                          size: 16,
                        ),
                        label: Text(ctx.playing ? 'रोकें' : 'समय चलाएँ'),
                        onPressed: () => controller.setPlaying(!ctx.playing),
                      ),
                      ActionChip(
                        avatar: const Icon(Icons.flash_on, size: 16),
                        label: const Text('अभी'),
                        onPressed: onNow,
                      ),
                      if (canUseBirth)
                        ActionChip(
                          avatar: const Icon(Icons.cake_outlined, size: 16),
                          label: const Text('जन्म'),
                          onPressed: onBirth,
                        ),
                    ],
                  ),
                  Row(
                    children: <Widget>[
                      Text(
                        'समय',
                        style: AppType.text.labelSmall?.copyWith(
                          color: Theme.of(context).colorScheme.onSurfaceVariant,
                        ),
                      ),
                      Expanded(
                        child: Slider(
                          value: ctx.offsetHours.toDouble(),
                          min: -24,
                          max: 24,
                          divisions: 48,
                          label: '${ctx.offsetHours >= 0 ? '+' : ''}'
                              '${ctx.offsetHours} h',
                          onChanged: (double value) =>
                              controller.setOffset(value.round()),
                        ),
                      ),
                      Text(
                        '${ctx.offsetHours >= 0 ? '+' : ''}${ctx.offsetHours}h',
                        style: AppType.text.labelSmall,
                      ),
                    ],
                  ),
                  if (ctx.playing)
                    Text(
                      'टाइम-लैप्स: 10 मिनट / सेकंड',
                      style: AppType.text.labelSmall?.copyWith(
                        color: Theme.of(context).colorScheme.primary,
                      ),
                    ),
                ],
              ),
            ),
          ),
        );
      },
    );
  }

  static String _local(DateTime local) {
    String two(int v) => v.toString().padLeft(2, '0');
    return '${two(local.day)}/${two(local.month)} '
        '${two(local.hour)}:${two(local.minute)}';
  }
}
