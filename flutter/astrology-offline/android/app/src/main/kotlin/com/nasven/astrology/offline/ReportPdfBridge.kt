package com.nasven.astrology.offline

import android.app.Activity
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
import android.view.View
import android.view.ViewGroup
import android.webkit.WebView
import android.webkit.WebViewClient
import androidx.core.content.FileProvider
import io.flutter.plugin.common.MethodChannel
import org.json.JSONArray
import java.io.File

/**
 * Renders the report HTML through the Android print framework, for both the
 * system print dialog ("Save as PDF") and the direct PDF share.
 *
 * Three long-standing failure modes are handled here:
 *
 * 1. A WebView that is never attached to the window can lay out as zero-sized;
 *    the print adapter then reports one or two pages and writes a truncated,
 *    scrambled document. The view is attached (1x1, transparent, non-focusable)
 *    and explicitly measured/laid out to an A4 page before printing.
 * 2. `loadDataWithBaseURL` with base64 fonts approaches the WebView data-URL
 *    limit (the four bundled faces alone are ~1.6 MB of base64). The HTML is
 *    written to a cache file and loaded over `file://`, and the faces are
 *    referenced as `file:///android_asset/` URLs instead of being inlined.
 * 3. Fonts and the first frame need a moment before the print adapter lays the
 *    document out; the job starts after a short settle delay.
 */
class ReportPdfBridge(private val activity: Activity) {
    private companion object {
        const val A4_WIDTH_CSS_PX = 794
        const val A4_HEIGHT_CSS_PX = 1123
        const val SETTLE_MS = 400L
    }

    private var webView: WebView? = null
    private var cachedFontCss: String? = null

    /** Opens the system print dialog (the user can "Save as PDF" there). */
    fun print(html: String, jobName: String) {
        val view = newWebView()
        view.webViewClient = object : WebViewClient() {
            override fun onPageFinished(w: WebView, url: String) {
                w.postDelayed({
                    layoutForPrint(w)
                    val manager =
                        activity.getSystemService(Context.PRINT_SERVICE) as? PrintManager
                    if (manager != null) {
                        manager.print(jobName, w.createPrintDocumentAdapter(jobName), attributes())
                    }
                }, SETTLE_MS)
            }
        }
        load(view, html)
    }

    /** Renders the report to a PDF file and opens the Android share sheet. */
    fun sharePdf(html: String, filename: String, result: MethodChannel.Result) {
        val view = newWebView()
        view.webViewClient = object : WebViewClient() {
            override fun onPageFinished(w: WebView, url: String) {
                w.postDelayed({ writeAndShare(w, filename, result) }, SETTLE_MS)
            }
        }
        load(view, html)
    }

    /** Frees the hidden WebView when the activity goes away. */
    fun dispose() = release()

    private fun newWebView(): WebView {
        release()
        val view = WebView(activity)
        view.settings.apply {
            javaScriptEnabled = false
            allowFileAccess = true
            allowFileAccessFromFileURLs = true
            loadWithOverviewMode = false
            useWideViewPort = false
        }
        view.setBackgroundColor(0xFFFFFFFF.toInt())
        // alpha 0 skips the draw pass entirely (View.draw returns early); 0.01f
        // keeps the WebView invisible behind Flutter while still rendering.
        view.alpha = 0.01f
        view.isClickable = false
        view.isFocusable = false
        view.importantForAccessibility = View.IMPORTANT_FOR_ACCESSIBILITY_NO
        // Attached behind the Flutter surface so Chromium has a live, sized
        // renderer; a detached WebView is the classic "only one page prints" bug.
        // The view keeps A4 dimensions so a later layout pass cannot shrink it
        // back to nothing before the print adapter reads the document.
        val (width, height) = a4Size()
        activity.findViewById<ViewGroup>(android.R.id.content)
            ?.addView(view, 0, ViewGroup.LayoutParams(width, height))
        webView = view
        return view
    }

    private fun load(view: WebView, html: String) {
        val file = File(activity.cacheDir, "nasven_report_print.html")
        file.writeText(withFontFaces(html))
        view.loadUrl("file://${file.absolutePath}")
    }

