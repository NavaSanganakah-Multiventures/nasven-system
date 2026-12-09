// "आज" टैब — आज का पंचांग और आगामी जन्मदिन। CRM हटाने के बाद (v0.11)
// यहाँ बैठक/बकाया/दक्षिणा जैसी कोई व्यावसायिक बात नहीं है: सिर्फ़ ज्योतिष।
// जन्मदिन का नियम lib/data/today_summary.dart में है; पंचांग engine से आता है।

import 'package:flutter/material.dart';

import '../data/client.dart';
import '../data/client_repository.dart';
import '../data/today_summary.dart';
import '../engine/muhurta.dart';
import '../engine/panchang.dart';
import '../theme/app_theme.dart';
import '../theme/design_tokens.dart';
import '../data/city.dart';
import '../widgets/city_picker.dart';
import '../widgets/sun_arc.dart';
import '../widgets/today_tiles.dart';
import 'chart_screen.dart';
import 'client_form_screen.dart';
import 'eclipse_calendar_screen.dart';
import 'panchang_calendar_screen.dart';
import 'prashna_screen.dart';

const List<String> _weekdays = <String>[
  'सोमवार', 'मंगलवार', 'बुधवार', 'गुरुवार', 'शुक्रवार', 'शनिवार', 'रविवार',
];
const List<String> _months = <String>[
  'जनवरी', 'फ़रवरी', 'मार्च', 'अप्रैल', 'मई', 'जून',
  'जुलाई', 'अगस्त', 'सितंबर', 'अक्टूबर', 'नवंबर', 'दिसंबर',
];

class TodayScreen extends StatefulWidget {
  const TodayScreen({super.key, this.active = true});

  /// Shell बताता है कि यह टैब दिख रहा है या नहीं (LiveGochar वाला ढर्रा) —
  /// टैब पर लौटने पर सार ताज़ा होता है, पुरानी सूची नहीं दिखती।
  final bool active;

  @override
  State<TodayScreen> createState() => _TodayScreenState();
}

