// Divisional charts — pick a varga, see the chart, print all sixteen.

import 'package:flutter/material.dart';
import '../../engine/chart_calculator.dart';
import '../../engine/varga.dart';
import '../../report/platform_printer.dart';
import '../../report/report_actions.dart';
import '../../report/report_file_name.dart';
import '../../report/report_varga_all.dart';
import '../../theme/design_tokens.dart';
import '../../widgets/north_indian_chart.dart';

class VargaScreen extends StatefulWidget {
  const VargaScreen({super.key, required this.d1, required this.clientName});

  final ChartPayload d1;
  final String clientName;

  @override
  State<VargaScreen> createState() => _VargaScreenState();
}

class _VargaScreenState extends State<VargaScreen> {
  int _divisions = 9;
  bool _busy = false;

  /// Built once: sixteen charts plus base64 fonts are not cheap, and the
  /// all-varga document does not depend on the chip selection.
  late final Future<String> _html = _buildHtml();

  Future<String> _buildHtml() async => buildAllVargaReportHtml(
        d1: widget.d1,
        clientName: widget.clientName,
        fontFaceCss: await loadVargaFontCss(),
      );

  String get _fileBase =>
      '${ReportFileName.build(clientName: widget.clientName, on: DateTime.now())}_Varga';

  Future<void> _run(Future<void> Function() action) async {
    if (_busy) return;
    setState(() => _busy = true);
    try {
      await action();
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  void _toast(String message) {
    if (!mounted) return;
    ScaffoldMessenger.of(context)
        .showSnackBar(SnackBar(content: Text(message)));
  }

  Future<void> _handlePrint() => _run(() async {
        final html = await _html;
        final printed = await PlatformPrinter.printHtml(html, title: _fileBase);
        if (printed) return;
        try {
          final path =
              await PlatformPrinter.saveHtmlToFile(html: html, filename: _fileBase);
          _toast('प्रिंटर उपलब्ध नहीं है। HTML सहेजा गया: $path');
        } catch (error) {
          _toast('प्रिंट नहीं हो सका: $error');
        }
      });

  Future<void> _handleSharePdf() => _run(() async {
        final html = await _html;
        final shared =
            await PlatformPrinter.sharePdf(html: html, filename: _fileBase);
        if (!shared) _toast('PDF नहीं बन सका — दोबारा प्रयास करें');
      });

  Future<void> _handleSaveHtml() => _run(() async {
        final html = await _html;
        try {
          final path =
              await PlatformPrinter.saveHtmlToFile(html: html, filename: _fileBase);
          _toast('वर्ग रिपोर्ट सहेजी गई:\n$path');
        } catch (error) {
          _toast('HTML सहेजी नहीं जा सकी: $error');
        }
      });

  @override
  Widget build(BuildContext context) {
    final ColorScheme colors = Theme.of(context).colorScheme;
    final VargaInfo info = vargaList.firstWhere((VargaInfo v) => v.divisions == _divisions);
    final ChartPayload chart = VargaEngine.buildChart(widget.d1, _divisions);

    return Scaffold(
      appBar: AppBar(title: const Text('वर्ग कुण्डली')),
      body: ListView(
        padding: const EdgeInsets.fromLTRB(AppSpace.md, AppSpace.sm, AppSpace.md, AppSpace.xxl),
        children: <Widget>[
          Text(
            'राशि के 30° को ${_divisions == 1 ? 'एक' : '$_divisions'} भागों में बाँटकर बनी कुण्डली',
            style: AppType.text.bodySmall?.copyWith(color: colors.onSurfaceVariant),
          ),
          const SizedBox(height: AppSpace.sm),
          SingleChildScrollView(
            scrollDirection: Axis.horizontal,
            child: Row(
              children: <Widget>[
                for (final VargaInfo v in vargaList) ...<Widget>[
                  Padding(
                    padding: const EdgeInsets.only(right: AppSpace.xs),
                    child: ChoiceChip(
                      label: Text(v.nameHindi),
                      selected: v.divisions == _divisions,
                      onSelected: (_) => setState(() => _divisions = v.divisions),
                    ),
                  ),
                ],
              ],
            ),
          ),
          const SizedBox(height: AppSpace.md),
          Card(
            child: Padding(
              padding: const EdgeInsets.all(AppSpace.md),
              child: Column(
                children: <Widget>[
                  Text(info.nameHindi, style: AppType.text.titleSmall),
                  const SizedBox(height: AppSpace.sm),
                  RepaintBoundary(
                    child: FittedBox(
                      fit: BoxFit.scaleDown,
                      child: NorthIndianChart(chart: chart, size: 300),
                    ),
                  ),
                ],
              ),
            ),
          ),
          const SizedBox(height: AppSpace.md),
          Card(
            child: Column(
              children: <Widget>[
                for (final String id in <String>[
                  'lagna', 'sun', 'moon', 'mars', 'mercury', 'jupiter', 'venus', 'saturn', 'rahu', 'ketu',
                ])
                  if (chart.planets[id] != null)
                    ListTile(
                      dense: true,
                      title: Text(chart.planets[id]!.nameHindi),
                      trailing: Text(
                        '${chart.planets[id]!.rashiName} · ${chart.planets[id]!.formattedDegree}',
                        style: AppType.text.bodySmall,
                      ),
                    ),
              ],
            ),
          ),
          const SizedBox(height: AppSpace.md),
          Card(
            child: Padding(
              padding: const EdgeInsets.all(AppSpace.md),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: <Widget>[
                  Text('सभी 16 वर्ग — प्रिंट / PDF / शेयर',
                      style: AppType.text.titleSmall),
                  const SizedBox(height: AppSpace.xs),
                  Text(
                    'D1 से D60 तक हर वर्ग की अलग कुण्डली और ग्रह-स्थिति, एक ही दस्तावेज़ में।',
                    style: AppType.text.bodySmall
                        ?.copyWith(color: colors.onSurfaceVariant),
                  ),
                  const SizedBox(height: AppSpace.sm),
                  ReportActions(
                    onPrint: _handlePrint,
                    onSharePdf: _handleSharePdf,
                    onSaveHtml: _handleSaveHtml,
                    enabled: !_busy,
                  ),
                ],
              ),
            ),
          ),
        ],
      ),
    );
  }
}
