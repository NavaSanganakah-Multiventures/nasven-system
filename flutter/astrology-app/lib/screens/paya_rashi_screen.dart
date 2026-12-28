import 'package:flutter/material.dart';

import '../api/astrology_api.dart';
import '../models/birth_details.dart';
import '../models/paya_calculator.dart';
import '../theme/app_theme.dart';
import '../widgets/birth_details_form.dart';

/// Paya / Rashi advanced details page (online counterpart of the offline
/// app's dosha info page): rashi, nakshatra, pada, paya, gandmool, mangal
/// dosha and kaal sarp for one birth moment.
///
/// Data comes from POST /astrology/astro (same call the kundli screen
/// already makes); pada, paya, gandmool, mangal and kaal sarp are derived
/// locally by [PayaRashiCalculator] so the page also works when opened
/// with a pre-fetched astro response from the kundli screen.
class PayaRashiScreen extends StatefulWidget {
  const PayaRashiScreen({super.key, this.initialBirth, this.initialAstro});

  /// Birth details already entered on the kundli screen (optional).
  final BirthDetails? initialBirth;

  /// Already-fetched /astrology/astro response (optional).
  final Map<String, dynamic>? initialAstro;

  @override
  State<PayaRashiScreen> createState() => _PayaRashiScreenState();
}

class _PayaRashiScreenState extends State<PayaRashiScreen> {
  bool _busy = false;
  String? _error;
  BirthDetails? _birth;
  Map<String, dynamic>? _astro;

  @override
  void initState() {
    super.initState();
    _birth = widget.initialBirth;
    _astro = widget.initialAstro;
  }

