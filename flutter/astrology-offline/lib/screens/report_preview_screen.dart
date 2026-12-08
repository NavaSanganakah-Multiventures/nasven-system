// Report Preview and Printing screen for NASVEN Jyotish Offline.
// Rule 12 & Rule 17 compliant.

import 'dart:convert';

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import '../data/app_database.dart';
import '../data/client.dart';
import '../engine/chart_calculator.dart';
import '../engine/dasha.dart';
import '../engine/panchang.dart';
import '../report/platform_printer.dart';
import '../report/report_actions.dart';
import '../report/report_file_name.dart';
import '../report/report_generator.dart';
import '../theme/design_tokens.dart';
import '../widgets/report_web_preview.dart';

class ReportPreviewScreen extends StatefulWidget {
  const ReportPreviewScreen({super.key, required this.client});

  final Client client;

  @override
  State<ReportPreviewScreen> createState() => _ReportPreviewScreenState();
}

class _ReportPreviewScreenState extends State<ReportPreviewScreen> {
  bool _loading = true;
  bool _busy = false;
  String? _error;
  String? _html;
  AstrologerProfile? _profile;
  ChartPayload? _chart;
  PanchangDetail? _panchang;
  DashaTreeResult? _dasha;

  @override
  void initState() {
    super.initState();
    _generate();
  }

  Future<void> _generate() async {
    setState(() {
      _loading = true;
      _error = null;
    });
    try {
      final prof = await AppDatabase.instance.loadProfile();
      final DateTime? utc = widget.client.tryToUtcDateTime();
      if (utc == null) {
        if (mounted) {
          setState(() {
            _error =
                'जन्म तिथि या समय अमान्य है — कृपया जातक का विवरण सुधारें।';
          });
        }
        return;
      }
      final chart = ChartCalculator.computeChart(
        type: ChartType.d1,
        utcTime: utc,
        latitude: widget.client.lat,
        longitude: widget.client.lon,
      );
      final panchang = PanchangEngine.calculatePanchang(
        utcTime: utc,
        latitude: widget.client.lat,
        longitude: widget.client.lon,
        tzOffsetHours: widget.client.tzOffset,
      );
      final moonLon = chart.planets['moon']?.nirayanaLon ?? 0.0;
      final dasha = DashaEngine.calculateVimshottari(
        birthDateUtc: utc,
        moonNirayanaLon: moonLon,
      );

      final String fontFaceCss = await _loadFontFaceCss();
      final html = ReportGenerator.generateHtml(
        client: widget.client,
        profile: prof,
        chart: chart,
        panchang: panchang,
        dasha: dasha,
        fontFaceCss: fontFaceCss,
      );

      if (mounted) {
        setState(() {
          _profile = prof;
          _chart = chart;
          _panchang = panchang;
          _dasha = dasha;
          _html = html;
        });
      }
    } catch (error) {
      if (mounted) {
        setState(() => _error = 'रिपोर्ट नहीं बन सकी: $error');
      }
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  /// One safe, Devanagari-aware base name for print, PDF share and HTML save.
  String get _fileBase =>
      ReportFileName.build(clientName: widget.client.name, on: DateTime.now());

  /// Bundled faces as base64 @font-face, so the preview (and the saved
  /// HTML file) renders in the app's own Rozha One/Hind typefaces — the
  /// same faces the native print adapter injects for the PDF. Any asset
  /// failure degrades to system fonts instead of breaking the report.
  Future<String> _loadFontFaceCss() async {
    const List<(String, String, int)> faces = <(String, String, int)>[
      ('Rozha One', 'assets/fonts/RozhaOne-Regular.ttf', 400),
      ('Hind', 'assets/fonts/Hind-Regular.ttf', 400),
      ('Hind', 'assets/fonts/Hind-Medium.ttf', 500),
      ('Hind', 'assets/fonts/Hind-SemiBold.ttf', 600),
    ];
    final StringBuffer sb = StringBuffer();
    try {
      for (final (String family, String path, int weight) in faces) {
        final ByteData bytes = await rootBundle.load(path);
        final String b64 = base64Encode(bytes.buffer.asUint8List());
        sb.writeln(
          "@font-face{font-family:'$family';"
          "src:url(data:font/ttf;base64,$b64) format('truetype');"
          "font-weight:$weight;font-style:normal;}",
        );
      }
    } catch (_) {
      return '';
    }
    return sb.toString();
  }

  /// Runs one output action at a time and always clears the busy flag, so a
  /// failed render cannot leave the buttons dead.
  Future<void> _run(Future<void> Function() action) async {
    if (_busy) return;
    setState(() => _busy = true);
    try {
      await action();
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  Future<void> _handlePrint() => _run(() async {
        final html = _html;
        if (html == null) return;
        final printed = await PlatformPrinter.printHtml(html, title: _fileBase);
        if (!printed && mounted) {
          await _saveHtmlFallback(html);
        }
      });

  Future<void> _saveHtmlFallback(String html) async {
    try {
      final path = await PlatformPrinter.saveHtmlToFile(
        html: html,
        filename: _fileBase,
      );
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text('प्रिंटर उपलब्ध नहीं है। HTML सहेजा गया: $path')),
      );
    } catch (error) {
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text('प्रिंट नहीं हो सका: $error')),
      );
    }
  }

  Future<void> _handleSharePdf() => _run(() async {
        final html = _html;
        if (html == null) return;
        final shared =
            await PlatformPrinter.sharePdf(html: html, filename: _fileBase);
        if (!mounted) return;
        if (!shared) {
          ScaffoldMessenger.of(context).showSnackBar(
            const SnackBar(content: Text('PDF नहीं बन सका — दोबारा प्रयास करें')),
          );
        }
      });