    private fun a4Size(): Pair<Int, Int> {
        val density = activity.resources.displayMetrics.density
        return Pair(
            (A4_WIDTH_CSS_PX * density).toInt().coerceAtLeast(1),
            (A4_HEIGHT_CSS_PX * density).toInt().coerceAtLeast(1),
        )
    }

    private fun layoutForPrint(view: WebView) {
        val (width, height) = a4Size()
        view.measure(
            View.MeasureSpec.makeMeasureSpec(width, View.MeasureSpec.EXACTLY),
            View.MeasureSpec.makeMeasureSpec(height, View.MeasureSpec.EXACTLY),
        )
        view.layout(0, 0, width, height)
    }

    private fun attributes(): PrintAttributes = PrintAttributes.Builder()
        .setMediaSize(PrintAttributes.MediaSize.ISO_A4)
        .setResolution(PrintAttributes.Resolution("pdf", "pdf", 300, 300))
        .build()

    private fun writeAndShare(view: WebView, filename: String, result: MethodChannel.Result) {
        try {
            val dir = File(activity.cacheDir, "reports").apply { mkdirs() }
            val file = File(dir, "$filename.pdf")
            val descriptor = ParcelFileDescriptor.open(
                file,
                ParcelFileDescriptor.MODE_CREATE or
                    ParcelFileDescriptor.MODE_TRUNCATE or
                    ParcelFileDescriptor.MODE_READ_WRITE,
            )
            layoutForPrint(view)
            val adapter = view.createPrintDocumentAdapter(filename)
            PdfPrintHelper.print(
                adapter = adapter,
                attributes = attributes(),
                descriptor = descriptor,
                file = file,
                onSuccess = {
                    closeQuietly(descriptor)
                    release()
                    shareFile(file, result)
                },
                onError = {
                    closeQuietly(descriptor)
                    release()
                    result.success(false)
                },
            )
        } catch (error: Exception) {
            release()
            result.success(false)
        }
    }

    private fun shareFile(file: File, result: MethodChannel.Result) {
        activity.runOnUiThread {
            try {
                val uri = FileProvider.getUriForFile(
                    activity,
                    "${activity.packageName}.fileprovider",
                    file,
                )
                val intent = Intent(Intent.ACTION_SEND).apply {
                    type = "application/pdf"
                    putExtra(Intent.EXTRA_STREAM, uri)
                    putExtra(Intent.EXTRA_SUBJECT, file.nameWithoutExtension)
                    addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
                }
                activity.startActivity(Intent.createChooser(intent, "रिपोर्ट भेजें"))
                result.success(true)
            } catch (error: Exception) {
                result.success(false)
            }
        }
    }

    /**
     * Inserts @font-face rules pointing at the bundled faces inside the APK
     * (`file:///android_asset/...`) instead of base64 data. The HTML was
     * stripped of its embedded faces by the Dart side, so this is the single
     * place fonts enter the print path. Skips pages that already carry faces
     * and degrades to system fonts when the manifest is unreadable.
     */
    private fun withFontFaces(html: String): String {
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
            val manifestText = activity.assets
                .open("flutter_assets/FontManifest.json")
                .bufferedReader()
                .use { it.readText() }
            val families = JSONArray(manifestText)
            for (i in 0 until families.length()) {
                val fam = families.getJSONObject(i)
                val family = fam.optString("family")
                val fonts = fam.optJSONArray("fonts") ?: continue
                for (j in 0 until fonts.length()) {
                    val f = fonts.getJSONObject(j)
                    val assetPath = f.optString("asset")
                    if (assetPath.isEmpty()) continue
                    val weight = f.optInt("weight", 400)
                    sb.append("@font-face{font-family:'").append(family)
                        .append("';src:url('file:///android_asset/flutter_assets/")
                        .append(assetPath)
                        .append("') format('truetype');font-weight:").append(weight)
                        .append(";font-style:normal;}\n")
                }
            }
        } catch (error: Exception) {
            sb.clear()
        }
        return sb.toString().also { cachedFontCss = it }
    }

    private fun release() {
        val view = webView ?: return
        webView = null
        (view.parent as? ViewGroup)?.removeView(view)
        view.destroy()
    }

    private fun closeQuietly(descriptor: ParcelFileDescriptor) {
        try {
            descriptor.close()
        } catch (_: Exception) {
            // An already-closed descriptor is not worth reporting.
        }
    }
}
