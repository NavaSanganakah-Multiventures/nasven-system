// मुहूर्त खोज — pick a date and a purpose, get the usable windows.
//
// The rules are the simple classical ones: a weekday and nakshatra that suit the
// work, minus rahu kaal and gulika, plus abhijit. Each verdict states what it
// matched so the astrologer can override it.

import 'package:flutter/material.dart';

import '../data/city.dart';
import '../engine/muhurta.dart';
import '../widgets/city_picker.dart';
import '../engine/panchang.dart';
import '../theme/design_tokens.dart';

class _Purpose {
  const _Purpose({
    required this.name,
    required this.weekdays,
    required this.nakshatras,
  });

  final String name;
  final List<int> weekdays; // DateTime.monday = 1
  final List<int> nakshatras; // 1..27
}

const List<_Purpose> _purposes = <_Purpose>[
  _Purpose(
    name: 'विवाह',
    weekdays: <int>[1, 3, 4, 5],
    nakshatras: <int>[4, 5, 10, 12, 13, 15, 17, 19, 21, 22, 26, 27],
  ),
  _Purpose(
    name: 'गृह प्रवेश',
    weekdays: <int>[1, 3, 4, 5],
    nakshatras: <int>[4, 5, 12, 13, 17, 21, 22, 23, 27],
  ),
  _Purpose(
    name: 'व्यापार / नई शुरुआत',
    weekdays: <int>[1, 2, 3, 4, 5],
    nakshatras: <int>[1, 8, 13, 17, 22, 23, 27],
  ),
  _Purpose(
    name: 'यात्रा',
    weekdays: <int>[1, 3, 4, 5, 6],
    nakshatras: <int>[1, 5, 8, 13, 17, 22, 23],
  ),
  _Purpose(
    name: 'नामकरण',
    weekdays: <int>[1, 3, 4, 5],
    nakshatras: <int>[4, 5, 12, 13, 15, 17, 22, 27],
  ),
  _Purpose(
    name: 'मुंडन',
    weekdays: <int>[1, 3, 4, 5],
    nakshatras: <int>[1, 4, 5, 8, 13, 15, 22, 27],
  ),
];

class MuhurtaFinderScreen extends StatefulWidget {
  const MuhurtaFinderScreen({super.key});

  @override
  State<MuhurtaFinderScreen> createState() => _MuhurtaFinderScreenState();
}

class _MuhurtaFinderScreenState extends State<MuhurtaFinderScreen> {
  // Default Ujjain; changeable via the AppBar city button.
  double _lat = 23.1765;
  double _lon = 75.7885;
  double _tz = 5.5;
  String _cityName = 'उज्जैन';

  DateTime _date = DateTime.now();
  _Purpose _purpose = _purposes.first;

  PanchangDetail? _panchang;
  MuhurtaResult? _muhurta;
  bool _loading = true;

  @override
  void initState() {
    super.initState();
    _compute();
  }

  void _compute() {
    // Elements at actual sunrise (classical day-start), in the chosen city.
    final PanchangDetail p = PanchangEngine.calculateForSunrise(
      localDate: _date,
      latitude: _lat,
      longitude: _lon,
      tzOffsetHours: _tz,
    );
    setState(() {
      _panchang = p;
      _muhurta = _muhurtaFor(p);
      _loading = false;
    });
  }

  MuhurtaResult? _muhurtaFor(PanchangDetail p) {
    final DateTime? sunrise = _parse(p.sunriseTime);
    final DateTime? sunset = _parse(p.sunsetTime);
    if (sunrise == null || sunset == null || !sunset.isAfter(sunrise)) return null;
    final DateTime tomorrow = _date.add(const Duration(days: 1));
    final (String, String) next = PanchangEngine.sunTimesForDate(
      localDate: tomorrow,
      latitude: _lat,
      longitude: _lon,
      tzOffsetHours: _tz,
    );
    return MuhurtaEngine.calculate(
      date: _date,
      sunrise: sunrise,
      sunset: sunset,
      nextSunrise: _parseOn(tomorrow, next.$1),
    );
  }

  DateTime? _parse(String hhmm) => _parseOn(_date, hhmm);

  DateTime? _parseOn(DateTime day, String hhmm) {
    final List<String> parts = hhmm.split(':');
    if (parts.length < 2) return null;
    final int? h = int.tryParse(parts[0].trim());
    final int? m = int.tryParse(parts[1].trim());
    if (h == null || m == null) return null;
    return DateTime(day.year, day.month, day.day, h, m);
  }

