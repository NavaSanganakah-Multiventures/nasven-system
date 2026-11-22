package com.nasven.nasven_astrology_offline

import android.content.Context
import android.content.Intent
import android.os.Bundle
import android.os.CancellationSignal
import android.os.ParcelFileDescriptor
import android.print.PageRange
import android.print.PrintAttributes
import android.print.PrintDocumentAdapter
import android.print.PrintDocumentInfo
import android.print.PrintManager
import android.webkit.WebView
import android.webkit.WebViewClient
import androidx.core.content.FileProvider
import io.flutter.embedding.android.FlutterActivity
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
                printManager?.print(jobName, printAdapter, PrintAttributes.Builder().build())
            }
        }
        webView.loadDataWithBaseURL(null, html, "text/html", "UTF-8", null)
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
                    adapter.onStart()
                    adapter.onLayout(
                        null,
                        attributes,
                        CancellationSignal(),
                        object : PrintDocumentAdapter.LayoutResultCallback() {
                            override fun onLayoutFinished(info: PrintDocumentInfo, changed: Boolean) {
                                adapter.onWrite(
                                    arrayOf(PageRange.ALL_PAGES),
                                    descriptor,
                                    CancellationSignal(),
                                    object : PrintDocumentAdapter.WriteResultCallback() {
                                        override fun onWriteFinished(pages: Array<out PageRange>) {
                                            closeQuietly(descriptor)
                                            shareFile(file, result)
                                        }

                                        override fun onWriteFailed(error: CharSequence?) {
                                            closeQuietly(descriptor)
                                            pendingWebView = null
                                            result.success(false)
                                        }
                                    },
                                )
                            }

                            override fun onLayoutFailed(error: CharSequence?) {
                                closeQuietly(descriptor)
                                pendingWebView = null
                                result.success(false)
                            }
                        },
                        Bundle(),
                    )
                } catch (error: Exception) {
                    pendingWebView = null
                    result.success(false)
                }
            }
        }
        webView.loadDataWithBaseURL(null, html, "text/html", "UTF-8", null)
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
