// Native Android Print & Local File Saver bridge for NASVEN Jyotish.
// 100% offline. Zero third-party network plugins.

import 'dart:io';
import 'package:flutter/services.dart';
import 'package:path/path.dart' as p;
import 'package:path_provider/path_provider.dart';

class PlatformPrinter {
  const PlatformPrinter._();

  static const _channel = MethodChannel('com.nasven.jyotish/print');

  /// Invokes Android native PrintManager to print or "Save as PDF".
  static Future<bool> printHtml(String html, {String title = 'NASVEN_Kundali'}) async {
    try {
      final success = await _channel.invokeMethod<bool>('printHtml', {
        'html': html,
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

    final safeName = filename.replaceAll(RegExp(r'[^\w\s\.-]'), '_');
    final filePath = p.join(reportsDir.path, '$safeName.html');
    final file = File(filePath);
    await file.writeAsString(html);
    return filePath;
  }
}