  Future<void> _pickCity() async {
    final City? city = await showCityPicker(context);
    if (city == null || !mounted) return;
    setState(() {
      _lat = city.latitude;
      _lon = city.longitude;
      _tz = city.tzOffset;
      _cityName = city.hindiName.isNotEmpty ? city.hindiName : city.name;
    });
    _compute();
  }

  Future<void> _pickDate() async {
    final DateTime? picked = await showDatePicker(
      context: context,
      initialDate: _date,
      firstDate: DateTime(1900),
      lastDate: DateTime(2100),
    );
    if (picked == null) return;
    setState(() => _date = picked);
    _compute();
  }

  /// Auspicious choghadiya slots that do not collide with rahu kaal or gulika.
  List<MuhurtaSlot> _windows(MuhurtaResult m) {
    final List<MuhurtaSlot> out = <MuhurtaSlot>[];
    for (final MuhurtaSlot s in m.choghadiya) {
      if (!s.isAuspicious) continue;
      if (_overlaps(s, m.rahuKaal) || _overlaps(s, m.gulika)) continue;
      out.add(s);
    }
    if (!_overlaps(m.abhijit, m.rahuKaal) && !_overlaps(m.abhijit, m.gulika)) {
      out.add(m.abhijit);
    }
    out.sort((MuhurtaSlot a, MuhurtaSlot b) => a.start.compareTo(b.start));
    return out;
  }

