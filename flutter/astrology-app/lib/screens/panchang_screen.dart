import 'package:flutter/material.dart';

import '../api/astrology_api.dart';
import '../models/birth_details.dart';
import '../theme/app_theme.dart';

/// दैनिक पंचांग: city + date -> तिथि, वार, नक्षत्र, योग, करण + उदय/अस्त + चौघड़िया.
class PanchangScreen extends StatefulWidget {
  const PanchangScreen({super.key});

  @override
  State<PanchangScreen> createState() => _PanchangScreenState();
}

class _PanchangScreenState extends State<PanchangScreen> {
  City _city = kPopularCities.first;
  DateTime _date = DateTime.now();
  bool _busy = false;
  String? _error;
  Map<String, dynamic>? _result;
  Map<String, dynamic>? _choghadiya;

  Future<void> _calculate() async {
    setState(() {
      _busy = true;
      _error = null;
    });
    try {
      final results = await Future.wait([
        AstrologyApi.calculatePanchang(_date.year, _date.month, _date.day, _city),
        AstrologyApi.calculateChoghadiya(_date.year, _date.month, _date.day, _city),
      ]);
      if (!mounted) return;
      setState(() {
        _result = results[0];
        _choghadiya = results[1];
      });
    } catch (e) {
      if (mounted) setState(() => _error = e.toString());
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  Future<void> _pickCity() async {
    final selected = await showModalBottomSheet<City>(
      context: context,
      backgroundColor: AppColors.surface,
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(top: Radius.circular(20)),
      ),
      builder: (context) => SafeArea(
        child: ListView.builder(
          itemCount: kPopularCities.length,
          itemBuilder: (context, i) {
            final city = kPopularCities[i];
            return ListTile(
              title: Text(city.nameHindi),
              selected: city == _city,
              trailing: city == _city ? const Icon(Icons.check, color: AppColors.amber) : null,
              onTap: () => Navigator.pop(context, city),
            );
          },
        ),
      ),
    );
    if (selected != null && mounted) setState(() => _city = selected);
  }

  String? _fmtTime(dynamic iso) {
    if (iso is! String || iso.length < 19) return null;
    final dt = DateTime.tryParse(iso)?.toLocal();
    if (dt == null) return null;
    String two(int n) => n.toString().padLeft(2, '0');
    return '${two(dt.day)}/${two(dt.month)} ${two(dt.hour % 12 == 0 ? 12 : dt.hour % 12)}:${two(dt.minute)} ${dt.hour >= 12 ? 'PM' : 'AM'}';
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(title: const Text('दैनिक पंचांग')),
      body: SafeArea(
        child: ListView(
          padding: const EdgeInsets.fromLTRB(16, 8, 16, 24),
          children: [
            Card(
              child: Padding(
                padding: const EdgeInsets.all(16),
                child: Column(
                  children: [
                    Row(
                      children: [
                        Expanded(
                          child: OutlinedButton.icon(
                            icon: const Icon(Icons.calendar_today_outlined, size: 16),
                            label: Text('${_date.day}/${_date.month}/${_date.year}'),
                            onPressed: () async {
                              final picked = await showDatePicker(
                                context: context,
                                initialDate: _date,
                                firstDate: DateTime(1900),
                                lastDate: DateTime.now().add(const Duration(days: 365)),
                              );
                              if (picked != null && mounted) {
                                setState(() => _date = picked);
                              }
                            },
                          ),
                        ),
                        const SizedBox(width: 10),
                        Expanded(
                          child: OutlinedButton.icon(
                            icon: const Icon(Icons.location_on_outlined, size: 16),
                            label: Text(_city.nameHindi, overflow: TextOverflow.ellipsis),
                            onPressed: _pickCity,
                          ),
                        ),
                      ],
                    ),
                    const SizedBox(height: 14),
                    FilledButton(
                      onPressed: _busy ? null : _calculate,
                      child: _busy
                          ? const SizedBox(
                              height: 20,
                              width: 20,
                              child: CircularProgressIndicator(strokeWidth: 2, color: Colors.black),
                            )
                          : const Text('पंचांग देखें'),
                    ),
                  ],
                ),
              ),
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
            if (_result != null && !_busy) ..._resultCards(_result!),
            if (_choghadiya != null && !_busy) ...[
              const SizedBox(height: 12),
              const Text('चौघड़िया (दिन)', style: TextStyle(fontWeight: FontWeight.w800, fontSize: 14)),
              const SizedBox(height: 6),
              _ChoghadiyaChips(
                slots: (_choghadiya!['dayChoghadiya'] as List?) ?? const [],
              ),
              const SizedBox(height: 12),
              const Text('चौघड़िया (रात्रि)', style: TextStyle(fontWeight: FontWeight.w800, fontSize: 14)),
              const SizedBox(height: 6),
              _ChoghadiyaChips(
                slots: (_choghadiya!['nightChoghadiya'] as List?) ?? const [],
              ),
            ],
          ],
        ),
      ),
    );
  }

  List<Widget> _resultCards(Map<String, dynamic> r) {
    final tithi = (r['tithi'] as Map?) ?? const {};
    final nakshatra = (r['nakshatra'] as Map?) ?? const {};
    final yoga = (r['yoga'] as Map?) ?? const {};
    final karana = (r['karana'] as Map?) ?? const {};
    final vaar = (r['vaar'] as Map?) ?? const {};
    final timings = (r['dailyTiming'] as Map?) ?? const {};

    return [
      const SizedBox(height: 12),
      _limbCard(
        'तिथि',
        '${tithi['name'] ?? '—'} (${tithi['paksha'] ?? '—'})',
        'समाप्ति: ${_fmtTime(tithi['endTime']) ?? '—'}',
        Icons.brightness_2_outlined,
      ),
      _limbCard('वार', '${vaar['name'] ?? '—'}', '', Icons.today_outlined),
      _limbCard(
        'नक्षत्र',
        '${nakshatra['name'] ?? '—'} (${nakshatra['percentage'] ?? '—'})',
        'समाप्ति: ${_fmtTime(nakshatra['endTime']) ?? '—'}',
        Icons.auto_awesome,
      ),
      _limbCard(
        'योग',
        '${yoga['name'] ?? '—'}',
        'समाप्ति: ${_fmtTime(yoga['endTime']) ?? '—'}',
        Icons.hub_outlined,
      ),
      _limbCard(
        'करण',
        '${karana['name'] ?? '—'}',
        'समाप्ति: ${_fmtTime(karana['endTime']) ?? '—'}',
        Icons.timelapse,
      ),
      const SizedBox(height: 6),
      Card(
        child: Padding(
          padding: const EdgeInsets.all(14),
          child: Row(
            children: [
              Expanded(child: _timing('सूर्योदय', timings['sunrise'], Icons.wb_sunny_outlined)),
              Expanded(child: _timing('सूर्यास्त', timings['sunset'], Icons.wb_twilight_outlined)),
              Expanded(child: _timing('चंद्रोदय', timings['moonrise'], Icons.nights_stay_outlined)),
            ],
          ),
        ),
      ),
    ];
  }

  Widget _limbCard(String label, String value, String detail, IconData icon) {
    return Padding(
      padding: const EdgeInsets.only(bottom: 10),
      child: Card(
        child: Padding(
          padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 12),
          child: Row(
            children: [
              Container(
                width: 40,
                height: 40,
                decoration: BoxDecoration(
                  color: AppColors.amberTint,
                  borderRadius: BorderRadius.circular(12),
                ),
                child: Icon(icon, color: AppColors.amberSoft, size: 20),
              ),
              const SizedBox(width: 12),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(value, style: const TextStyle(fontWeight: FontWeight.w700, fontSize: 14)),
                    const SizedBox(height: 2),
                    Text(
                      detail.isEmpty ? label : '$label • $detail',
                      style: const TextStyle(fontSize: 12, color: AppColors.textSecondary),
                    ),
                  ],
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }

  Widget _timing(String label, dynamic iso, IconData icon) {
    return Column(
      mainAxisSize: MainAxisSize.min,
      children: [
        Icon(icon, size: 18, color: AppColors.amberSoft),
        const SizedBox(height: 4),
        Text(label, style: const TextStyle(fontSize: 11, color: AppColors.textSecondary)),
        const SizedBox(height: 2),
        Text(
          _fmtTime(iso) ?? '—',
          textAlign: TextAlign.center,
          style: const TextStyle(fontWeight: FontWeight.w700, fontSize: 11.5),
        ),
      ],
    );
  }
}

class _ChoghadiyaChips extends StatelessWidget {
  const _ChoghadiyaChips({required this._slots});

  final List<dynamic> _slots;

  @override
  Widget build(BuildContext context) {
    return Card(
      child: Padding(
        padding: const EdgeInsets.all(10),
        child: Wrap(
          spacing: 8,
          runSpacing: 8,
          children: [
            for (final raw in _slots)
              if (raw is Map<String, dynamic>) _slotChip(raw),
          ],
        ),
      ),
    );
  }

  Widget _slotChip(Map<String, dynamic> raw) {
    final isShubh = raw['shubh'] == true || raw['isShubh'] == true;
    final color = isShubh ? AppColors.success : AppColors.danger;
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 6),
      decoration: BoxDecoration(
        color: color.withValues(alpha: 0.14),
        borderRadius: BorderRadius.circular(10),
        border: Border.all(color: color.withValues(alpha: 0.45)),
      ),
      child: Text(
        '${raw['name'] ?? raw['label'] ?? ''} ${raw['startTime'] ?? ''}-${raw['endTime'] ?? ''}',
        style: TextStyle(fontSize: 11, fontWeight: FontWeight.w600, color: color),
      ),
    );
  }
}
