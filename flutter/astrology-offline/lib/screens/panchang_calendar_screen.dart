// पंचांग कैलेंडर — any date, and the whole month at a glance.
//
// The gochar screen only ever showed today's panchang. A jyotishi plans around
// dates, so this screen answers "what is the tithi/nakshatra on the 14th?" and
// "which day this month is Ekadashi?" without leaving the app.

import 'package:flutter/foundation.dart';
import 'package:flutter/material.dart';

import '../engine/muhurta.dart';
import '../engine/panchang.dart';
import '../data/city.dart';
import '../engine/panchang_month.dart';
import '../widgets/city_picker.dart';
import '../theme/design_tokens.dart';

class PanchangCalendarScreen extends StatefulWidget {
  const PanchangCalendarScreen({super.key});

  @override
  State<PanchangCalendarScreen> createState() => _PanchangCalendarScreenState();
}

class _PanchangCalendarScreenState extends State<PanchangCalendarScreen> {
  // Ujjain is the classical reference meridian and the default; the user
  // can switch to their own city (sunrise/tithi then match their panchang).
  double _lat = 23.1765;
  double _lon = 75.7885;
  double _tz = 5.5;
  String _cityName = 'उज्जैन';

  late DateTime _month = DateTime(DateTime.now().year, DateTime.now().month);
  late DateTime _selected = DateTime.now();

  PanchangDetail? _selectedPanchang;
  MuhurtaResult? _selectedMuhurta;
  List<_DayRow> _monthRows = <_DayRow>[];
  bool _loadingMonth = true;

  @override
  void initState() {
    super.initState();
    _loadMonth();
    _select(_selected);
  }

  PanchangDetail _panchangFor(DateTime day) {
    // Elements measured at actual sunrise (the classical day-start).
    return PanchangEngine.calculateForSunrise(
      localDate: day,
      latitude: _lat,
      longitude: _lon,
      tzOffsetHours: _tz,
    );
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
    await _loadMonth();
    _select(_selected);
  }

  Future<void> _loadMonth() async {
    setState(() => _loadingMonth = true);
    final List<Map<String, Object>> raw = await compute(
      computeMonthPanchang,
      <String, Object>{
        'year': _month.year,
        'month': _month.month,
        'lat': _lat,
        'lon': _lon,
        'tz': _tz,
      },
    );
    if (!mounted) return;
    final List<_DayRow> rows = <_DayRow>[
      for (final Map<String, Object> r in raw)
        _DayRow(
          day: DateTime(_month.year, _month.month, r['day'] as int),
          tithi: r['tithi'] as String,
          nakshatra: r['nakshatra'] as String,
          vaar: r['vaar'] as String,
        ),
    ];
    setState(() {
      _monthRows = rows;
      _loadingMonth = false;
    });
  }

  void _select(DateTime day) {
    final PanchangDetail p = _panchangFor(day);
    setState(() {
      _selected = day;
      _selectedPanchang = p;
      _selectedMuhurta = _muhurtaFor(day, p);
    });
  }

  MuhurtaResult? _muhurtaFor(DateTime day, PanchangDetail p) {
    final DateTime? sunrise = _parse(day, p.sunriseTime);
    final DateTime? sunset = _parse(day, p.sunsetTime);
    if (sunrise == null || sunset == null || !sunset.isAfter(sunrise)) return null;
    final DateTime tomorrow = day.add(const Duration(days: 1));
    final (String, String) next = PanchangEngine.sunTimesForDate(
      localDate: tomorrow,
      latitude: _lat,
      longitude: _lon,
      tzOffsetHours: _tz,
    );
    return MuhurtaEngine.calculate(
      date: day,
      sunrise: sunrise,
      sunset: sunset,
      nextSunrise: _parse(tomorrow, next.$1),
    );
  }

