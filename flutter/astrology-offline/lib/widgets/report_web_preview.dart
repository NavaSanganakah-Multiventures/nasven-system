// Live preview of the exact report HTML (phase 5 follow-up).
//
// The preview screen used to show only a text summary, so the printed or
// shared PDF — different fonts, different layout — always looked like a
// separate document. This widget renders the very same HTML string the
// print/share path sends to the Android WebView print adapter, with the
// app's bundled fonts embedded, so what the astrologer sees is what the
// client receives.

import 'package:flutter/material.dart';
import 'package:webview_flutter/webview_flutter.dart';

class ReportWebPreview extends StatefulWidget {
  const ReportWebPreview({super.key, required this.html});

  final String html;

  @override
  State<ReportWebPreview> createState() => _ReportWebPreviewState();
}

class _ReportWebPreviewState extends State<ReportWebPreview> {
  late final WebViewController _controller = WebViewController()
    ..setJavaScriptMode(JavaScriptMode.disabled)
    ..setBackgroundColor(Colors.white)
    ..setNavigationDelegate(
      NavigationDelegate(
        onNavigationRequest: (NavigationRequest request) =>
            NavigationDecision.prevent,
      ),
    );

  @override
  void initState() {
    super.initState();
    _controller.loadHtmlString(widget.html);
  }

  @override
  void didUpdateWidget(covariant ReportWebPreview oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (oldWidget.html != widget.html) {
      _controller.loadHtmlString(widget.html);
    }
  }

  @override
  Widget build(BuildContext context) {
    return SizedBox(height: 460, child: WebViewWidget(controller: _controller));
  }
}
