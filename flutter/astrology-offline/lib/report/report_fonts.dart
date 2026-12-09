// Shared bundled @font-face loader for A4 HTML report previews.
// Embeds Rozha One and Hind as base64 so offline WebView previews match PDF.

import 'dart:convert';

import 'package:flutter/foundation.dart';
import 'package:flutter/services.dart';

Future<String> loadBundledReportFontCss() async {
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
  } on Object catch (e) {
    if (kDebugMode) {
      debugPrint('Failed to load bundled report fonts: $e');
    }
    return '';
  }
  return sb.toString();
}
