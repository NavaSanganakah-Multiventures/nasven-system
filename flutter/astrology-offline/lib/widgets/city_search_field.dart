// Inline city search for the birth form.
//
// The field itself is the search box. Typing two letters expands a compact
// result list right below it — inside the form, so the keyboard never hides
// the suggestions — with state, time zone and coordinates. Choosing a row
// fills latitude, longitude and time zone. A second icon opens the full
// directory sheet for browsing.

import 'dart:async';

import 'package:flutter/material.dart';

import '../data/city.dart';
import '../theme/design_tokens.dart';

typedef CitySearch = Future<List<City>> Function(String query);

class CitySearchField extends StatefulWidget {
  const CitySearchField({
    super.key,
    required this.controller,
    required this.onSelected,
    this.onBrowse,
    this.validator,
    this.search,
  });

  final TextEditingController controller;
  final ValueChanged<City> onSelected;
  final VoidCallback? onBrowse;
  final String? Function(String?)? validator;

  /// Overridable for tests; defaults to the bundled directory.
  final CitySearch? search;

  @override
  State<CitySearchField> createState() => _CitySearchFieldState();
}

class _CitySearchFieldState extends State<CitySearchField> {
  final FocusNode _focus = FocusNode();
  Timer? _debounce;
  Timer? _close;
  List<City> _results = const <City>[];
  bool _open = false;
  bool _searching = false;
  bool _searched = false;
  int _request = 0;

  @override
  void initState() {
    super.initState();
    _focus.addListener(_onFocusChanged);
  }

  @override
  void dispose() {
    _debounce?.cancel();
    _close?.cancel();
    _focus.dispose();
    super.dispose();
  }

  void _onFocusChanged() {
    _close?.cancel();
    if (_focus.hasFocus) {
      setState(() => _open = true);
      _run(widget.controller.text);
    } else {
      // Let a tap on a result land before the list disappears.
      _close = Timer(const Duration(milliseconds: 180), () {
        if (mounted && !_focus.hasFocus) {
          setState(() => _open = false);
        }
      });
    }
  }

  void _onChanged(String value) {
    setState(() => _open = true);
    _debounce?.cancel();
    _debounce = Timer(const Duration(milliseconds: 180), () => _run(value));
  }

  Future<void> _run(String query) async {
    final int token = ++_request;
    final String q = query.trim();
    if (q.length == 1) {
      setState(() {
        _results = const <City>[];
        _searching = false;
        _searched = false;
      });
      return;
    }
    setState(() => _searching = true);
    final CitySearch search = widget.search ??
        (String value) => CityRepository.instance.search(value, limit: 6);
    final List<City> results = await search(q);
    if (!mounted || token != _request) return;
    setState(() {
      _results = results;
      _searching = false;
      _searched = true;
    });
  }

  void _choose(City city) {
    _close?.cancel();
    widget.controller.text = city.placeLabel;
    widget.controller.selection =
        TextSelection.collapsed(offset: widget.controller.text.length);
    setState(() {
      _open = false;
      _results = const <City>[];
    });
    _focus.unfocus();
    widget.onSelected(city);
  }

  @override
  Widget build(BuildContext context) {
    final ColorScheme colors = Theme.of(context).colorScheme;

    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: <Widget>[
        TextFormField(
          controller: widget.controller,
          focusNode: _focus,
          validator: widget.validator,
          textInputAction: TextInputAction.search,
          decoration: InputDecoration(
            labelText: 'जन्म स्थान *',
            hintText: 'शहर लिखें — राजकोट, उज्जैन, मुंबई',
            prefixIcon: const Icon(Icons.search),
            suffixIcon: Row(
              mainAxisSize: MainAxisSize.min,
              children: <Widget>[
                if (widget.controller.text.isNotEmpty)
                  IconButton(
                    tooltip: 'साफ़ करें',
                    visualDensity: VisualDensity.compact,
                    icon: const Icon(Icons.close, size: 20),
                    onPressed: () {
                      widget.controller.clear();
                      setState(() {
                        _results = const <City>[];
                        _searched = false;
                      });
                      _run('');
                    },
                  ),
                if (widget.onBrowse != null)
                  IconButton(
                    tooltip: 'पूरी शहर सूची',
                    visualDensity: VisualDensity.compact,
                    icon: const Icon(Icons.travel_explore, size: 20),
                    onPressed: widget.onBrowse,
                  ),
              ],
            ),
          ),
          onChanged: _onChanged,
          onFieldSubmitted: (_) {
            if (_results.isNotEmpty) _choose(_results.first);
          },
        ),
        if (_open) _panel(colors),
      ],
    );
  }

  Widget _panel(ColorScheme colors) {
    if (_searching) {
      return const Padding(
        padding: EdgeInsets.only(top: AppSpace.xs),
        child: LinearProgressIndicator(minHeight: 2),
      );
    }
    if (_results.isEmpty) {
      if (!_searched) return const SizedBox.shrink();
      return Padding(
        padding: const EdgeInsets.only(top: AppSpace.xs),
        child: Row(
          children: <Widget>[
            Icon(Icons.info_outline, size: 16, color: colors.onSurfaceVariant),
            const SizedBox(width: AppSpace.xs),
            Expanded(
              child: Text(
                'कोई शहर नहीं मिला। नाम अंग्रेज़ी में लिखें या पूरी सूची खोलें।',
                style: AppType.text.labelSmall
                    ?.copyWith(color: colors.onSurfaceVariant),
              ),
            ),
          ],
        ),
      );
    }

    return Container(
      margin: const EdgeInsets.only(top: AppSpace.xs),
      decoration: BoxDecoration(
        color: colors.surface,
        borderRadius: BorderRadius.circular(AppRadius.md),
        border: Border.all(color: colors.outlineVariant),
      ),
      clipBehavior: Clip.antiAlias,
      child: Column(
        children: <Widget>[
          for (int i = 0; i < _results.length; i++) ...<Widget>[
            if (i > 0) const Divider(height: 1),
            _tile(_results[i], colors),
          ],
        ],
      ),
    );
  }

  Widget _tile(City city, ColorScheme colors) {
    return InkWell(
      onTap: () => _choose(city),
      child: Padding(
        padding: const EdgeInsets.symmetric(
            horizontal: AppSpace.sm, vertical: AppSpace.xs),
        child: Row(
          children: <Widget>[
            Icon(
              city.isIndia ? Icons.location_city : Icons.public,
              size: 20,
              color: city.isIndia ? colors.primary : colors.onSurfaceVariant,
            ),
            const SizedBox(width: AppSpace.sm),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: <Widget>[
                  Text(
                    city.displayName,
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                    style: AppType.text.bodyMedium,
                  ),
                  Text(
                    '${city.subtitle} · ${city.tzLabel} · '
                    '${city.latitude.toStringAsFixed(2)}, '
                    '${city.longitude.toStringAsFixed(2)}',
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                    style: AppType.text.labelSmall
                        ?.copyWith(color: colors.onSurfaceVariant),
                  ),
                ],
              ),
            ),
          ],
        ),
      ),
    );
  }
}