  static DateTime? _parse(DateTime day, String hhmm) {
    final List<String> parts = hhmm.split(':');
    if (parts.length < 2) return null;
    final int? h = int.tryParse(parts[0].trim());
    final int? m = int.tryParse(parts[1].trim());
    if (h == null || m == null) return null;
    return DateTime(day.year, day.month, day.day, h, m);
  }

  Future<void> _pickDate() async {
    final DateTime? picked = await showDatePicker(
      context: context,
      initialDate: _selected,
      firstDate: DateTime(1900),
      lastDate: DateTime(2100),
    );
    if (picked == null) return;
    if (picked.year != _month.year || picked.month != _month.month) {
      _month = DateTime(picked.year, picked.month);
      await _loadMonth();
    }
    _select(picked);
  }

  void _shiftMonth(int delta) {
    _month = DateTime(_month.year, _month.month + delta);
    _loadMonth();
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(
        title: const Text('पंचांग कैलेंडर'),
        actions: <Widget>[
          IconButton(
            tooltip: 'शहर चुनें',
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
      body: ListView(
        padding: const EdgeInsets.fromLTRB(AppSpace.md, AppSpace.sm, AppSpace.md, AppSpace.xxl),
        children: <Widget>[
          Padding(
            padding: const EdgeInsets.only(bottom: AppSpace.sm),
            child: Row(
              children: <Widget>[
                const Icon(Icons.location_on_outlined, size: 18),
                const SizedBox(width: AppSpace.xxs),
                Text(_cityName, style: AppType.text.labelLarge),
                TextButton(
                  onPressed: _pickCity,
                  child: const Text('शहर बदलें'),
                ),
              ],
            ),
          ),
          _selectedCard(),
          const SizedBox(height: AppSpace.md),
          _monthHeader(),
          const SizedBox(height: AppSpace.xs),
          if (_loadingMonth)
            const Padding(
              padding: EdgeInsets.all(AppSpace.xl),
              child: Center(child: CircularProgressIndicator()),
            )
          else
            Card(child: Column(children: <Widget>[
              for (int i = 0; i < _monthRows.length; i++) ...<Widget>[
                if (i > 0) const Divider(height: 1),
                _dayTile(_monthRows[i]),
              ],
            ])),
        ],
      ),
    );
  }

  Widget _selectedCard() {
    final ColorScheme colors = Theme.of(context).colorScheme;
    final PanchangDetail? p = _selectedPanchang;
    if (p == null) return const SizedBox.shrink();

    return Card(
      child: Padding(
        padding: const EdgeInsets.all(AppSpace.md),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: <Widget>[
            Row(
              children: <Widget>[
                Icon(Icons.wb_twilight, size: 18, color: colors.secondary),
                const SizedBox(width: AppSpace.xs),
                Expanded(
                  child: Text(
                    '${p.vaarName}, ${_selected.day}/${_selected.month}/${_selected.year}',
                    style: AppType.text.titleSmall,
                  ),
                ),
                TextButton(
                  onPressed: _pickDate,
                  child: const Text('बदलें'),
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
                _fact('योग', p.yogaName),
                _fact('करण', p.karanaName),
                _fact('सूर्योदय', p.sunriseTime),
                _fact('सूर्यास्त', p.sunsetTime),
                _fact('चन्द्रोदय', p.moonriseTime.isEmpty ? '—' : p.moonriseTime),
                _fact('चन्द्रास्त', p.moonsetTime.isEmpty ? '—' : p.moonsetTime),
                _fact('तिथि समाप्ति', p.tithiEndLabel.isEmpty ? '—' : p.tithiEndLabel),
                _fact('नक्षत्र समाप्ति', p.nakshatraEndLabel.isEmpty ? '—' : p.nakshatraEndLabel),
              ],
            ),
            if (_selectedMuhurta != null) ...<Widget>[
              const Divider(height: AppSpace.lg),
              _slotRow('राहु काल', _selectedMuhurta!.rahuKaal, 3),
              _slotRow('अभिजित', _selectedMuhurta!.abhijit, 1),
              _slotRow('गुलिक काल', _selectedMuhurta!.gulika, 0),
              const SizedBox(height: AppSpace.xs),
              Text('चौघड़िया',
                  style: AppType.text.labelSmall?.copyWith(color: colors.onSurfaceVariant)),
              const SizedBox(height: AppSpace.xxs),
              Wrap(
                spacing: 6,
                runSpacing: 6,
                children: <Widget>[
                  for (final MuhurtaSlot s in _selectedMuhurta!.choghadiya)
                    Container(
                      padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 4),
                      decoration: BoxDecoration(
                        color: s.isAuspicious
                            ? colors.tertiary.withValues(alpha: 0.12)
                            : colors.error.withValues(alpha: 0.10),
                        borderRadius: AppRadius.chip,
                        border: Border.all(
                          color: s.isAuspicious ? colors.tertiary : colors.error,
                          width: 0.6,
                        ),
                      ),
                      child: Text('${s.name} ${s.range}',
                          style: AppType.text.labelSmall?.copyWith(
                            color: s.isAuspicious ? colors.tertiary : colors.error,
                          )),
                    ),
                ],
              ),
            ],
          ],
        ),
      ),
    );
  }

  Widget _monthHeader() {
    return Row(
      children: <Widget>[
        IconButton(
          tooltip: 'पिछला माह',
          icon: const Icon(Icons.chevron_left),
          onPressed: () => _shiftMonth(-1),
        ),
        Expanded(
          child: Text(
            '${_month.month}/${_month.year}',
            textAlign: TextAlign.center,
            style: AppType.text.titleSmall,
          ),
        ),
        IconButton(
          tooltip: 'अगला माह',
          icon: const Icon(Icons.chevron_right),
          onPressed: () => _shiftMonth(1),
        ),
      ],
    );
  }

  Widget _dayTile(_DayRow row) {
    final ColorScheme colors = Theme.of(context).colorScheme;
    final bool selected = row.day.year == _selected.year &&
        row.day.month == _selected.month &&
        row.day.day == _selected.day;
    final bool today = row.day.year == DateTime.now().year &&
        row.day.month == DateTime.now().month &&
        row.day.day == DateTime.now().day;

    return ListTile(
      dense: true,
      selected: selected,
      selectedTileColor: colors.primary.withValues(alpha: 0.08),
      onTap: () => _select(row.day),
      leading: CircleAvatar(
        radius: 15,
        backgroundColor: today
            ? colors.primary
            : colors.surfaceContainerHighest.withValues(alpha: 0.7),
        child: Text(
          '${row.day.day}',
          style: AppType.text.labelMedium?.copyWith(
            color: today ? colors.onPrimary : colors.onSurface,
          ),
        ),
      ),
      title: Text(row.tithi, style: AppType.text.bodySmall),
      subtitle: Text(
        '${row.vaar} · ${row.nakshatra}',
        style: AppType.text.labelSmall?.copyWith(color: colors.onSurfaceVariant),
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

  Widget _slotRow(String label, MuhurtaSlot slot, int tone) {
    final ColorScheme colors = Theme.of(context).colorScheme;
    final Color color = switch (tone) {
      3 => colors.error,
      1 => colors.tertiary,
      _ => colors.onSurface,
    };
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: 3),
      child: Row(
        children: <Widget>[
          Expanded(
            child: Text(label,
                style: AppType.text.bodySmall?.copyWith(color: colors.onSurfaceVariant)),
          ),
          Text(slot.range, style: AppType.text.titleSmall?.copyWith(color: color)),
        ],
      ),
    );
  }
}

class _DayRow {
  const _DayRow({
    required this.day,
    required this.tithi,
    required this.nakshatra,
    required this.vaar,
  });

  final DateTime day;
  final String tithi;
  final String nakshatra;
  final String vaar;
}
