// Search a body or bright star and centre the sky map on it.

import 'package:flutter/material.dart';

import '../engine/sky_frame.dart';
import '../theme/design_tokens.dart';

class SkyTarget {
  const SkyTarget({required this.name, required this.azimuth, required this.altitude});

  final String name;
  final double azimuth;
  final double altitude;
}

Future<SkyTarget?> showSkySearch(BuildContext context, SkyFrame frame) {
  return showModalBottomSheet<SkyTarget>(
    context: context,
    isScrollControlled: true,
    useSafeArea: true,
    builder: (_) => _SkySearchSheet(frame: frame),
  );
}

class _SkySearchSheet extends StatefulWidget {
  const _SkySearchSheet({required this.frame});

  final SkyFrame frame;

  @override
  State<_SkySearchSheet> createState() => _SkySearchSheetState();
}

class _SkySearchSheetState extends State<_SkySearchSheet> {
  final TextEditingController _search = TextEditingController();
  String _query = '';

  @override
  void dispose() {
    _search.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final ColorScheme colors = Theme.of(context).colorScheme;
    final List<SkyBody> bodies = widget.frame.bodies
        .where((SkyBody b) => b.nameHindi.toLowerCase().contains(_query) ||
            b.id.contains(_query))
        .toList();
    final List<SkyStar> stars = widget.frame.stars
        .where((SkyStar s) => s.name.toLowerCase().contains(_query))
        .toList();
    final List<SkyDeepSkyObject> dsos = widget.frame.deepSkyObjects
        .where(
          (SkyDeepSkyObject d) =>
              d.id.toLowerCase().contains(_query) ||
              d.nameHindi.toLowerCase().contains(_query) ||
              d.nameEn.toLowerCase().contains(_query) ||
              d.kindHindi.toLowerCase().contains(_query),
        )
        .toList();

    return Padding(
      padding: EdgeInsets.only(bottom: MediaQuery.of(context).viewInsets.bottom),
      child: SizedBox(
        height: MediaQuery.of(context).size.height * 0.72,
        child: Column(
          children: <Widget>[
            const SizedBox(height: AppSpace.xs),
            Container(
              width: 36,
              height: 4,
              decoration: BoxDecoration(
                color: colors.outlineVariant,
                borderRadius: AppRadius.chip,
              ),
            ),
            Padding(
              padding: const EdgeInsets.fromLTRB(
                AppSpace.md,
                AppSpace.sm,
                AppSpace.xs,
                AppSpace.xs,
              ),
              child: Row(
                children: <Widget>[
                  Expanded(child: Text('आकाश में खोजें', style: AppType.text.titleLarge)),
                  IconButton(
                    tooltip: 'बंद करें',
                    icon: const Icon(Icons.close),
                    onPressed: () => Navigator.of(context).pop(),
                  ),
                ],
              ),
            ),
            Padding(
              padding: const EdgeInsets.symmetric(horizontal: AppSpace.md),
              child: TextField(
                controller: _search,
                autofocus: true,
                decoration: const InputDecoration(
                  hintText: 'ग्रह, तारा या पुंज — जैसे मंगल, Sirius, M45, कृत्तिका',
                  prefixIcon: Icon(Icons.search),
                ),
                onChanged: (String value) =>
                    setState(() => _query = value.trim().toLowerCase()),
              ),
            ),
            const SizedBox(height: AppSpace.xs),
            Expanded(
              child: ListView(
                children: <Widget>[
                  if (bodies.isNotEmpty) _section(context, 'ग्रह'),
                  for (final SkyBody body in bodies)
                    ListTile(
                      leading: Icon(Icons.public, color: colors.primary),
                      title: Text(body.nameHindi),
                      subtitle: Text(
                        'ऊँचाई ${body.altitude.toStringAsFixed(1)}° · '
                        'दिगंश ${body.azimuth.toStringAsFixed(1)}°',
                      ),
                      trailing: const Icon(Icons.my_location, size: 18),
                      onTap: () => Navigator.of(context).pop(SkyTarget(
                        name: body.nameHindi,
                        azimuth: body.azimuth,
                        altitude: body.altitude,
                      )),
                    ),
                  if (dsos.isNotEmpty) _section(context, 'दीप-स्काई पुंज (DSO)'),
                  for (final SkyDeepSkyObject dso in dsos)
                    ListTile(
                      leading: const Icon(Icons.blur_on, color: Color(0xFF80DEEA)),
                      // Title matches the returned SkyTarget.name; the catalogue
                      // id stays visible in the subtitle.
                      title: Text(dso.nameHindi),
                      subtitle: Text(
                        '${dso.id} · ${dso.kindHindi} · '
                        'चमक ${dso.magnitude.toStringAsFixed(1)} · '
                        'ऊँचाई ${dso.altitude.toStringAsFixed(1)}°',
                      ),
                      trailing: const Icon(Icons.my_location, size: 18),
                      onTap: () => Navigator.of(context).pop(SkyTarget(
                        name: dso.nameHindi,
                        azimuth: dso.azimuth,
                        altitude: dso.altitude,
                      )),
                    ),
                  if (stars.isNotEmpty) _section(context, 'तारे'),
                  for (final SkyStar star in stars)
                    ListTile(
                      leading: Icon(Icons.star, color: colors.secondary),
                      title: Text(star.name),
                      subtitle: Text(
                        'चमक ${star.magnitude.toStringAsFixed(2)} · '
                        'ऊँचाई ${star.altitude.toStringAsFixed(1)}°',
                      ),
                      trailing: const Icon(Icons.my_location, size: 18),
                      onTap: () => Navigator.of(context).pop(SkyTarget(
                        name: star.name,
                        azimuth: star.azimuth,
                        altitude: star.altitude,
                      )),
                    ),
                ],
              ),
            ),
          ],
        ),
      ),
    );
  }

  Widget _section(BuildContext context, String title) {
    return Padding(
      padding: const EdgeInsets.fromLTRB(
        AppSpace.md,
        AppSpace.sm,
        AppSpace.md,
        AppSpace.xxs,
      ),
      child: Text(
        title,
        style: AppType.text.labelSmall?.copyWith(
          color: Theme.of(context).colorScheme.onSurfaceVariant,
          letterSpacing: 0.8,
        ),
      ),
    );
  }
}
