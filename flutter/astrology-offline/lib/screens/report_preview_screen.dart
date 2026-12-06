// Report Preview and Printing screen for NASVEN Jyotish Offline.
// Rule 12 & Rule 17 compliant.

import 'package:flutter/material.dart';
import '../data/app_database.dart';
import '../data/client.dart';
import '../engine/chart_calculator.dart';
import '../engine/dasha.dart';
import '../engine/panchang.dart';
import '../report/platform_printer.dart';
import '../report/report_actions.dart';
import '../report/report_file_name.dart';
import '../report/report_generator.dart';

class ReportPreviewScreen extends StatefulWidget {
  const ReportPreviewScreen({super.key, required this.client});

  final Client client;

  @override
  State<ReportPreviewScreen> createState() => _ReportPreviewScreenState();
}

class _ReportPreviewScreenState extends State<ReportPreviewScreen> {
  bool _loading = true;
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

      final html = ReportGenerator.generateHtml(
        client: widget.client,
        profile: prof,
        chart: chart,
        panchang: panchang,
        dasha: dasha,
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
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  /// One safe, Devanagari-aware base name for print, PDF share and HTML save.
  String get _fileBase =>
      ReportFileName.build(clientName: widget.client.name, on: DateTime.now());

  Future<void> _handlePrint() async {
    final html = _html;
    if (html == null) return;

    final printed = await PlatformPrinter.printHtml(html, title: _fileBase);

    if (!printed && mounted) {
      final path = await PlatformPrinter.saveHtmlToFile(
        html: html,
        filename: _fileBase,
      );
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(
            content: Text('प्रिंटर उपलब्ध नहीं है। HTML सहेजा गया: $path')),
      );
    }
  }

  Future<void> _handleSharePdf() async {
    final html = _html;
    if (html == null) return;

    final shared =
        await PlatformPrinter.sharePdf(html: html, filename: _fileBase);
    if (!mounted) return;
    if (!shared) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('PDF शेयर नहीं हो सका')),
      );
    }
  }

  Future<void> _handleSaveHtml() async {
    final html = _html;
    if (html == null) return;

    final path = await PlatformPrinter.saveHtmlToFile(
      html: html,
      filename: _fileBase,
    );
    if (mounted) {
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text('HTML रिपोर्ट सहेजी गई:\n$path')),
      );
    }
  }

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
                    _buildPreviewDetails(),
                  ],
                ),
    );
  }

  Widget _buildHeaderCard() {
    return Card(
      elevation: 0,
      color: const Color(0xFF8A6D3B).withAlpha(15),
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.circular(16),
        side: BorderSide(color: const Color(0xFF8A6D3B).withAlpha(40)),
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
      );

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
