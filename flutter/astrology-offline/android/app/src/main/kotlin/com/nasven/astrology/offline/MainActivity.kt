package com.nasven.astrology.offline

import io.flutter.embedding.android.FlutterActivity
import io.flutter.embedding.engine.FlutterEngine
import io.flutter.plugin.common.MethodChannel

/**
 * Native bridge for the offline report pipeline.
 *
 * `printHtml` opens the Android print dialog (from which the astrologer can
 * already "Save as PDF"). `sharePdf` renders the same HTML to a PDF file with
 * the system WebView print adapter and hands that file to the Android share
 * sheet, which is how a report reaches a client on WhatsApp.
 *
 * The rendering itself lives in [ReportPdfBridge]: attached, A4-laid-out
 * WebView, file:// loading and file:// font URLs, because the earlier direct
 * `loadDataWithBaseURL` path wrote only the first pages of the report.
 *
 * Nothing here touches the network, and the app still has no INTERNET
 * permission (Rule 17).
 */
class MainActivity : FlutterActivity() {
    private val channelName = "com.nasven.jyotish/print"
    private var pdfBridge: ReportPdfBridge? = null

    override fun configureFlutterEngine(flutterEngine: FlutterEngine) {
        super.configureFlutterEngine(flutterEngine)
        val bridge = ReportPdfBridge(this)
        pdfBridge = bridge
        MethodChannel(flutterEngine.dartExecutor.binaryMessenger, channelName)
            .setMethodCallHandler { call, result ->
                when (call.method) {
                    "printHtml" -> {
                        val html = call.argument<String>("html") ?: ""
                        val title = call.argument<String>("title") ?: "NASVEN_Kundali"
                        // The bridge answers true only once the print
                        // service accepted the job, false when it could not.
                        bridge.print(html, title, result)
                    }
                    "sharePdf" -> {
                        val html = call.argument<String>("html") ?: ""
                        val filename = call.argument<String>("filename") ?: "NASVEN_Kundali"
                        bridge.sharePdf(html, filename, result)
                    }
                    else -> result.notImplemented()
                }
            }
    }

    override fun onDestroy() {
        pdfBridge?.dispose()
        pdfBridge = null
        super.onDestroy()
    }
}
