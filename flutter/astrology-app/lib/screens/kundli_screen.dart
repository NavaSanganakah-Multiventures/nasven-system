import 'package:flutter/material.dart';
import 'package:flutter_svg/flutter_svg.dart';

import '../api/astrology_api.dart';
import '../models/birth_details.dart';
import '../theme/app_theme.dart';
import '../widgets/birth_details_form.dart';
import 'paya_rashi_screen.dart';

/// Kundli: birth details -> North/South SVG chart + color-coded ग्रह स्पष्ट table.
/// Both tabs are the same data the website shows (same backend calls).
class KundliScreen extends StatefulWidget {
  const KundliScreen({super.key});

  @override
  State<KundliScreen> createState() => _KundliScreenState();
}

class _KundliScreenState extends State<KundliScreen> {
  bool _busy = false;
  bool _switchingChart = false;
  int _styleReqId = 0;
  String? _error;
  BirthDetails? _birth;
  String? _svg;
  Map<String, dynamic>? _astro;
  String _style = 'north';

  Future<void> _calculate(BirthDetails birth) async {
    _styleReqId++;
    setState(() {
      _busy = true;
      _switchingChart = false;
      _error = null;
    });
    try {
      final results = await Future.wait([
        AstrologyApi.fetchChartSvg(birth, style: _style),
        AstrologyApi.calculateAstro(birth),
      ]);
      if (!mounted) return;
      setState(() {
        _birth = birth;
        _svg = results[0] as String;
        _astro = results[1] as Map<String, dynamic>;
      });
    } catch (e) {
      if (mounted) setState(() => _error = e.toString());
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  /// Fetches only the SVG when switching North/South so astro data isn't recomputed.
  /// Commits `_style` only alongside the returned SVG so failures never mislabel it.
  Future<void> _switchStyle(String nextStyle) async {
    if (nextStyle == _style && !_switchingChart) return;
    final int reqId = ++_styleReqId;
    final birth = _birth;
    if (birth == null) {
      setState(() {
        _style = nextStyle;
        _error = null;
      });
      return;
    }
    setState(() {
      _switchingChart = true;
      _error = null;
    });
    try {
      final svg = await AstrologyApi.fetchChartSvg(birth, style: nextStyle);
      if (!mounted || reqId != _styleReqId) return;
      setState(() {
        _svg = svg;
        _style = nextStyle;
      });
    } catch (e) {
      if (!mounted || reqId != _styleReqId) return;
      setState(() => _error = e.toString());
    } finally {
      if (mounted && reqId == _styleReqId) {
        setState(() => _switchingChart = false);
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    final hasResult = _svg != null && _astro != null;
    return Scaffold(
      appBar: AppBar(title: const Text('कुंडली')),
      body: SafeArea(
        child: ListView(
          padding: const EdgeInsets.all(16),
          children: [
            Card(
              child: Padding(
                padding: const EdgeInsets.all(16),
                child: BirthDetailsForm(onSubmitted: _calculate),
              ),
            ),
            if (_busy)
              const Padding(
                padding: EdgeInsets.all(28),
                child: Center(child: CircularProgressIndicator(strokeWidth: 2)),
              ),
            if (_error != null)
              Container(
                margin: const EdgeInsets.only(top: 12),
                padding: const EdgeInsets.all(12),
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
            if (hasResult && !_busy) ...[
              const SizedBox(height: 16),
              SegmentedButton<String>(
                segments: const [
                  ButtonSegment(
                    value: 'north',
                    label: Text('उत्तर भारतीय'),
                    icon: Icon(Icons.diamond_outlined, size: 16),
                  ),
                  ButtonSegment(
                    value: 'south',
                    label: Text('दक्षिण भारतीय'),
                    icon: Icon(Icons.grid_on_outlined, size: 16),
                  ),
                ],
                selected: {_style},
                showSelectedIcon: false,
                style: ButtonStyle(
                  backgroundColor: WidgetStateProperty.resolveWith((states) =>
                      states.contains(WidgetState.selected)
                          ? AppColors.amberTint
                          : AppColors.surfaceRaised),
                  foregroundColor: WidgetStateProperty.resolveWith((states) =>
                      states.contains(WidgetState.selected)
                          ? AppColors.amberSoft
                          : AppColors.textSecondary),
                  side: WidgetStateProperty.resolveWith((states) => BorderSide(
                      color: states.contains(WidgetState.selected)
                          ? AppColors.amber
                          : AppColors.border)),
                ),
                onSelectionChanged: (sel) => _switchStyle(sel.first),
              ),
              const SizedBox(height: 12),
              Card(
                color: AppColors.chartPaper,
                clipBehavior: Clip.antiAlias,
                shape: RoundedRectangleBorder(
                  borderRadius: BorderRadius.circular(20),
                  side: BorderSide(color: AppColors.amber.withValues(alpha: 0.45), width: 1.2),
                ),
                child: Padding(
                  padding: const EdgeInsets.all(10),
                  child: AspectRatio(
                    aspectRatio: 1,
                    child: _switchingChart
                        ? const Center(
                            child: CircularProgressIndicator(
                              strokeWidth: 2,
                              color: AppColors.amberDeep,
                            ),
                          )
                        : SvgPicture.string(_svg!, fit: BoxFit.contain),
                  ),
                ),
              ),
              const SizedBox(height: 14),
              _PlanetsTable(astro: _astro!),
              const SizedBox(height: 14),
              FilledButton.icon(
                icon: const Icon(Icons.fact_check_outlined, size: 18),
                label: const Text('पाया / राशि विवरण देखें'),
                onPressed: () => Navigator.of(context).push(
                  MaterialPageRoute<void>(
                    builder: (_) => PayaRashiScreen(
                      initialBirth: _birth,
                      initialAstro: _astro,
                    ),
                  ),
                ),
              ),
            ],
          ],
        ),
      ),
    );
  }
}

class _PlanetsTable extends StatelessWidget {
  const _PlanetsTable({required this.astro});

  final Map<String, dynamic> astro;

  static const _order = [
    'lagna', 'sun', 'moon', 'mars', 'mercury',
    'jupiter', 'venus', 'saturn', 'rahu', 'ketu',
  ];

  static const _grahaColors = <String, Color>{
    'lagna': AppColors.amber,
    'sun': AppColors.sun,
    'moon': AppColors.moon,
    'mars': AppColors.mars,
    'mercury': AppColors.mercury,
    'jupiter': AppColors.jupiter,
    'venus': AppColors.venus,
    'saturn': AppColors.saturn,
    'rahu': AppColors.rahu,
    'ketu': AppColors.ketu,
  };

  @override
  Widget build(BuildContext context) {
    final planets = (astro['planets'] as Map<String, dynamic>?) ?? {};
    final ayanamsa = (astro['ayanamsa'] as Map<String, dynamic>?) ?? const {};
    final rows = [
      for (final key in _order)
        if (planets[key] is Map<String, dynamic>)
          (key, planets[key] as Map<String, dynamic>),
    ];

    return Card(
      child: Padding(
        padding: const EdgeInsets.all(14),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Row(
              children: [
                const Icon(Icons.table_chart_outlined, size: 18, color: AppColors.amber),
                const SizedBox(width: 6),
                const Expanded(
                  child: Text(
                    'ग्रह स्पष्ट',
                    style: TextStyle(fontWeight: FontWeight.w800, fontSize: 15),
                  ),
                ),
                Container(
                  padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
                  decoration: BoxDecoration(
                    color: AppColors.amberTint,
                    borderRadius: BorderRadius.circular(999),
                  ),
                  child: Text(
                    'अयनांश ${((ayanamsa['value'] as num?) ?? 0).toStringAsFixed(2)}°',
                    style: const TextStyle(
                      fontSize: 11,
                      fontWeight: FontWeight.w700,
                      color: AppColors.amberSoft,
                    ),
                  ),
                ),
              ],
            ),
            const SizedBox(height: 12),
            const Padding(
              padding: EdgeInsets.symmetric(horizontal: 8, vertical: 4),
              child: Row(
                children: [
                  Expanded(
                    flex: 3,
                    child: Text('ग्रह', style: TextStyle(fontSize: 11.5, color: AppColors.textSecondary)),
                  ),
                  Expanded(
                    flex: 2,
                    child: Text('राशि', style: TextStyle(fontSize: 11.5, color: AppColors.textSecondary)),
                  ),
                  Expanded(
                    flex: 3,
                    child: Text('नक्षत्र', style: TextStyle(fontSize: 11.5, color: AppColors.textSecondary)),
                  ),
                  Expanded(
                    flex: 2,
                    child: Text(
                      'भाव',
                      textAlign: TextAlign.right,
                      style: TextStyle(fontSize: 11.5, color: AppColors.textSecondary),
                    ),
                  ),
                ],
              ),
            ),
            const Divider(height: 8),
            for (var i = 0; i < rows.length; i++)
              _PlanetRow(
                row: rows[i].$2,
                accent: _grahaColors[rows[i].$1] ?? AppColors.amber,
                striped: i.isOdd,
              ),
          ],
        ),
      ),
    );
  }
}

class _PlanetRow extends StatelessWidget {
  const _PlanetRow({
    required this.row,
    required this.accent,
    required this.striped,
  });

  final Map<String, dynamic> row;
  final Color accent;
  final bool striped;

  @override
  Widget build(BuildContext context) {
    final retro = row['isRetrograde'] == true;
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 8),
      decoration: BoxDecoration(
        color: striped ? AppColors.surfaceRaised.withValues(alpha: 0.55) : Colors.transparent,
        borderRadius: BorderRadius.circular(10),
      ),
      child: Row(
        children: [
          Expanded(
            flex: 3,
            child: Row(
              children: [
                Container(
                  width: 8,
                  height: 8,
                  decoration: BoxDecoration(color: accent, shape: BoxShape.circle),
                ),
                const SizedBox(width: 6),
                Flexible(
                  child: Text(
                    '${row['name'] ?? ''}',
                    overflow: TextOverflow.ellipsis,
                    style: const TextStyle(fontWeight: FontWeight.w700, fontSize: 13),
                  ),
                ),
                if (retro) ...[
                  const SizedBox(width: 4),
                  Container(
                    padding: const EdgeInsets.symmetric(horizontal: 4, vertical: 1),
                    decoration: BoxDecoration(
                      color: AppColors.dangerTint,
                      borderRadius: BorderRadius.circular(4),
                    ),
                    child: const Text(
                      'व',
                      style: TextStyle(fontSize: 9.5, fontWeight: FontWeight.w700, color: AppColors.danger),
                    ),
                  ),
                ],
              ],
            ),
          ),
          Expanded(
            flex: 2,
            child: Text('${row['rashiName'] ?? ''}', style: const TextStyle(fontSize: 12.5)),
          ),
          Expanded(
            flex: 3,
            child: Text(
              '${row['nakshatraName'] ?? ''}',
              overflow: TextOverflow.ellipsis,
              style: const TextStyle(fontSize: 12.5, color: AppColors.amberSoft),
            ),
          ),
          Expanded(
            flex: 2,
            child: Text(
              'भाव ${row['bhav'] ?? '-'}',
              textAlign: TextAlign.right,
              style: const TextStyle(fontSize: 12.5, color: AppColors.textSecondary),
            ),
          ),
        ],
      ),
    );
  }
}
