// Preview, Print, PDF Share & HTML Save screen for Ashtakoota Gun Milan report.
// Rule 12 compliant (< 250 lines).

import 'dart:async';

import 'package:flutter/material.dart';

import '../data/app_database.dart';
import '../data/client.dart';
import '../engine/chart_calculator.dart';
import '../engine/gun_milan.dart';
import '../report/match_report_generator.dart';
import '../report/platform_printer.dart';
import '../report/report_actions.dart';
import '../report/report_file_name.dart';
import '../report/report_fonts.dart';
import '../widgets/report_web_preview.dart';

class MatchReportPreviewScreen extends StatefulWidget {
  const MatchReportPreviewScreen({
    super.key,
    required this.boy,
    required this.girl,
    required this.boyChart,
    required this.girlChart,
    required this.result,
    this.panchadha = '',
  });

  final Client boy;
  final Client girl;
  final ChartPayload boyChart;
  final ChartPayload girlChart;
  final GunMilanResult result;
  final String panchadha;

  @override
  State<MatchReportPreviewScreen> createState() =>
      _MatchReportPreviewScreenState();
}

class _MatchReportPreviewScreenState extends State<MatchReportPreviewScreen> {
  bool _loading = true;
  bool _busy = false;
  String? _error;
  String? _html;

  @override
  void initState() {
    super.initState();
    unawaited(_generate());
  }

  Future<void> _generate() async {
    setState(() {
      _loading = true;
      _error = null;
    });
    try {
      AstrologerProfile? profile;
      try {
        profile = await AppDatabase.instance.loadProfile();
      } catch (_) {
        profile = null;
      }
      final String fontFaceCss = await loadBundledReportFontCss();
      final String html = MatchReportGenerator.generateHtml(
        boy: widget.boy,
        girl: widget.girl,
        boyChart: widget.boyChart,
        girlChart: widget.girlChart,
        result: widget.result,
        profile: profile,
        panchadha: widget.panchadha,
        fontFaceCss: fontFaceCss,
      );
      if (mounted) setState(() => _html = html);
    } catch (error) {
      if (mounted) setState(() => _error = 'मिलान रिपोर्ट नहीं बन सकी: $error');
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  String get _fileBase => ReportFileName.build(
        clientName: '${widget.boy.name}_${widget.girl.name}_Milan',
        on: DateTime.now(),
      );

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
        final String? html = _html;
        if (html == null) return;
        final bool printed = await PlatformPrinter.printHtml(html, title: _fileBase);
        if (!printed && mounted) await _saveHtmlFallback(html);
      });

  Future<void> _saveHtmlFallback(String html) async {
    try {
      final String path =
          await PlatformPrinter.saveHtmlToFile(html: html, filename: _fileBase);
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
        final String? html = _html;
        if (html == null) return;
        final bool shared =
            await PlatformPrinter.sharePdf(html: html, filename: _fileBase);
        if (!mounted) return;
        if (!shared) {
          ScaffoldMessenger.of(context).showSnackBar(
            const SnackBar(content: Text('PDF नहीं बन सका — दोबारा प्रयास करें')),
          );
        }
      });

  Future<void> _handleSaveHtml() => _run(() async {
        final String? html = _html;
        if (html == null) return;
        try {
          final String path = await PlatformPrinter.saveHtmlToFile(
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
      appBar: AppBar(title: const Text('गुण मिलान रिपोर्ट')),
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
                  children: <Widget>[
                    ReportActions(
                      onPrint: _handlePrint,
                      onSharePdf: _handleSharePdf,
                      onSaveHtml: _handleSaveHtml,
                      enabled: !_busy,
                    ),
                    const SizedBox(height: 16),
                    if (_html != null)
                      Card(
                        elevation: 0,
                        clipBehavior: Clip.antiAlias,
                        shape: RoundedRectangleBorder(
                          borderRadius: BorderRadius.circular(12),
                          side: BorderSide(
                            color: Theme.of(context).colorScheme.outline,
                          ),
                        ),
                        child: ReportWebPreview(html: _html!),
                      ),
                  ],
                ),
    );
  }
}
