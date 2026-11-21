import 'dart:io';
import 'package:pdf/pdf.dart';
import 'package:pdf/widgets.dart' as pw;

const fontPath = '/usr/share/fonts/truetype/noto/NotoSansDevanagari-Regular.ttf';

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
  final font = pw.Font.ttf(File(fontPath).readAsBytesSync().buffer.asByteData());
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
                pw.Text('पं. उदाहरण ज्योतिषी', style: pw.TextStyle(font: font, fontSize: 16)),
                pw.Text('ग्राम सुथलिया, ज़िला राजगढ़ (म.प्र.) · 98xxxxxxxx',
                    style: pw.TextStyle(font: font, fontSize: 9)),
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
          pw.Text('Powered by NASVEN', style: pw.TextStyle(font: font, fontSize: 8)),
        ],
      ),
    ),
  );
  final bytes = await doc.save();
  File('/scratch/work/pdfspike/out.pdf').writeAsBytesSync(bytes);
  stdout.writeln('written ${bytes.length} bytes');
}
