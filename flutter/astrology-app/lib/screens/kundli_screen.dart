import 'package:flutter/material.dart';
import 'package:flutter_svg/flutter_svg.dart';

import '../api/astrology_api.dart';
import '../models/birth_details.dart';
import '../theme/app_theme.dart';
import '../widgets/birth_details_form.dart';
import 'paya_rashi_screen.dart';

/// Kundli: birth details -> North/South SVG chart + ग्रह स्पष्ट table.
/// Both tabs are the same data the website shows (same backend calls).
class KundliScreen extends StatefulWidget {
  const KundliScreen({super.key});

  @override
  State<KundliScreen> createState() => _KundliScreenState();
}

class _KundliScreenState extends State<KundliScreen> {
  bool _busy = false;
  String? _error;
  BirthDetails? _birth;
  String? _svg;
  Map<String, dynamic>? _astro;
  String _style = 'north';

  Future<void> _calculate(BirthDetails birth) async {
    setState(() {
      _busy = true;
      _error = null;
    });
    try {
      final results = await Future.wait([
        AstrologyApi.fetchChartSvg(birth, style: _style),
        AstrologyApi.calculateAstro(birth),
      ]);
      setState(() {
        _birth = birth;
        _svg = results[0] as String;
        _astro = results[1] as Map<String, dynamic>;
      });
    } catch (e) {
      setState(() => _error = e.toString());
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final hasResult = _svg != null;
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
                padding: EdgeInsets.all(24),
                child: Center(child: CircularProgressIndicator(strokeWidth: 2)),
              ),
            if (_error != null)
              Padding(
                padding: const EdgeInsets.all(12),
                child: Text(_error!,
                    style: const TextStyle(color: AppColors.danger)),
              ),
            if (hasResult && !_busy) ...[
              const SizedBox(height: 8),
              SegmentedButton<String>(
                segments: const [
                  ButtonSegment(value: 'north', label: Text('उत्तर भारतीय')),
                  ButtonSegment(value: 'south', label: Text('दक्षिण भारतीय')),
                ],
                selected: {_style},
                onSelectionChanged: (sel) {
                  setState(() => _style = sel.first);
                  if (_birth != null) _calculate(_birth!);
                },
              ),
              const SizedBox(height: 12),
              Card(
                color: const Color(0xFFFFFBEB),
                clipBehavior: Clip.antiAlias,
                child: Padding(
                  padding: const EdgeInsets.all(8),
                  child: AspectRatio(
                    aspectRatio: 1,
                    child: SvgPicture.string(
                      _svg!,
                      fit: BoxFit.contain,
                    ),
                  ),
                ),
              ),
              const SizedBox(height: 12),
              _PlanetsTable(astro: _astro!),
              const SizedBox(height: 12),
              SizedBox(
                width: double.infinity,
                child: FilledButton.icon(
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

  // Backend keys are lowercase ('lagna', 'sun', 'moon', ...); the previous
  // capitalized keys never matched, so this table always rendered empty.
  static const _order = [
    'lagna', 'sun', 'moon', 'mars', 'mercury',
    'jupiter', 'venus', 'saturn', 'rahu', 'ketu',
  ];

  @override
  Widget build(BuildContext context) {
    final planets = (astro['planets'] as Map<String, dynamic>?) ?? {};
    final ayanamsa = (astro['ayanamsa'] as Map<String, dynamic>?) ?? const {};

    return Card(
      child: Padding(
        padding: const EdgeInsets.all(14),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(
              'ग्रह स्पष्ट  •  अयनांश ${((ayanamsa['value'] as num?) ?? 0).toStringAsFixed(2)}°',
              style: const TextStyle(fontWeight: FontWeight.w800, fontSize: 14),
            ),
            const SizedBox(height: 10),
            for (final key in _order)
              if (planets[key] is Map<String, dynamic>)
                _PlanetRow(row: planets[key] as Map<String, dynamic>),
          ],
        ),
      ),
    );
  }
}

class _PlanetRow extends StatelessWidget {
  const _PlanetRow({required this.row});

  final Map<String, dynamic> row;

  @override
  Widget build(BuildContext context) {
    final retro = row['isRetrograde'] == true;
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: 5),
      child: Row(
        children: [
          Expanded(
            flex: 3,
            child: Text(
              '${row['name'] ?? ''}${retro ? ' (व)' : ''}',
              style: const TextStyle(fontWeight: FontWeight.w600, fontSize: 13),
            ),
          ),
          Expanded(
            flex: 2,
            child: Text('${row['rashiName'] ?? ''}',
                style: const TextStyle(fontSize: 13)),
          ),
          Expanded(
            flex: 3,
            child: Text(
              '${row['nakshatraName'] ?? ''}',
              style: const TextStyle(fontSize: 13, color: AppColors.amberSoft),
            ),
          ),
          Expanded(
            flex: 2,
            child: Text(
              'भाव ${row['bhav'] ?? '-'}',
              textAlign: TextAlign.right,
              style: const TextStyle(fontSize: 13, color: AppColors.textSecondary),
            ),
          ),
        ],
      ),
    );
  }
}
