import 'dart:io';

import 'package:pdf/pdf.dart';
import 'package:pdf/widgets.dart' as pw;

const _defaultFontPath =
    '/usr/share/fonts/truetype/noto/NotoSansDevanagari-Regular.ttf';

/// Override with `FONT_PATH=/path/to/font.ttf dart run bin/main.dart` on a
/// machine where the Noto Devanagari face lives somewhere else.
final fontPath = Platform.environment['FONT_PATH'] ?? _defaultFontPath;

/// Written beside the script by default, so a clean checkout can reproduce it.
const outDir = 'build';
const outFile = '$outDir/devanagari-spike.pdf';

final samples = <String>[
  'नवसंगणक ज्योतिष — कुंडली रिपोर्ट',
  'संयुक्ताक्षर: क्ष त्र ज्ञ श्र द्व द्ध क्त र्म',
  'मात्राएँ: कि की कु कू के कै को कौ कं कः',
  'शब्द: हिंदी, सूर्य, कुंडली, धर्म, कर्म, संस्कृत, श्री, विद्या, स्थिति, दृष्टि, प्रकृति',
  'तिथि: द्वितीया · नक्षत्र: रोहिणी · योग: वृद्धि · करण: गर',
  'सूर्य 28°49\' कन्या · चन्द्र 4°13\' धनु · मंगल 16°12\' कर्क',
  'ॐ गं गणपतये नमः · श्री सूर्याय नमः',
];

void main() async {
  final fontFile = File(fontPath);
  if (!fontFile.existsSync()) {
    stderr.writeln(
      'Font not found: $fontPath\n'
      'Install fonts-noto-devanagari, or pass FONT_PATH=/path/to/font.ttf',
    );
    exit(2);
  }
  final font = pw.Font.ttf(fontFile.readAsBytesSync().buffer.asByteData());
  final doc = pw.Document();
  doc.addPage(
    pw.Page(
      pageFormat: PdfPageFormat.a4,
      margin: const pw.EdgeInsets.all(28),
      build: (ctx) => pw.Column(
        crossAxisAlignment: pw.CrossAxisAlignment.start,
        children: [
          pw.Container(
            padding: const pw.EdgeInsets.all(8),
            decoration: pw.BoxDecoration(border: pw.Border.all(width: 0.8)),
            child: pw.Column(
              crossAxisAlignment: pw.CrossAxisAlignment.start,
              children: [
                pw.Text(
                  'पं. उदाहरण ज्योतिषी',
                  style: pw.TextStyle(font: font, fontSize: 16),
                ),
                pw.Text(
                  'ग्राम सुथलिया, ज़िला राजगढ़ (म.प्र.) · 98xxxxxxxx',
                  style: pw.TextStyle(font: font, fontSize: 9),
                ),
              ],
            ),
          ),
          pw.SizedBox(height: 12),
          for (final s in samples)
            pw.Padding(
              padding: const pw.EdgeInsets.only(bottom: 8),
              child: pw.Text(s, style: pw.TextStyle(font: font, fontSize: 12)),
            ),
          pw.Divider(),
          pw.Text(
            'Powered by NASVEN',
            style: pw.TextStyle(font: font, fontSize: 8),
          ),
        ],
      ),
    ),
  );
  final bytes = await doc.save();
  Directory(outDir).createSync(recursive: true);
  File(outFile).writeAsBytesSync(bytes);
  stdout.writeln('written $outFile (${bytes.length} bytes)');
}