  static bool _overlaps(MuhurtaSlot a, MuhurtaSlot b) =>
      a.start.isBefore(b.end) && b.start.isBefore(a.end);

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(
        title: const Text('मुहूर्त खोज'),
        actions: <Widget>[
          IconButton(
            tooltip: 'शहर चुनें ($_cityName)',
            icon: const Icon(Icons.location_city_outlined),
            onPressed: _pickCity,
          ),
          IconButton(
            tooltip: 'तारीख़ चुनें',
            icon: const Icon(Icons.event),
            onPressed: _pickDate,
          ),
        ],
      ),
      body: _loading || _panchang == null
          ? const Center(child: CircularProgressIndicator())
          : ListView(
              padding: const EdgeInsets.fromLTRB(
                  AppSpace.md, AppSpace.sm, AppSpace.md, AppSpace.xxl),
              children: <Widget>[
                _purposeCard(),
                const SizedBox(height: AppSpace.md),
                _dayCard(),
                const SizedBox(height: AppSpace.md),
                _windowsCard(),
              ],
            ),
    );
  }

  Widget _purposeCard() {
    final ColorScheme colors = Theme.of(context).colorScheme;
    return Card(
      child: Padding(
        padding: const EdgeInsets.all(AppSpace.md),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: <Widget>[
            Text('किस काम के लिए?',
                style: AppType.text.labelSmall?.copyWith(color: colors.onSurfaceVariant)),
            const SizedBox(height: AppSpace.xs),
            DropdownButtonHideUnderline(
              child: DropdownButton<_Purpose>(
                isExpanded: true,
                value: _purpose,
                items: <DropdownMenuItem<_Purpose>>[
                  for (final _Purpose p in _purposes)
                    DropdownMenuItem<_Purpose>(value: p, child: Text(p.name)),
                ],
                onChanged: (_Purpose? p) {
                  if (p == null) return;
                  setState(() => _purpose = p);
                },
              ),
            ),
          ],
        ),
      ),
    );
  }

  Widget _dayCard() {
    final ColorScheme colors = Theme.of(context).colorScheme;
    final PanchangDetail p = _panchang!;
    final bool weekdayOk = _purpose.weekdays.contains(_date.weekday);
    final bool nakshatraOk = _purpose.nakshatras.contains(p.nakshatraIndex);
    final String verdict = weekdayOk && nakshatraOk
        ? 'उत्तम'
        : (weekdayOk || nakshatraOk ? 'सामान्य' : 'इस काम के लिए कमज़ोर');
    final int tone = weekdayOk && nakshatraOk ? 1 : (weekdayOk || nakshatraOk ? 2 : 3);

    return Card(
      child: Padding(
        padding: const EdgeInsets.all(AppSpace.md),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: <Widget>[
            Row(
              children: <Widget>[
                Icon(Icons.event_available, size: 18, color: colors.secondary),
                const SizedBox(width: AppSpace.xs),
                Expanded(
                  child: Text(
                    '${p.vaarName}, ${_date.day}/${_date.month}/${_date.year}',
                    style: AppType.text.titleSmall,
                  ),
                ),
                Container(
                  padding: const EdgeInsets.symmetric(horizontal: AppSpace.xs, vertical: 2),
                  decoration: BoxDecoration(
                    color: (tone == 1 ? colors.tertiary : (tone == 2 ? colors.secondary : colors.error))
                        .withValues(alpha: 0.14),
                    borderRadius: AppRadius.chip,
                  ),
                  child: Text(
                    verdict,
                    style: AppType.text.labelSmall?.copyWith(
                      color: tone == 1
                          ? colors.tertiary
                          : (tone == 2 ? colors.secondary : colors.error),
                    ),
                  ),
                ),
              ],
            ),
            const SizedBox(height: AppSpace.xs),
            Wrap(
              spacing: AppSpace.xs,
              runSpacing: AppSpace.xs,
              children: <Widget>[
                _fact('तिथि', '${p.paksha} ${p.tithiName}'),
                _fact('नक्षत्र', '${p.nakshatraName} · ${p.pada}'),
                _fact('सूर्योदय', p.sunriseTime),
                _fact('सूर्यास्त', p.sunsetTime),
              ],
            ),
            const SizedBox(height: AppSpace.xs),
            Text(
              'वार ${weekdayOk ? 'अनुकूल' : 'अनुकूल नहीं'} · '
              'नक्षत्र ${nakshatraOk ? 'अनुकूल' : 'अनुकूल नहीं'}',
              style: AppType.text.bodySmall?.copyWith(color: colors.onSurfaceVariant),
            ),
          ],
        ),
      ),
    );
  }

  Widget _windowsCard() {
    final ColorScheme colors = Theme.of(context).colorScheme;
    final MuhurtaResult? m = _muhurta;
    if (m == null) {
      return const Card(
        child: Padding(
          padding: EdgeInsets.all(AppSpace.md),
          child: Text('इस तारीख़ के लिए सूर्योदय/सूर्यास्त उपलब्ध नहीं'),
        ),
      );
    }
    final List<MuhurtaSlot> windows = _windows(m);

    return Card(
      child: Padding(
        padding: const EdgeInsets.all(AppSpace.md),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: <Widget>[
            Row(
              children: <Widget>[
                Icon(Icons.schedule, size: 18, color: colors.tertiary),
                const SizedBox(width: AppSpace.xs),
                Text('शुभ समय', style: AppType.text.titleSmall),
              ],
            ),
            const SizedBox(height: AppSpace.xs),
            if (windows.isEmpty)
              Text('इस दिन कोई शुभ चौघड़िया बचता नहीं (राहु/गुलिक से कट गया)',
                  style: AppType.text.bodySmall?.copyWith(color: colors.onSurfaceVariant))
            else
              for (final MuhurtaSlot s in windows)
                Padding(
                  padding: const EdgeInsets.symmetric(vertical: 3),
                  child: Row(
                    children: <Widget>[
                      Expanded(
                        child: Text(s.name, style: AppType.text.bodySmall),
                      ),
                      Text(s.range, style: AppType.text.titleSmall?.copyWith(color: colors.tertiary)),
                    ],
                  ),
                ),
            const Divider(height: AppSpace.lg),
            Row(
              children: <Widget>[
                Expanded(
                  child: Text('राहु काल',
                      style: AppType.text.bodySmall
                          ?.copyWith(color: colors.onSurfaceVariant)),
                ),
                Text(m.rahuKaal.range,
                    style: AppType.text.titleSmall?.copyWith(color: colors.error)),
              ],
            ),
            Row(
              children: <Widget>[
                Expanded(
                  child: Text('गुलिक काल',
                      style: AppType.text.bodySmall
                          ?.copyWith(color: colors.onSurfaceVariant)),
                ),
                Text(m.gulika.range, style: AppType.text.titleSmall),
              ],
            ),
          ],
        ),
      ),
    );
  }

  Widget _fact(String label, String value) {
    final ColorScheme colors = Theme.of(context).colorScheme;
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: AppSpace.sm, vertical: 6),
      decoration: BoxDecoration(
        color: colors.surfaceContainerHighest.withValues(alpha: 0.5),
        borderRadius: AppRadius.chip,
        border: Border.all(color: colors.outlineVariant),
      ),
      child: RichText(
        text: TextSpan(
          style: AppType.text.bodySmall?.copyWith(color: colors.onSurfaceVariant),
          children: <InlineSpan>[
            TextSpan(text: '$label  '),
            TextSpan(
              text: value,
              style: AppType.text.bodySmall
                  ?.copyWith(color: colors.onSurface, fontWeight: FontWeight.w700),
            ),
          ],
        ),
      ),
    );
  }
}
