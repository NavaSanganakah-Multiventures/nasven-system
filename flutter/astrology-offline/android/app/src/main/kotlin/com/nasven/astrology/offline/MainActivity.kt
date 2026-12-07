package com.nasven.astrology.offline

import android.content.Context
import android.content.Intent
import android.os.Bundle
import android.os.CancellationSignal
import android.os.ParcelFileDescriptor
import android.print.PageRange
import android.print.PdfPrintHelper
import android.print.PrintAttributes
import android.print.PrintDocumentAdapter
import android.print.PrintDocumentInfo
import android.print.PrintManager
import android.webkit.WebView
import android.util.Base64
import android.webkit.WebViewClient
import androidx.core.content.FileProvider
import io.flutter.embedding.android.FlutterActivity
import org.json.JSONArray
import io.flutter.embedding.engine.FlutterEngine
import io.flutter.plugin.common.MethodChannel
import java.io.File

/**
 * Native bridge for the offline report pipeline.
 *
 * `printHtml` opens the Android print dialog (from which the astrologer can
 * already "Save as PDF"). `sharePdf` renders the same HTML to a PDF file with
 * the system WebView print adapter and hands that file to the Android share
 * sheet, which is how a report reaches a client on WhatsApp.
 *
 * Nothing here touches the network, and the app still has no INTERNET
 * permission (Rule 17).
 */
class MainActivity : FlutterActivity() {
    private val channelName = "com.nasven.jyotish/print"

    // Held so the WebView is not collected while the print adapter is running.
    private var pendingWebView: WebView? = null

    // Built once from the bundled font assets (see fontFaceCss below).
    private var cachedFontCss: String? = null

    override fun configureFlutterEngine(flutterEngine: FlutterEngine) {
        super.configureFlutterEngine(flutterEngine)
        MethodChannel(flutterEngine.dartExecutor.binaryMessenger, channelName)
            .setMethodCallHandler { call, result ->
                when (call.method) {
                    "printHtml" -> {
                        val html = call.argument<String>("html") ?: ""
                        val title = call.argument<String>("title") ?: "NASVEN_Kundali"
                        printHtmlDocument(html, title)
                        result.success(true)
                    }
                    "sharePdf" -> {
                        val html = call.argument<String>("html") ?: ""
                        val filename = call.argument<String>("filename") ?: "NASVEN_Kundali"
                        shareHtmlAsPdf(html, filename, result)
                    }
                    else -> result.notImplemented()
                }
            }
    }

    private fun printHtmlDocument(html: String, jobName: String) {
        val webView = WebView(this)
        webView.webViewClient = object : WebViewClient() {
            override fun onPageFinished(view: WebView, url: String) {
                val printManager = getSystemService(Context.PRINT_SERVICE) as? PrintManager
                val printAdapter = webView.createPrintDocumentAdapter(jobName)
                // Same A4/300dpi attributes as the share-PDF path, so the
                // print dialog's "Save as PDF" matches the shared PDF
                // instead of the device-default paper size.
                val attributes = PrintAttributes.Builder()
                    .setMediaSize(PrintAttributes.MediaSize.ISO_A4)
                    .setResolution(PrintAttributes.Resolution("pdf", "pdf", 300, 300))
                    .build()
                printManager?.print(jobName, printAdapter, attributes)
            }
        }
        webView.loadDataWithBaseURL(null, withEmbeddedFonts(html), "text/html", "UTF-8", null)
    }