  Future<void> _calculate(BirthDetails birth) async {
    setState(() {
      _busy = true;
      _error = null;
    });
    try {
      final astro = await AstrologyApi.calculateAstro(birth);
      setState(() {
        _birth = birth;
        _astro = astro;
      });
    } catch (e) {
      setState(() => _error = e.toString());
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  Map<String, dynamic>? _planet(String key) {
    final planets = _astro?['planets'];
    if (planets is! Map<String, dynamic>) return null;
    final row = planets[key];
    return row is Map<String, dynamic> ? row : null;
  }

  int? _rashiOf(Map<String, dynamic>? planet) =>
      (planet?['rashi'] as num?)?.toInt();

  double? _lonOf(Map<String, dynamic>? planet) =>
      (planet?['nirayana'] as num?)?.toDouble();

  String _nameOf(Map<String, dynamic>? planet) =>
      (planet?['rashiName'] as String?) ?? '—';

  @override
  Widget build(BuildContext context) {
    final moon = _planet('moon');
    final lagna = _planet('lagna');
    final sun = _planet('sun');
    final marsRashi = _rashiOf(_planet('mars'));
    final moonNakshatra = (moon?['nakshatra'] as num?)?.toInt();
    final moonLon = _lonOf(moon);
    final pada =
        (moonLon == null) ? null : PayaRashiCalculator.padaFromLongitude(moonLon);
    final paya = moonNakshatra == null
        ? '—'
        : PayaRashiCalculator.payaForNakshatra(moonNakshatra);
    final gandmool = moonNakshatra == null
        ? null
        : PayaRashiCalculator.isGandmool(moonNakshatra);
    final mangal = PayaRashiCalculator.mangal(
      lagnaRashi: _rashiOf(lagna),
      moonRashi: _rashiOf(moon),
      marsRashi: marsRashi,
    );
    final longitudes = <String, double>{};
    for (final key in const [
      'sun', 'moon', 'mars', 'mercury', 'jupiter', 'venus', 'saturn',
      'rahu', 'ketu',
    ]) {
      final lon = _lonOf(_planet(key));
      if (lon != null) longitudes[key] = lon;
    }
    final kaalSarp = PayaRashiCalculator.kaalSarp(longitudes);

    return Scaffold(
      appBar: AppBar(title: const Text('पाया / राशि विवरण')),
      body: SafeArea(
        child: ListView(
          padding: const EdgeInsets.fromLTRB(16, 8, 16, 24),
          children: [
            Container(
              padding: const EdgeInsets.all(18),
              decoration: BoxDecoration(
                gradient: const LinearGradient(
                  colors: [Color(0xFF131D33), Color(0xFF0B1120)],
                  begin: Alignment.topLeft,
                  end: Alignment.bottomRight,
                ),
                borderRadius: BorderRadius.circular(20),
                border: Border.all(color: AppColors.amber.withValues(alpha: 0.35)),
              ),
              child: Row(
                children: [
                  Container(
                    width: 48,
                    height: 48,
                    decoration: BoxDecoration(
                      color: AppColors.amberTint,
                      borderRadius: BorderRadius.circular(14),
                    ),
                    child: const Icon(
                      Icons.diamond_outlined,
                      color: AppColors.amber,
                      size: 26,
                    ),
                  ),
                  const SizedBox(width: 14),
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        const Text(
                          'जन्म राशि (चन्द्र)',
                          style: TextStyle(fontSize: 12, color: AppColors.textSecondary),
                        ),
                        const SizedBox(height: 2),
                        Text(
                          moon == null ? 'पाया / राशि' : '${_nameOf(moon)} राशि',
                          style: const TextStyle(
                            fontSize: 22,
                            fontWeight: FontWeight.w900,
                            color: AppColors.amber,
                          ),
                        ),
                        if (moon != null) ...[
                          const SizedBox(height: 2),
                          Text(
                            '${moon['nakshatraName'] ?? '—'} नक्षत्र • पाया: $paya',
                            style: const TextStyle(
                                fontSize: 12, color: AppColors.textSecondary),
                          ),
                        ],
                      ],
                    ),
                  ),
                ],
              ),
            ),
            const SizedBox(height: 14),
            Card(
              child: Padding(
                padding: const EdgeInsets.all(16),
                child: BirthDetailsForm(onSubmitted: _calculate),
              ),
            ),
            if (_busy)
              const Padding(
                padding: EdgeInsets.all(24),
                child: Center(child: CircularProgressIndicator(strokeWidth: 2)),
              ),
            if (_error != null)
              Container(
                margin: const EdgeInsets.only(top: 12),
                padding: const EdgeInsets.all(14),
                decoration: BoxDecoration(
                  color: AppColors.dangerTint,
                  borderRadius: BorderRadius.circular(14),
                  border: Border.all(color: AppColors.danger.withValues(alpha: 0.45)),
                ),
                child: Row(
                  children: [
                    const Icon(Icons.error_outline, color: AppColors.danger, size: 18),
                    const SizedBox(width: 8),
                    Expanded(
                      child: Text(
                        _error!,
                        style: const TextStyle(color: AppColors.danger, fontSize: 12.5),
                      ),
                    ),
                  ],
                ),
              ),
            if (_astro != null && !_busy) ...[
              const SizedBox(height: 16),
              Wrap(
                spacing: 8,
                runSpacing: 8,
                children: [
                  _summaryChip('पाया', paya),
                  _summaryChip(
                    'गांडमूल',
                    gandmool == null ? '—' : (gandmool ? 'हाँ' : 'नहीं'),
                    alert: gandmool == true,
                  ),
                  _summaryChip(
                    'मंगल दोष',
                    mangal == null
                        ? 'अधूरा'
                        : (mangal.isDosha ? 'संभावित' : 'नहीं'),
                    alert: mangal?.isDosha == true,
                  ),
                  _summaryChip(
                    'काल सर्प',
                    !kaalSarp.isDataComplete
                        ? 'अधूरा'
                        : (kaalSarp.isPossible ? 'संभावित' : 'नहीं'),
                    alert: kaalSarp.isDataComplete && kaalSarp.isPossible,
                  ),
                ],
              ),
              const SizedBox(height: 16),
              _sectionTitle('मूल जन्म विवरण'),
              _infoCard([
                _Row('नाम', _birth?.name ?? '—'),
                _Row('जन्म तिथि', _birth?.date ?? '—'),
                _Row('जन्म समय', _birth?.time ?? '—'),
                _Row('जन्म स्थान', _birth?.city.nameHindi ?? '—'),
              ]),
              const SizedBox(height: 16),
              _sectionTitle('राशि / नक्षत्र / पद'),
              _infoCard([
                _Row('लग्न राशि', _nameOf(lagna)),
                _Row('लग्न राशि स्वामी',
                    PayaRashiCalculator.rashiLordHindi(_rashiOf(lagna) ?? 0)),
                _Row('चन्द्र राशि', _nameOf(moon)),
                _Row('चन्द्र राशि स्वामी',
                    PayaRashiCalculator.rashiLordHindi(_rashiOf(moon) ?? 0)),
                _Row('सूर्य राशि', _nameOf(sun)),
                _Row(
                  'जन्म नक्षत्र (चन्द्र)',
                  moon == null
                      ? '—'
                      : '${moon['nakshatraName'] ?? '—'} (नं. ${moon['nakshatra'] ?? '-'})',
                ),
                _Row('चरण (पद)', pada == null ? '—' : '$pada'),
                _Row('नक्षत्र स्वामी',
                    (moon?['nakshatra_swami'] as String?) ?? '—'),
              ]),
              _note(
                'राशि = चन्द्र जिस राशि में हो (जन्म राशि)। नक्षत्र/पद = चन्द्र नक्षत्र और उसका चरण।',
                muted: true,
              ),
              const SizedBox(height: 16),
              _sectionTitle('पाया / मूल (गांडमूल)'),
              _infoCard([
                _Row('नक्षत्र पाया', paya),
                _Row(
                  'गांडमूल',
                  gandmool == null
                      ? '—'
                      : (gandmool ? 'हाँ (गांडमूल)' : 'नहीं'),
                ),
              ]),
              if (moon != null && paya != '—')
                _note('${moon['nakshatraName'] ?? ''} नक्षत्र का पाया: $paya।'),
              if (moon != null && gandmool != null)
                _note(gandmool
                    ? 'चन्द्र नक्षत्र ${moon['nakshatraName'] ?? ''} गांडमूल श्रेणी में आता है (चरण ${pada ?? '-'})। विचार हेतु विद्वान से परामर्श करें।'
                    : 'चन्द्र नक्षत्र ${moon['nakshatraName'] ?? ''} गांडमूल श्रेणी में नहीं है।'),
              _note(
                'गांडमूल नक्षत्र (सामान्य): अश्विनी, आश्लेषा, मघा, ज्येष्ठा, मूल, रेवती।',
                muted: true,
              ),
              const SizedBox(height: 16),
              _sectionTitle('मंगल दोष'),
              _infoCard([
                _Row(
                  'मंगल दोष (कुल)',
                  mangal == null
                      ? 'ग्रह स्थिति अधूरी'
                      : (mangal.isDosha
                          ? 'संभावित'
                          : 'नहीं (मूल नियम अनुसार)'),
                ),
                _Row('लग्न से मंगल भाव',
                    mangal?.lagnaHouse.toString() ?? '—'),
                _Row('लग्न से मंगल दोष',
                    mangal == null ? '—' : (mangal.fromLagna ? 'हाँ' : 'नहीं')),
                _Row('चन्द्र से मंगल भाव',
                    mangal?.moonHouse.toString() ?? '—'),
                _Row('चन्द्र से मंगल दोष',
                    mangal == null ? '—' : (mangal.fromMoon ? 'हाँ' : 'नहीं')),
              ]),
              _note(
                'नियम (सामान्य): लग्न/चन्द्र से 1, 2, 4, 7, 8, 12वें भाव में मंगल होने पर मांगलिक योग माना जाता है। अंतिम निर्णय पूर्ण कुंडली देखकर करें।',
              ),
              const SizedBox(height: 16),
              _sectionTitle('काल सर्प दोष'),
              _infoCard([
                _Row(
                  'काल सर्प (मूल नियम)',
                  !kaalSarp.isDataComplete
                      ? 'ग्रह स्थिति अधूरी'
                      : (kaalSarp.isPossible ? 'संभावित' : 'नहीं'),
                ),
              ]),
              _note(kaalSarp.isDataComplete
                  ? 'मूल नियम: यदि सभी सात मुख्य ग्रह सूर्य, चन्द्र, मंगल, बुध, गुरु, शुक्र, शनि राहु और केतु के एक ही ओर आ जाएँ तो काल सर्प योग बनता है। इसके प्रकार/फल के लिए पूर्ण कुंडली देखें।'
                  : 'ग्रह स्थिति उपलब्ध नहीं है, इसलिए निष्कर्ष अधूरा है।'),
              const SizedBox(height: 16),
              _note(
                'नोट: यह जानकारी गणना/शैक्षणिक सहायता हेतु है। दोष का अंतिम निर्णय योग्य विद्वान द्वारा पूर्ण कुंडली देखकर करें।',
                muted: true,
              ),
            ],
          ],
        ),
      ),
    );
  }

  Widget _sectionTitle(String text) => Padding(
        padding: const EdgeInsets.only(bottom: 8),
        child: Row(
          children: [
            Container(
              width: 4,
              height: 16,
              decoration: BoxDecoration(
                color: AppColors.amber,
                borderRadius: BorderRadius.circular(2),
              ),
            ),
            const SizedBox(width: 8),
            Text(
              text,
              style: const TextStyle(fontWeight: FontWeight.w800, fontSize: 16),
            ),
          ],
        ),
      );

  Widget _summaryChip(String label, String value, {bool alert = false}) =>
      Container(
        padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 8),
        decoration: BoxDecoration(
          color: alert ? AppColors.dangerTint : AppColors.surfaceRaised,
          borderRadius: BorderRadius.circular(999),
          border: Border.all(
            color: alert
                ? AppColors.danger.withValues(alpha: 0.5)
                : AppColors.border,
          ),
        ),
        child: Row(
          mainAxisSize: MainAxisSize.min,
          children: [
            Text(
              '$label: ',
              style: const TextStyle(fontSize: 12, color: AppColors.textSecondary),
            ),
            Text(
              value,
              style: TextStyle(
                fontSize: 12,
                fontWeight: FontWeight.w800,
                color: alert ? AppColors.danger : AppColors.amberSoft,
              ),
            ),
          ],
        ),
      );

  Widget _infoCard(List<_Row> rows) => Card(
        child: Padding(
          padding: const EdgeInsets.all(14),
          child: Column(
            children: [
              for (final row in rows)
                Padding(
                  padding: const EdgeInsets.symmetric(vertical: 5),
                  child: Row(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Expanded(
                        flex: 4,
                        child: Text(row.label,
                            style: const TextStyle(
                                fontSize: 13, color: AppColors.textSecondary)),
                      ),
                      const SizedBox(width: 8),
                      Expanded(
                        flex: 5,
                        child: Text(row.value,
                            style: const TextStyle(
                                fontSize: 13, fontWeight: FontWeight.w600)),
                      ),
                    ],
                  ),
                ),
            ],
          ),
        ),
      );

  Widget _note(String text, {bool muted = false}) => Padding(
        padding: const EdgeInsets.only(top: 8),
        child: Container(
          width: double.infinity,
          padding: const EdgeInsets.all(12),
          decoration: BoxDecoration(
            color: AppColors.surfaceRaised,
            borderRadius: BorderRadius.circular(11),
            border: Border.all(color: AppColors.border),
          ),
          child: Text(
            text,
            style: TextStyle(
              fontSize: 13,
              height: 1.5,
              color: muted ? AppColors.textSecondary : AppColors.textPrimary,
            ),
          ),
        ),
      );
}

class _Row {
  const _Row(this.label, this.value);
  final String label;
  final String value;
}
