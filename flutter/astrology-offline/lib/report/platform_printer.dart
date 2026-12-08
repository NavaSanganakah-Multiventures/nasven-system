// Native Android Print & Local File Saver bridge for NASVEN Jyotish.
// 100% offline. Zero third-party network plugins.

import 'dart:io';
import 'package:flutter/services.dart';
import 'package:path/path.dart' as p;
import 'package:path_provider/path_provider.dart';

class PlatformPrinter {
  const PlatformPrinter._();

  static const _channel = MethodChannel('com.nasven.jyotish/print');

  /// Removes @font-face blocks before the HTML crosses the platform
  /// channel (embedded base64 fonts would risk the ~1MB Binder limit).
  /// The Kotlin side re-injects the same faces from APK assets as
  /// `file:///android_asset/` URLs, so the printed PDF keeps the app's
  /// typography without inlining megabytes of base64 into the document.
  static String _stripEmbeddedFonts(String html) =>
      html.replaceAll(RegExp(r'@font-face\{[^}]*\}'), '');

  /// Invokes Android native PrintManager to print or "Save as PDF".
  static Future<bool> printHtml(String html, {String title = 'NASVEN_Kundali'}) async {
    try {
      final success = await _channel.invokeMethod<bool>('printHtml', {
        'html': _stripEmbeddedFonts(html),
        'title': title,
      });
      return success ?? false;
    } on MissingPluginException {
      // Non-Android platforms / tests fall back gracefully
      return false;
    } catch (_) {
      return false;
    }
  }

  /// Renders the report to a PDF with the system WebView print adapter and
  /// opens the Android share sheet (WhatsApp, mail, files).
  ///
  /// PDF is produced by the platform renderer, not by a Dart PDF library:
  /// Devanagari shaping is exactly what a pure-Dart PDF writer gets wrong
  /// (spike PR #212).
  static Future<bool> sharePdf({
    required String html,
    required String filename,
  }) async {
    try {
      final shared = await _channel.invokeMethod<bool>('sharePdf', {
        'html': _stripEmbeddedFonts(html),
        'filename': filename,
      });
      return shared ?? false;
    } on MissingPluginException {
      // Non-Android platforms / tests: nothing to share with.
      return false;
    } catch (_) {
      return false;
    }
  }

  /// Saves the HTML report to local documents directory for offline viewing.
  static Future<String> saveHtmlToFile({
    required String html,
    required String filename,
  }) async {
    final dir = await getApplicationDocumentsDirectory();
    final reportsDir = Directory(p.join(dir.path, 'reports'));
    if (!await reportsDir.exists()) {
      await reportsDir.create(recursive: true);
    }

    // Preserve Unicode (Devanagari names must survive) and only strip what a
    // file system or a share sheet cannot carry.
    final safeName = filename.replaceAll(RegExp(r'[\\/:*?"<>|\x00-\x1F]'), '_');
    final base = safeName.toLowerCase().endsWith('.html')
        ? safeName.substring(0, safeName.length - 5)
        : safeName;
    final filePath = p.join(reportsDir.path, '$base.html');
    final file = File(filePath);
    await file.writeAsString(html);
    return filePath;
  }
}