class _TodayScreenState extends State<TodayScreen>
    with WidgetsBindingObserver {
  final ClientRepository _clients = ClientRepository();

  TodaySummary? _summary;
  PanchangDetail? _panchang;

  /// Panchang at this very instant (अभी चल रही तिथि) — the day card shows
  /// the sunrise tithi, this shows what is running right now.
  PanchangDetail? _nowPanchang;
  MuhurtaResult? _muhurta;
  DateTime? _sunrise;
  DateTime? _sunset;
  bool _loading = true;
  String? _error;

  /// पंचांग का स्थान। तिथि/नक्षत्र पूरे भारत में लगभग एक से होते हैं;
  /// सूर्योदय आदि में मिनटों का अंतर आता है, इसलिए स्थान साथ लिखा है और
  /// पूरे विवरण के लिए पंचांग-टैब (अपने शहर सहित) खुलता है।
  double _lat = 23.1765; // उज्जैन (default; changeable below)
  double _lon = 75.7885;
  double _tz = 5.5;
  String _cityName = 'उज्जैन';

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addObserver(this);
    _load();
  }

  @override
  void dispose() {
    WidgetsBinding.instance.removeObserver(this);
    super.dispose();
  }

  /// A long background (overnight) leaves the "आज / अभी" card stale; reload
  /// without a spinner as soon as the app comes back on a new day.
  @override
  void didChangeAppLifecycleState(AppLifecycleState state) {
    if (state != AppLifecycleState.resumed) return;
    final TodaySummary? s = _summary;
    final DateTime now = _cityNow();
    final bool stale = s == null ||
        s.date.year != now.year ||
        s.date.month != now.month ||
        s.date.day != now.day;
    if (stale) _load(showSpinner: false);
  }

  @override
  void didUpdateWidget(covariant TodayScreen oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (widget.active && !oldWidget.active) _load(showSpinner: false);
  }

  Future<void> _load({bool showSpinner = true}) async {
    if (showSpinner && mounted) setState(() => _loading = true);
    try {
      final DateTime deviceNow = DateTime.now();
      final DateTime now = _cityNow();
      final List<Client> clients = await _clients.getClients();

      // दिन सूर्योदय से शुरू होता है — तत्व सूर्योदय के क्षण पर मापे जाते
      // हैं (पंचांग-कैलेंडर वाला ही नियम)।
      final PanchangDetail panchang = PanchangEngine.calculateForSunrise(
        localDate: DateTime(now.year, now.month, now.day),
        latitude: _lat,
        longitude: _lon,
        tzOffsetHours: _tz,
      );
      final MuhurtaResult? muhurta = _muhurtaFor(now, panchang);
      final PanchangDetail nowPanchang = PanchangEngine.calculatePanchang(
        utcTime: deviceNow.toUtc(),
        latitude: _lat,
        longitude: _lon,
        tzOffsetHours: _tz,
      );
      final DateTime? sunrise = _parse(now, panchang.sunriseTime);
      final DateTime? sunset = _parse(now, panchang.sunsetTime);

      final TodaySummary summary = TodaySummary.build(today: now, clients: clients);
      if (!mounted) return;
      setState(() {
        _summary = summary;
        _panchang = panchang;
        _nowPanchang = nowPanchang;
        _muhurta = muhurta;
        _sunrise = sunrise;
        _sunset = sunset;
        _error = null;
      });
    } catch (_) {
      if (mounted) setState(() => _error = 'आज का सार लोड नहीं हो पाया।');
    } finally {
      if (mounted) setState(() => _loading = false);
    }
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
    await _load(showSpinner: false);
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

  /// "Now" in the selected city's wall clock, as a local-flagged DateTime so
  /// it compares directly with the slot DateTimes built from that city's
  /// HH:MM strings — and the weekday is the city's, not the device's.
  DateTime _cityNow() {
    final DateTime wall = DateTime.now().toUtc().add(
          Duration(minutes: (_tz * 60).round()),
        );
    return DateTime(
      wall.year,
      wall.month,
      wall.day,
      wall.hour,
      wall.minute,
      wall.second,
    );
  }

  Future<void> _openChart(Client? client, {String? heroTag}) async {
    if (client == null) return;
    await Navigator.of(context).push(
      MaterialPageRoute<void>(
        builder: (_) => ChartScreen(client: client, heroTag: heroTag),
      ),
    );
    await _load(showSpinner: false);
  }

  @override
  Widget build(BuildContext context) {
    final TodaySummary? s = _summary;
    final DateTime day = s?.date ?? _cityNow();
    final String dateLine =
        '${_weekdays[day.weekday - 1]} · ${day.day} ${_months[day.month - 1]} ${day.year}';

    return Scaffold(
      body: RefreshIndicator(
        onRefresh: () => _load(showSpinner: false),
        child: ListView(
          physics: const AlwaysScrollableScrollPhysics(),
          padding: EdgeInsets.zero,
          children: <Widget>[
            HeroHeader(
              title: 'आज',
              subtitle: dateLine,
              trailing: IconButton(
                tooltip: 'ताज़ा करें',
                icon: const Icon(Icons.refresh, color: Colors.white),
                onPressed: () => _load(showSpinner: false),
              ),
            ),
            const SizedBox(height: AppSpace.md),
            if (_loading && s == null)
              const Padding(
                padding: EdgeInsets.only(top: AppSpace.xxl),
                child: Center(child: CircularProgressIndicator()),
              )
            else if (_error != null && s == null)
              _errorCard()
            else if (s != null)
              _content(s),
          ],
        ),
      ),
    );
  }

  Widget _errorCard() {
    return Padding(
      padding: AppSpace.screen,
      child: Card(
        child: Padding(
          padding: AppSpace.card,
          child: Column(
            children: <Widget>[
              Text(_error!, style: AppType.text.bodyMedium),
              const SizedBox(height: AppSpace.sm),
              FilledButton.icon(
                onPressed: () => _load(),
                icon: const Icon(Icons.refresh),
                label: const Text('पुनः प्रयास करें'),
              ),
            ],
          ),
        ),
      ),
    );
  }

  Widget _content(TodaySummary s) {
    return Padding(
      padding: const EdgeInsets.fromLTRB(AppSpace.md, 0, AppSpace.md, AppSpace.xxl),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: <Widget>[
          _panchangCard(),
          TodaySection(
            title: 'आगामी जन्मदिन (7 दिन) · इस माह ${s.monthBirthdayCount}',
            emptyText: s.upcomingBirthdays.isEmpty
                ? 'अगले 7 दिनों में किसी जातक का जन्मदिन नहीं है।'
                : null,
            children: <Widget>[
              for (final UpcomingBirthday b in s.upcomingBirthdays)
                TodayBirthdayTile(
                  birthday: b,
                  onTap: () => _openChart(
                    s.clientsById[b.clientId],
                    heroTag: 'jatak-avatar-today-${b.clientId}',
                  ),
                  heroTag: 'jatak-avatar-today-${b.clientId}',
                ),
            ],
          ),
          const SizedBox(height: AppSpace.xl),
          _quickActions(),
        ],
      ),
    );
  }

  Widget _panchangCard() {
    final PanchangDetail? p = _panchang;
    if (p == null) return const SizedBox.shrink();
    final ColorScheme colors = Theme.of(context).colorScheme;
    return Card(
      margin: EdgeInsets.zero,
      child: Padding(
        padding: AppSpace.card,
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: <Widget>[
            Row(
              children: <Widget>[
                Expanded(
                  child: Text('आज का पंचांग · $_cityName',
                      style: AppType.text.titleMedium),
                ),
                IconButton(
                  tooltip: 'शहर बदलें',
                  icon: const Icon(Icons.location_city_outlined, size: 20),
                  onPressed: _pickCity,
                ),
              ],
            ),
            const SizedBox(height: AppSpace.sm),
            _nowStrip(p),
            const SizedBox(height: AppSpace.sm),
            _row('तिथि', '${p.tithiName} (${p.paksha} पक्ष · ${p.tithiNumber})'),
            _row('नक्षत्र', '${p.nakshatraName} (पद ${p.pada})'),
            _row('योग', p.yogaName),
            _row('करण', p.karanaName),
            _row('सूर्योदय', p.sunriseTime),
            _row('सूर्यास्त', p.sunsetTime),
            _row('चन्द्रोदय', p.moonriseTime.isEmpty ? '—' : p.moonriseTime),
            _row('चन्द्रास्त', p.moonsetTime.isEmpty ? '—' : p.moonsetTime),
            _row('तिथि समाप्ति', p.tithiEndLabel.isEmpty ? '—' : p.tithiEndLabel),
            _row('नक्षत्र समाप्ति', p.nakshatraEndLabel.isEmpty ? '—' : p.nakshatraEndLabel),
            _row('राहु काल', _muhurta?.rahuKaal.range ?? '—'),
            if (_sunrise != null && _sunset != null) ...<Widget>[
              const SizedBox(height: AppSpace.sm),
              SizedBox(
                width: double.infinity,
                height: 56,
                child: SunArc(
                  sunrise: _sunrise!,
                  sunset: _sunset!,
                  now: _cityNow(),
                ),
              ),
            ],
            const SizedBox(height: AppSpace.xs),
            Text(
              'स्थान बदलकर पूरा पंचांग पंचांग-टैब में देखें।',
              style: AppType.text.bodySmall
                  ?.copyWith(color: colors.onSurfaceVariant),
            ),
          ],
        ),
      ),
    );
  }

  /// "अभी" strip: the tithi/nakshatra running right now (the card below
  /// shows the day's sunrise values), current choghadiya + hora, and how
  /// far the current tithi has run. Differs from the day card only while
  /// a tithi change lands later in the day — exactly the confusion this
  /// strip exists to prevent.
  Widget _nowStrip(PanchangDetail dayP) {
    final PanchangDetail? np = _nowPanchang;
    if (np == null) return const SizedBox.shrink();
    final ColorScheme colors = Theme.of(context).colorScheme;
    final DateTime now = _cityNow();
    String muhuratText = '';
    final MuhurtaResult? m = _muhurta;
    if (m != null) {
      String choghadiya = '';
      for (final MuhurtaSlot s in m.choghadiya) {
        if (!now.isBefore(s.start) && now.isBefore(s.end)) {
          choghadiya = s.name;
          break;
        }
      }
      String hora = '';
      for (final MuhurtaSlot s in m.hora) {
        if (!now.isBefore(s.start) && now.isBefore(s.end)) {
          hora = s.name;
          break;
        }
      }
      final List<String> parts = <String>[
        if (choghadiya.isNotEmpty) choghadiya,
        if (hora.isNotEmpty) '$hora होरा',
      ];
      if (parts.isNotEmpty) muhuratText = parts.join(' · ');
    }
    final bool changed = np.tithiIndex != dayP.tithiIndex;
    return Container(
      padding: const EdgeInsets.all(AppSpace.sm),
      decoration: BoxDecoration(
        color: colors.secondaryContainer.withValues(alpha: 0.55),
        borderRadius: AppRadius.chip,
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: <Widget>[
          Row(
            children: <Widget>[
              Icon(Icons.access_time, size: 16, color: colors.onSecondaryContainer),
              const SizedBox(width: AppSpace.xxs),
              Expanded(
                child: Text(
                  'अभी: ${np.paksha} ${np.tithiName} · ${np.nakshatraName}',
                  style: AppType.text.titleSmall
                      ?.copyWith(color: colors.onSecondaryContainer),
                ),
              ),
            ],
          ),
          const SizedBox(height: AppSpace.xxs),
          Text(
            changed
                ? 'दिन की तिथि (सूर्योदय) से आगे बढ़ी हुई${muhuratText.isEmpty ? '' : ' · $muhuratText'}'
                : (muhuratText.isEmpty ? 'दिन की तिथि ही चल रही है' : 'अभी का मुहूर्त: $muhuratText'),
            style: AppType.text.bodySmall
                ?.copyWith(color: colors.onSecondaryContainer.withValues(alpha: 0.8)),
          ),
          const SizedBox(height: AppSpace.xs),
          LinearProgressIndicator(
            value: (np.tithiProgressPercent / 100).clamp(0.0, 1.0),
            minHeight: 5,
            backgroundColor: colors.onSecondaryContainer.withValues(alpha: 0.15),
            color: colors.secondary,
          ),
          const SizedBox(height: AppSpace.xxs),
          Text(
            'तिथि ${np.tithiProgressPercent.toStringAsFixed(0)}% व्यतीत${np.tithiEndLabel.isEmpty ? '' : ' · समाप्ति ${np.tithiEndLabel}'}',
            style: AppType.text.bodySmall
                ?.copyWith(color: colors.onSecondaryContainer.withValues(alpha: 0.8)),
          ),
        ],
      ),
    );
  }

  Widget _row(String label, String value) {
    final ColorScheme colors = Theme.of(context).colorScheme;
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: 3),
      child: Row(
        mainAxisAlignment: MainAxisAlignment.spaceBetween,
        children: <Widget>[
          Text(label,
              style: AppType.text.bodyMedium
                  ?.copyWith(color: colors.onSurfaceVariant)),
          Text(value, style: AppType.text.bodyMedium),
        ],
      ),
    );
  }

  Widget _quickActions() {
    return Column(
      children: <Widget>[
        Row(
          children: <Widget>[
            Expanded(
              child: OutlinedButton.icon(
                onPressed: () async {
                  await Navigator.of(context).push(
                    MaterialPageRoute<void>(
                        builder: (_) => const PanchangCalendarScreen()),
                  );
                  await _load(showSpinner: false);
                },
                icon: const Icon(Icons.calendar_month_outlined),
                label: const Text('पंचांग कैलेंडर'),
              ),
            ),
            const SizedBox(width: AppSpace.sm),
            Expanded(
              child: FilledButton.icon(
                onPressed: () async {
                  final Client? saved = await Navigator.of(context).push<Client>(
                    MaterialPageRoute<Client>(
                        builder: (_) => const ClientFormScreen()),
                  );
                  if (saved != null) await _openChart(saved);
                },
                icon: const Icon(Icons.person_add_alt_1),
                label: const Text('नया जातक'),
              ),
            ),
          ],
        ),
        const SizedBox(height: AppSpace.xs),
        SizedBox(
          width: double.infinity,
          child: OutlinedButton.icon(
            onPressed: () => Navigator.of(context).push<void>(
              MaterialPageRoute<void>(
                builder: (_) => PrashnaScreen(
                  initialLatitude: _lat,
                  initialLongitude: _lon,
                  initialTzOffset: _tz,
                  initialPlaceName: _cityName,
                ),
              ),
            ),
            icon: const Icon(Icons.help_outline),
            label: const Text('प्रश्न कुण्डली (तात्कालिक)'),
          ),
        ),
        const SizedBox(height: AppSpace.xs),
        SizedBox(
          width: double.infinity,
          child: OutlinedButton.icon(
            onPressed: () => Navigator.of(context).push<void>(
              MaterialPageRoute<void>(
                builder: (_) => const EclipseCalendarScreen(),
              ),
            ),
            icon: const Icon(Icons.brightness_4_outlined),
            label: const Text('ग्रहण कैलेंडर'),
          ),
        ),
      ],
    );
  }
}
