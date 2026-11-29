// City picker — search the bundled directory and fill place, coordinates and
// time zone in one tap.

import 'dart:async';

import 'package:flutter/material.dart';

import '../data/city.dart';
import '../theme/design_tokens.dart';

Future<City?> showCityPicker(BuildContext context) {
  return showModalBottomSheet<City>(
    context: context,
    isScrollControlled: true,
    useSafeArea: true,
    builder: (_) => const _CityPickerSheet(),
  );
}

class _CityPickerSheet extends StatefulWidget {
  const _CityPickerSheet();

  @override
  State<_CityPickerSheet> createState() => _CityPickerSheetState();
}

class _CityPickerSheetState extends State<_CityPickerSheet> {
  final TextEditingController _controller = TextEditingController();
  List<City> _results = <City>[];
  bool _loading = true;
  Timer? _debounce;

  @override
  void initState() {
    super.initState();
    _run('');
  }

  @override
  void dispose() {
    _debounce?.cancel();
    _controller.dispose();
    super.dispose();
  }

  Future<void> _run(String query) async {
    final List<City> results = await CityRepository.instance.search(query);
    if (!mounted) return;
    setState(() {
      _results = results;
      _loading = false;
    });
  }

  void _onChanged(String value) {
    _debounce?.cancel();
    _debounce = Timer(const Duration(milliseconds: 180), () => _run(value));
  }

  @override
  Widget build(BuildContext context) {
    final ColorScheme colors = Theme.of(context).colorScheme;

    return Padding(
      padding: EdgeInsets.only(bottom: MediaQuery.of(context).viewInsets.bottom),
      child: SizedBox(
        height: MediaQuery.of(context).size.height * 0.82,
        child: Column(
          children: <Widget>[
            Padding(
              padding: const EdgeInsets.fromLTRB(AppSpace.md, 0, AppSpace.md, AppSpace.sm),
              child: Row(
                children: <Widget>[
                  Expanded(child: Text('जन्म स्थान चुनें', style: AppType.text.titleLarge)),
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
                controller: _controller,
                decoration: InputDecoration(
                  hintText: 'शहर खोजें — जैसे उज्जैन, मुंबई, London',
                  prefixIcon: const Icon(Icons.search),
                  suffixIcon: _controller.text.isEmpty
                      ? null
                      : IconButton(
                          icon: const Icon(Icons.close),
                          onPressed: () {
                            _controller.clear();
                            _run('');
                            setState(() {});
                          },
                        ),
                ),
                onChanged: (String value) {
                  setState(() {});
                  _onChanged(value);
                },
              ),
            ),
            const SizedBox(height: AppSpace.xs),
            Expanded(
              child: _loading
                  ? const Center(child: CircularProgressIndicator())
                  : _results.isEmpty
                      ? Center(
                          child: Padding(
                            padding: const EdgeInsets.all(AppSpace.xxl),
                            child: Text(
                              'कोई शहर नहीं मिला।\nनाम अंग्रेज़ी में या हिंदी में लिखकर देखें।',
                              textAlign: TextAlign.center,
                              style: AppType.text.bodySmall
                                  ?.copyWith(color: colors.onSurfaceVariant),
                            ),
                          ),
                        )
                      : ListView.separated(
                          itemCount: _results.length,
                          separatorBuilder: (_, __) => const Divider(height: 1),
                          itemBuilder: (context, index) {
                            final City c = _results[index];
                            return ListTile(
                              leading: Icon(
                                c.isIndia ? Icons.location_city : Icons.public,
                                color: c.isIndia ? colors.primary : colors.onSurfaceVariant,
                              ),
                              title: Text(c.displayName),
                              subtitle: Text(
                                '${c.subtitle} · ${c.tzLabel}',
                                maxLines: 1,
                                overflow: TextOverflow.ellipsis,
                              ),
                              trailing: Text(
                                '${c.latitude.toStringAsFixed(2)}, ${c.longitude.toStringAsFixed(2)}',
                                style: AppType.text.labelSmall
                                    ?.copyWith(color: colors.onSurfaceVariant),
                              ),
                              onTap: () => Navigator.of(context).pop(c),
                            );
                          },
                        ),
            ),
            Padding(
              padding:
                  const EdgeInsets.fromLTRB(AppSpace.md, AppSpace.xs, AppSpace.md, AppSpace.sm),
              child: Text(
                '${_results.length} परिणाम · भारत के 7,000+ और विश्व के 29,000+ शहर',
                style: AppType.text.labelSmall?.copyWith(color: colors.onSurfaceVariant),
              ),
            ),
          ],
        ),
      ),
    );
  }
}