    private fun shareHtmlAsPdf(html: String, filename: String, result: MethodChannel.Result) {
        val webView = WebView(this)
        pendingWebView = webView
        webView.webViewClient = object : WebViewClient() {
            override fun onPageFinished(view: WebView, url: String) {
                try {
                    val dir = File(cacheDir, "reports").apply { mkdirs() }
                    val file = File(dir, "$filename.pdf")
                    val attributes = PrintAttributes.Builder()
                        .setMediaSize(PrintAttributes.MediaSize.ISO_A4)
                        .setResolution(PrintAttributes.Resolution("pdf", "pdf", 300, 300))
                        .build()
                    val descriptor = ParcelFileDescriptor.open(
                        file,
                        ParcelFileDescriptor.MODE_CREATE or
                            ParcelFileDescriptor.MODE_TRUNCATE or
                            ParcelFileDescriptor.MODE_READ_WRITE,
                    )
                    val adapter = view.createPrintDocumentAdapter(filename)
                    PdfPrintHelper.print(
                        adapter = adapter,
                        attributes = attributes,
                        descriptor = descriptor,
                        file = file,
                        onSuccess = {
                            closeQuietly(descriptor)
                            shareFile(file, result)
                        },
                        onError = {
                            closeQuietly(descriptor)
                            pendingWebView = null
                            result.success(false)
                        },
                    )
                } catch (error: Exception) {
                    pendingWebView = null
                    result.success(false)
                }
            }
        }
        webView.loadDataWithBaseURL(null, withEmbeddedFonts(html), "text/html", "UTF-8", null)
    }

    /**
     * Inserts @font-face rules (base64) for the app's bundled Rozha One /
     * Hind faces right after the opening <style> tag, so the WebView print
     * adapter renders the report in the app's own typography instead of
     * system fonts. Font bytes come from the APK assets (FontManifest);
     * any failure degrades to system fonts. Skipped when the HTML already
     * carries embedded faces (the on-screen preview path).
     */
    private fun withEmbeddedFonts(html: String): String {
        if (html.contains("@font-face")) return html
        val css = fontFaceCss()
        if (css.isEmpty()) return html
        val idx = html.indexOf("<style>")
        if (idx < 0) return html
        return html.substring(0, idx + 7) + "\n" + css + html.substring(idx + 7)
    }

    private fun fontFaceCss(): String {
        cachedFontCss?.let { return it }
        val sb = StringBuilder()
        try {
            val manifestText = assets.open("flutter_assets/FontManifest.json")
                .bufferedReader().use { it.readText() }
            val families = JSONArray(manifestText)
            for (i in 0 until families.length()) {
                val fam = families.getJSONObject(i)
                val family = fam.optString("family")
                val fonts = fam.optJSONArray("fonts") ?: continue
                for (j in 0 until fonts.length()) {
                    val f = fonts.getJSONObject(j)
                    val assetPath = f.optString("asset")
                    val bytes = assets.open("flutter_assets/$assetPath").use { it.readBytes() }
                    val b64 = Base64.encodeToString(bytes, Base64.NO_WRAP)
                    val weight = f.optInt("weight", 400)
                    sb.append("@font-face{font-family:'").append(family)
                        .append("';src:url(data:font/ttf;base64,").append(b64)
                        .append(") format('truetype');font-weight:").append(weight)
                        .append(";font-style:normal;}\n")
                }
            }
        } catch (error: Exception) {
            sb.clear()
        }
        return sb.toString().also { cachedFontCss = it }
    }

    private fun shareFile(file: File, result: MethodChannel.Result) {
        runOnUiThread {
            try {
                val uri = FileProvider.getUriForFile(this, "$packageName.fileprovider", file)
                val intent = Intent(Intent.ACTION_SEND).apply {
                    type = "application/pdf"
                    putExtra(Intent.EXTRA_STREAM, uri)
                    putExtra(Intent.EXTRA_SUBJECT, file.nameWithoutExtension)
                    addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
                }
                startActivity(Intent.createChooser(intent, "रिपोर्ट भेजें"))
                result.success(true)
            } catch (error: Exception) {
                result.success(false)
            } finally {
                pendingWebView = null
            }
        }
    }

    private fun closeQuietly(descriptor: ParcelFileDescriptor) {
        try {
            descriptor.close()
        } catch (_: Exception) {
            // A descriptor that is already closed is not worth reporting.
        }
    }
}