  Future<void> _handleSaveHtml() => _run(() async {
        final html = _html;
        if (html == null) return;
        try {
          final path = await PlatformPrinter.saveHtmlToFile(
            html: html,
            filename: _fileBase,
          );
          if (mounted) {
            ScaffoldMessenger.of(context).showSnackBar(
              SnackBar(content: Text('HTML रिपोर्ट सहेजी गई:\n$path')),
            );
          }
        } catch (error) {
          if (mounted) {
            ScaffoldMessenger.of(context).showSnackBar(
              SnackBar(content: Text('HTML सहेजी नहीं जा सकी: $error')),
            );
          }
        }
      });

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(
        title: const Text('कुण्डली रिपोर्ट (Report Preview)'),
      ),
      body: _loading
          ? const Center(child: CircularProgressIndicator())
          : _error != null
              ? Center(
                  child: Padding(
                    padding: const EdgeInsets.all(24),
                    child: Text(_error!, textAlign: TextAlign.center),
                  ),
                )
              : ListView(
                  padding: const EdgeInsets.all(16),
                  children: [
                    _buildHeaderCard(),
                    const SizedBox(height: 16),
                    _buildActionButtons(),
                    const SizedBox(height: 16),
                    _buildPreviewCard(),
                    const SizedBox(height: 16),
                    _buildPreviewDetails(),
                  ],
                ),
    );
  }

  Widget _buildHeaderCard() {
    return Card(
      elevation: 0,
      color: Theme.of(context).colorScheme.secondaryContainer.withAlpha(90),
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.circular(16),
        side: BorderSide(
            color: Theme.of(context).colorScheme.secondary.withAlpha(80)),
      ),
      child: Padding(
        padding: const EdgeInsets.all(16),
        child: Column(
          children: [
            Icon(Icons.picture_as_pdf_outlined,
                size: 48, color: Theme.of(context).colorScheme.primary),
            const SizedBox(height: 8),
            Text(
              '${widget.client.name} — A4 वैदिक कुण्डली',
              style: const TextStyle(fontSize: 18, fontWeight: FontWeight.bold),
            ),
            const SizedBox(height: 4),
            Text(
              '${_profile?.firmName ?? "वैदिक परामर्श केंद्र"} · ${_profile?.name ?? "ज्योतिषाचार्य"}',
              style: TextStyle(
                  fontSize: 13,
                  color: Theme.of(context).colorScheme.onSurfaceVariant),
            ),
          ],
        ),
      ),
    );
  }

  Widget _buildActionButtons() => ReportActions(
        onPrint: _handlePrint,
        onSharePdf: _handleSharePdf,
        onSaveHtml: _handleSaveHtml,
        enabled: !_busy,
      );

  /// The actual report HTML in a WebView — what the PDF will look like,
  /// instead of a text summary that never matched the printout.
  Widget _buildPreviewCard() {
    final String? html = _html;
    if (html == null) return const SizedBox.shrink();
    final ColorScheme colors = Theme.of(context).colorScheme;
    return Card(
      child: Padding(
        padding: const EdgeInsets.all(AppSpace.md),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: <Widget>[
            Text('प्रीव्यू — PDF ऐसा ही दिखेगा', style: AppType.text.titleSmall),
            const SizedBox(height: AppSpace.xs),
            Container(
              decoration: BoxDecoration(
                border: Border.all(color: colors.outlineVariant),
                borderRadius: BorderRadius.circular(12),
              ),
              child: ClipRRect(
                borderRadius: BorderRadius.circular(12),
                child: ReportWebPreview(html: html),
              ),
            ),
          ],
        ),
      ),
    );
  }

  Widget _buildPreviewDetails() {
    final chart = _chart;
    final panchang = _panchang;
    if (chart == null || panchang == null) return const SizedBox.shrink();

    return Card(
      elevation: 0,
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.circular(12),
        side: BorderSide(color: Theme.of(context).colorScheme.outline),
      ),
      child: Padding(
        padding: const EdgeInsets.all(16),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            const Text('रिपोर्ट सामग्री सारांश',
                style: TextStyle(fontWeight: FontWeight.bold, fontSize: 15)),
            const Divider(height: 16),
            _infoRow('लग्न राशि:', chart.houses[1]?.rashiName ?? '—'),
            _infoRow('तिथि:', '${panchang.paksha} ${panchang.tithiName}'),
            _infoRow('वार:', panchang.vaarName),
            _infoRow('जन्म नक्षत्र:',
                '${panchang.nakshatraName} (चरण ${panchang.pada})'),
            _infoRow('सूर्योदय / सूर्यास्त:',
                '${panchang.sunriseTime} / ${panchang.sunsetTime}'),
            _infoRow('प्रारंभिक महादशा:', _dasha?.startingLord ?? '—'),
            _infoRow(
                'प्रारूप:', 'A4 Portrait · Embedded SVG Kundli · Clean Tables'),
          ],
        ),
      ),
    );
  }

  Widget _infoRow(String label, String value) {
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: 4),
      child: Row(
        mainAxisAlignment: MainAxisAlignment.spaceBetween,
        children: [
          Text(label,
              style: TextStyle(
                  color: Theme.of(context).colorScheme.onSurfaceVariant)),
          Text(value, style: const TextStyle(fontWeight: FontWeight.w600)),
        ],
      ),
    );
  }
}
