// Gesture surface for the 3D sky map: drag to look around, pinch to zoom,
// tap a body for its alt/az, and centre on any planet.

import 'dart:math' as math;

import 'package:flutter/material.dart';

import '../engine/sky_frame.dart';
import '../theme/design_tokens.dart';
import 'sky_globe_painter.dart';
import 'sky_map_geometry.dart';
import 'sky_map_painter.dart';
import 'sky_search_sheet.dart';

class SkyMapView extends StatefulWidget {
  const SkyMapView({super.key, required this.frame});

  final SkyFrame frame;

  @override
  State<SkyMapView> createState() => _SkyMapViewState();
}

class _SkyMapViewState extends State<SkyMapView>
    with SingleTickerProviderStateMixin {
  late double _az, _alt;
  double _zoom = 1.0;
  double _startZoom = 1.0;
  late final AnimationController _fling;
  late final CurvedAnimation _flingCurve;
  double _flingX = 0;
  double _flingY = 0;
  double _lastFlingValue = 0;
  bool _grid = true;
  bool _labels = true;
  bool _below = true;
  bool _globe = true;
  String _placeKey = '';
  late SkyVector3 _gCenter;
  late SkyVector3 _gRight;
  late SkyVector3 _gUp;
  final GlobalKey _mapKey = GlobalKey();
  SkyBody? _body;
  SkyStar? _star;
  SkyDeepSkyObject? _dso;

  // Tap hit radii in logical pixels, roughly the drawn size of each layer:
  // grahas are the largest discs, stars the smallest dots. The nearest object
  // within its own radius wins the tap, so a DSO stays selectable even when a
  // graha or star sits close by.
  static const double _kBodyHitDistance = 26;
  static const double _kStarHitDistance = 18;
  static const double _kDsoHitDistance = 22;

  @override
  void initState() {
    super.initState();
    _fling = AnimationController(
      vsync: this,
      duration: const Duration(milliseconds: 650),
    )..addListener(_onFlingTick);
    _flingCurve = CurvedAnimation(parent: _fling, curve: Curves.easeOut);
    _resetCamera();
  }

  @override
  void dispose() {
    _flingCurve.dispose();
    _fling.dispose();
    super.dispose();
  }

  void _onFlingTick() {
    final double delta = _lastFlingValue - _flingCurve.value;
    _lastFlingValue = _flingCurve.value;
    if (delta <= 0) return;
    setState(() {
      _rotateGlobeBy(_flingX * delta, _flingY * delta);
    });
  }

  void _startFling(ScaleEndDetails details) {
    if (!_globe) return;
    final Velocity velocity = details.velocity;
    if (velocity.pixelsPerSecond.distance < 60) return;
    _flingX = -velocity.pixelsPerSecond.dx * 0.0009;
    _flingY = -velocity.pixelsPerSecond.dy * 0.0009;
    _lastFlingValue = 0;
    _fling.forward(from: 0);
  }

  @override
  void didUpdateWidget(covariant SkyMapView oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (_keyOf(widget.frame) != _placeKey) {
      _resetCamera();
      _body = null;
      _star = null;
      _dso = null;
      return;
    }
    // A live tick changes the time but not the place: keep the camera and the
    // selected object, and refresh that object's alt/az.
    if (_body != null) _body = _findBody(_body!.id);
    if (_star != null) _star = _findStar(_star!.name);
    if (_dso != null) _dso = _findDso(_dso!.id);
  }

  String _keyOf(SkyFrame frame) => '${frame.latitude}-${frame.longitude}';

  void _resetCamera() {
    _fling.stop();
    _az = widget.frame.lagnaAzimuth;
    _alt = widget.frame.lagnaAltitude.clamp(-60.0, 80.0);
    _setGlobeFromAltAz(_alt, _az);
    _zoom = 1.0;
    _placeKey = _keyOf(widget.frame);
  }

  void _setGlobeFromAltAz(double alt, double az) {
    _gCenter = skyVector(alt, az);
    _gRight = skyRight(alt, az);
    _gUp = _gRight.cross(_gCenter).normalized;
  }

  void _setMode(bool globe) {
    if (globe == _globe) return;
    _fling.stop();
    setState(() {
      if (globe) {
        _setGlobeFromAltAz(_alt, _az);
      } else {
        _alt = math.asin(_gCenter.z.clamp(-1.0, 1.0)) * 180.0 / math.pi;
        _az = (math.atan2(_gCenter.x, _gCenter.y) * 180.0 / math.pi + 360.0) %
            360.0;
      }
      _globe = globe;
    });
  }

  void _rotateGlobe(double dx, double dy) {
    _rotateGlobeBy(-dx * 0.01, -dy * 0.01);
  }

  void _rotateGlobeBy(double ax, double ay) {
    final SkyVector3 up0 = _gUp;
    _gCenter = _gCenter.rotate(up0, ax);
    _gRight = _gRight.rotate(up0, ax);
    final SkyVector3 right1 = _gRight;
    _gCenter = _gCenter.rotate(right1, ay);
    _gUp = _gUp.rotate(right1, ay);
    _gCenter = _gCenter.normalized;
    _gRight = (_gRight - _gCenter * _gRight.dot(_gCenter)).normalized;
    _gUp = _gRight.cross(_gCenter).normalized;
    _alt = math.asin(_gCenter.z.clamp(-1.0, 1.0)) * 180.0 / math.pi;
    _az = (math.atan2(_gCenter.x, _gCenter.y) * 180.0 / math.pi + 360.0) % 360.0;
  }

  void _reset() => setState(_resetCamera);

  SkyBody? _findBody(String id) {
    for (final SkyBody body in widget.frame.bodies) {
      if (body.id == id) return body;
    }
    return null;
  }

  SkyStar? _findStar(String name) {
    for (final SkyStar star in widget.frame.stars) {
      if (star.name == name) return star;
    }
    return null;
  }

  SkyDeepSkyObject? _findDso(String id) {
    for (final SkyDeepSkyObject dso in widget.frame.deepSkyObjects) {
      if (dso.id == id) return dso;
    }
    return null;
  }

  void _centerOnBody(SkyBody body) {
    _fling.stop();
    setState(() {
      _az = body.azimuth;
      _alt = body.altitude.clamp(-80.0, 80.0);
      _setGlobeFromAltAz(_alt, _az);
      _zoom = math.max(_zoom, 1.15);
      if (body.altitude < 0) _below = true;
      _body = body;
      _star = null;
      _dso = null;
    });
  }

  void _inspect(Offset local) {
    final RenderBox? box =
        _mapKey.currentContext?.findRenderObject() as RenderBox?;
    if (box == null) return;
    final SkyCamera? dome = _globe
        ? null
        : SkyCamera(
            azimuth: _az,
            altitude: _alt,
            size: box.size,
            zoom: _zoom,
          );
    final SkyGlobeCamera? globe = _globe
        ? SkyGlobeCamera(
            center: _gCenter,
            right: _gRight,
            up: _gUp,
            size: box.size,
            zoom: _zoom,
          )
        : null;
    Offset? project(double altitude, double azimuth) {
      if (globe != null) {
        final SkyProjected p = globe.project(altitude, azimuth);
        return p.front ? p.offset : null;
      }
      // SkyCamera.project already returns null for the far side of the dome.
      return dome!.project(altitude, azimuth);
    }

    // Nearest object wins, each type inside its own tap radius. Selecting by
    // distance (rather than by layer priority) keeps a DSO reachable when a
    // graha or star happens to sit close to it.
    double bestDistance = double.infinity;
    SkyBody? bestBody;
    for (final SkyBody body in widget.frame.bodies) {
      if (body.altitude < 0 && !_below) continue;
      final Offset? p = project(body.altitude, body.azimuth);
      if (p == null) continue;
      final double d = (p - local).distance;
      if (d < _kBodyHitDistance && d < bestDistance) {
        bestDistance = d;
        bestBody = body;
      }
    }
    SkyStar? bestStar;
    for (final SkyStar star in widget.frame.stars) {
      if (star.altitude < 0 && !_below) continue;
      final Offset? p = project(star.altitude, star.azimuth);
      if (p == null) continue;
      final double d = (p - local).distance;
      if (d < _kStarHitDistance && d < bestDistance) {
        bestDistance = d;
        bestStar = star;
      }
    }
    SkyDeepSkyObject? bestDso;
    for (final SkyDeepSkyObject dso in widget.frame.deepSkyObjects) {
      if (dso.altitude < 0 && !_below) continue;
      final Offset? p = project(dso.altitude, dso.azimuth);
      if (p == null) continue;
      final double d = (p - local).distance;
      if (d < _kDsoHitDistance && d < bestDistance) {
        bestDistance = d;
        bestDso = dso;
      }
    }
    setState(() {
      _body = bestBody;
      _star = bestStar;
      _dso = bestDso;
    });
  }

  Future<void> _openSearch() async {
    final SkyTarget? target = await showSkySearch(context, widget.frame);
    if (target == null || !mounted) return;
    _fling.stop();
    setState(() {
      _az = target.azimuth;
      _alt = target.altitude.clamp(-80.0, 80.0);
      _setGlobeFromAltAz(_alt, _az);
      _zoom = math.max(_zoom, 1.15);
    });
  }

  Widget _cameraBadge() {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 4),
      decoration: BoxDecoration(
        color: Colors.black.withValues(alpha: 0.55),
        borderRadius: AppRadius.chip,
      ),
      child: Text(
        'दिगंश ${_az.round()}° · ऊँचाई ${_alt.round()}° · '
        '${_zoom.toStringAsFixed(1)}x',
        style: const TextStyle(color: Colors.white70, fontSize: 9),
      ),
    );
  }

  Widget _searchButton() {
    return Material(
      color: Colors.black.withValues(alpha: 0.55),
      shape: const CircleBorder(),
      child: IconButton(
        tooltip: 'आकाश में खोजें',
        icon: const Icon(Icons.search, color: Colors.white, size: 20),
        onPressed: _openSearch,
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    return Column(
      children: <Widget>[
        AspectRatio(
          aspectRatio: 1,
          child: Stack(
            children: <Widget>[
              Positioned.fill(
                child: GestureDetector(
                  onTapUp: (TapUpDetails details) =>
                      _inspect(details.localPosition),
                  onScaleStart: (_) {
                    _fling.stop();
                    _startZoom = _zoom;
                  },
                  onScaleEnd: _startFling,
                  onScaleUpdate: (ScaleUpdateDetails details) {
                    setState(() {
                      final double dx = details.focalPointDelta.dx;
                      final double dy = details.focalPointDelta.dy;
                      if (_globe) {
                        _rotateGlobe(dx, dy);
                      } else {
                        double az = _az - dx * 0.25;
                        az %= 360;
                        if (az < 0) az += 360;
                        _az = az;
                        _alt = (_alt + dy * 0.25).clamp(-80.0, 80.0);
                      }
                      _zoom = (_startZoom * details.scale).clamp(0.6, 4.0);
                    });
                  },
                  child: ClipRRect(
                    borderRadius: AppRadius.card,
                    child: RepaintBoundary(
                      child: SizedBox.expand(
                        key: _mapKey,
                        child: CustomPaint(
                          painter: _globe
                              ? SkyGlobePainter(
                                  frame: widget.frame,
                                  globeCenter: _gCenter,
                                  globeRight: _gRight,
                                  globeUp: _gUp,
                                  zoom: _zoom,
                                  showGrid: _grid,
                                  showLabels: _labels,
                                  showBelowHorizon: _below,
                                )
                              : SkyMapPainter(
                                  frame: widget.frame,
                                  cameraAz: _az,
                                  cameraAlt: _alt,
                                  zoom: _zoom,
                                  showGrid: _grid,
                                  showLabels: _labels,
                                  showBelowHorizon: _below,
                                ),
                        ),
                      ),
                    ),
                  ),
                ),
              ),
              Positioned(top: 8, left: 8, child: _searchButton()),
              Positioned(bottom: 8, left: 8, child: _cameraBadge()),
            ],
          ),
        ),
        const SizedBox(height: AppSpace.xs),
        SizedBox(
          height: 36,
          child: ListView(
            scrollDirection: Axis.horizontal,
            children: <Widget>[
              ActionChip(
                avatar: const Icon(Icons.my_location, size: 16),
                label: const Text('लग्न'),
                onPressed: _reset,
              ),
              const SizedBox(width: 6),
              for (final SkyBody body in widget.frame.bodies) ...<Widget>[
                ActionChip(
                  label: Text(body.nameHindi),
                  onPressed: () => _centerOnBody(body),
                ),
                const SizedBox(width: 6),
              ],
            ],
          ),
        ),
        const SizedBox(height: AppSpace.xs),
        Wrap(
          spacing: AppSpace.xs,
          runSpacing: AppSpace.xs,
          children: <Widget>[
            ChoiceChip(
              label: const Text('ग्लोब'),
              selected: _globe,
              onSelected: (_) => _setMode(true),
            ),
            ChoiceChip(
              label: const Text('डोम'),
              selected: !_globe,
              onSelected: (_) => _setMode(false),
            ),
            FilterChip(
              label: const Text('ग्रिड'),
              selected: _grid,
              onSelected: (bool value) => setState(() => _grid = value),
            ),
            FilterChip(
              label: const Text('नाम'),
              selected: _labels,
              onSelected: (bool value) => setState(() => _labels = value),
            ),
            FilterChip(
              label: const Text('क्षितिज के नीचे'),
              selected: _below,
              onSelected: (bool value) => setState(() => _below = value),
            ),
          ],
        ),
        if (_body != null) _bodyInfo(context, _body!),
        if (_star != null) _starInfo(context, _star!),
        if (_dso case final SkyDeepSkyObject dso) _dsoInfo(context, dso),
      ],
    );
  }

  Widget _dsoInfo(BuildContext context, SkyDeepSkyObject dso) {
    return Card(
      child: ListTile(
        leading: const Icon(Icons.blur_on, color: Color(0xFF80DEEA)),
        title: Text('${dso.id} · ${dso.nameHindi} (${dso.nameEn})'),
        subtitle: Text(
          '${dso.kindHindi} · चमक ${dso.magnitude.toStringAsFixed(1)} · '
          'ऊँचाई ${dso.altitude.toStringAsFixed(1)}° · '
          'दिगंश ${dso.azimuth.toStringAsFixed(1)}°',
        ),
        trailing: IconButton(
          icon: const Icon(Icons.close, size: 18),
          onPressed: () => setState(() => _dso = null),
        ),
      ),
    );
  }

  Widget _bodyInfo(BuildContext context, SkyBody body) {
    final ColorScheme colors = Theme.of(context).colorScheme;
    return Card(
      child: ListTile(
        dense: true,
        leading: Icon(Icons.public, color: colors.primary),
        title: Text('${body.nameHindi} · ${body.retrograde ? 'वक्री' : 'मार्गी'}'),
        subtitle: Text(
          'ऊँचाई ${body.altitude.toStringAsFixed(1)}° · '
          'दिगंश ${body.azimuth.toStringAsFixed(1)}° · '
          'क्रान्ति ${body.dec.toStringAsFixed(1)}°'
          '${body.distanceAu > 0 ? ' · ${body.distanceAu.toStringAsFixed(3)} AU' : ''}',
        ),
        trailing: IconButton(
          tooltip: 'बंद करें',
          icon: const Icon(Icons.close, size: 18),
          onPressed: () => setState(() => _body = null),
        ),
      ),
    );
  }

  Widget _starInfo(BuildContext context, SkyStar star) {
    final ColorScheme colors = Theme.of(context).colorScheme;
    return Card(
      child: ListTile(
        dense: true,
        leading: Icon(Icons.star, color: colors.secondary),
        title: Text(star.name),
        subtitle: Text(
          'ऊँचाई ${star.altitude.toStringAsFixed(1)}° · '
          'दिगंश ${star.azimuth.toStringAsFixed(1)}° · '
          'चमक ${star.magnitude.toStringAsFixed(2)}',
        ),
        trailing: IconButton(
          tooltip: 'बंद करें',
          icon: const Icon(Icons.close, size: 18),
          onPressed: () => setState(() => _star = null),
        ),
      ),
    );
  }
}
