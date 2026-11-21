// Spike only — proves the Android WebView print pipeline shapes Devanagari.
//
// The report is HTML. The font is embedded as base64 inside the page, so the
// WebView needs no file access and no network. Printing goes through Android's
// own print adapter, which is the same Blink/Skia text stack that produced the
// committed evidence-chromium.pdf.
//
// Not part of the app build. Delete this folder to remove it.

import 'dart:convert';

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_inappwebview/flutter_inappwebview.dart';

void main() => runApp(const SpikeApp());

class SpikeApp extends StatelessWidget {
  const SpikeApp({super.key});

  @override
  Widget build(BuildContext context) {
    return const MaterialApp(home: ReportPreviewPage());
  }
}

class ReportPreviewPage extends StatefulWidget {
  const ReportPreviewPage({super.key});

  @override
  State<ReportPreviewPage> createState() => _ReportPreviewPageState();
}

class _ReportPreviewPageState extends State<ReportPreviewPage> {
  InAppWebViewController? _web;
  String? _html;
  String? _error;

  @override
  void initState() {
    super.initState();
    _buildHtml();
  }

  /// Injects both fonts into the template as base64.
  ///
  /// A `file://` reference does not survive printing on every Android version,
  /// so the fonts travel inside the document. Two faces are required: Noto Sans
  /// Devanagari has no Latin digits and no degree sign, and a platform fallback
  /// is not guaranteed on a device.
  Future<void> _buildHtml() async {
    try {
      final template =
          await rootBundle.loadString('assets/report/report_template.html');
      final devaB64 = await _assetB64(
        'assets/fonts/NotoSansDevanagari-Regular.ttf',
      );
      final latinB64 = await _assetB64('assets/fonts/NotoSans-Regular.ttf');
      if (!mounted) return;
      setState(() {
        _html = template
            .replaceAll('{{FONT_B64}}', devaB64)
            .replaceAll('{{FONT_LATIN_B64}}', latinB64);
      });
    } catch (e) {
      if (!mounted) return;
      setState(() => _error = 'template load failed: $e');
    }
  }

  /// Encodes only the loaded bytes, not the whole underlying buffer: an asset
  /// can arrive as a view into a larger buffer.
  Future<String> _assetB64(String path) async {
    final data = await rootBundle.load(path);
    return base64Encode(
      data.buffer.asUint8List(data.offsetInBytes, data.lengthInBytes),
    );
  }

  Future<void> _print() async {
    final controller = _web;
    if (controller == null) return;
    // printCurrentPage opens Android's print dialog: Save as PDF or a printer.
    await controller.printCurrentPage();
  }

  @override
  Widget build(BuildContext context) {
    final html = _html;
    return Scaffold(
      appBar: AppBar(
        title: const Text('Report spike'),
        actions: [
          IconButton(
            onPressed: html == null ? null : _print,
            icon: const Icon(Icons.print),
            tooltip: 'Print / Save as PDF',
          ),
        ],
      ),
      body: _error != null
          ? Center(child: Text(_error!))
          : html == null
              ? const Center(child: CircularProgressIndicator())
              : InAppWebView(
                  initialData: InAppWebViewInitialData(
                    data: html,
                    mimeType: 'text/html',
                    encoding: 'utf-8',
                  ),
                  onWebViewCreated: (c) => _web = c,
                ),
    );
  }
}
