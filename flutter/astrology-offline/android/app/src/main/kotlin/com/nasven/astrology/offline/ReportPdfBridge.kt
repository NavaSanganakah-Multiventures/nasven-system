package com.nasven.astrology.offline

import android.app.Activity
import android.content.Context
import android.content.ClipData
import android.content.Intent
import android.os.Bundle
import android.os.CancellationSignal
import android.os.Handler
import android.os.Looper
import android.os.ParcelFileDescriptor
import android.print.PageRange
import android.print.PdfPrintHelper
import android.print.PrintAttributes
import android.print.PrintDocumentAdapter
import android.print.PrintDocumentInfo
import android.print.PrintManager
import android.util.Base64
import android.view.View
import android.view.ViewGroup
import android.webkit.RenderProcessGoneDetail
import android.webkit.WebResourceError
import android.webkit.WebResourceRequest
import android.webkit.WebView
import android.webkit.WebViewClient
import androidx.core.content.FileProvider
import io.flutter.plugin.common.MethodChannel
import org.json.JSONArray
import java.io.File
import java.util.concurrent.atomic.AtomicBoolean

/**
 * Renders the report HTML through the Android print framework, for both the
 * system print dialog ("Save as PDF") and the direct PDF share.
 *
 * Notes on the implementation, because each one fixed a real failure:
 *
 * 1. A WebView that is never attached to the window can lay out as zero-sized;
 *    the print adapter then reports one or two pages and writes a truncated,
 *    scrambled document. The view is attached behind Flutter at A4 dimensions
 *    and explicitly measured/laid out before printing.
 * 2. The HTML is loaded from a cache file over `file://` instead of through
 *    `loadDataWithBaseURL`, which has a data-URL size ceiling. The bundled
 *    fonts are base64-inlined here, into the file — never across the method
 *    channel (Binder's ~1 MB transaction limit) and never as `file://`
 *    subresources (blocked as unique origins on Android 11+).
 * 3. The font families are emitted as the report CSS asks for them
 *    (`RozhaOne` -> `Rozha One`), otherwise the PDF silently uses system
 *    fonts and paginates differently from the on-screen preview.
 * 4. Only one job runs at a time: a second tap cannot destroy the WebView a
 *    first job is still writing through.
 */
class ReportPdfBridge(private val activity: Activity) {
    private companion object {
        const val A4_WIDTH_CSS_PX = 794
        const val A4_HEIGHT_CSS_PX = 1123
        const val SETTLE_MS = 400L
        const val TIMEOUT_MS = 45000L
    }

    private val mainHandler = Handler(Looper.getMainLooper())
    private var webView: WebView? = null
    private var cachedFontCss: String? = null
    @Volatile
    private var busy = false
    @Volatile
    private var jobToken = 0

    /** Opens the system print dialog (the user can "Save as PDF" there). */
    fun print(html: String, jobName: String, result: MethodChannel.Result) {
        if (!beginJob()) {
            result.success(false)
            return
        }
        val token = jobToken
        val reply = once(result)
        val view = try {
            newWebView()
        } catch (error: Exception) {
            busy = false
            reply(false)
            return
        }
        startTimeout(token) { finishPrint(reply, false) }
        var started = false
        view.webViewClient = object : WebViewClient() {
            override fun onPageFinished(w: WebView, url: String) {
                if (token != jobToken || started) return
                started = true
                w.postDelayed({
                    if (token != jobToken) return@postDelayed
                    layoutForPrint(w)
                    val manager =
                        activity.getSystemService(Context.PRINT_SERVICE) as? PrintManager
                    if (manager == null) {
                        finishPrint(reply, false)
                        return@postDelayed
                    }
                    try {
                        manager.print(jobName, w.createPrintDocumentAdapter(jobName), attributes())
                        // Keep this WebView: the print job may still be laying it
                        // out and writing pages. The next job or dispose() frees it.
                        busy = false
                        reply(true)
                    } catch (error: Exception) {
                        finishPrint(reply, false)
                    }
                }, SETTLE_MS)
            }

            override fun onReceivedError(
                w: WebView,
                request: WebResourceRequest,
                error: WebResourceError,
            ) {
                if (request.isForMainFrame) finishPrint(reply, false)
            }

            override fun onRenderProcessGone(
                w: WebView,
                detail: RenderProcessGoneDetail,
            ): Boolean {
                finishPrint(reply, false)
                return true
            }
        }
        load(view, html)
    }

    /** Renders the report to a PDF file and opens the Android share sheet. */
    fun sharePdf(html: String, filename: String, result: MethodChannel.Result) {
        if (!beginJob()) {
            result.success(false)
            return
        }
        val token = jobToken
        val reply = once(result)
        val view = try {
            newWebView()
        } catch (error: Exception) {
            busy = false
            reply(false)
            return
        }
        startTimeout(token) { finishShare(reply, view, false) }
        var started = false
        view.webViewClient = object : WebViewClient() {
            override fun onPageFinished(w: WebView, url: String) {
                if (token != jobToken || started) return
                started = true
                w.postDelayed({
                    if (token != jobToken) return@postDelayed
                    writeAndShare(w, filename, reply)
                }, SETTLE_MS)
            }

            override fun onReceivedError(
                w: WebView,
                request: WebResourceRequest,
                error: WebResourceError,
            ) {
                if (request.isForMainFrame) finishShare(reply, w, false)
            }

            override fun onRenderProcessGone(
                w: WebView,
                detail: RenderProcessGoneDetail,
            ): Boolean {
                finishShare(reply, w, false)
                return true
            }
        }
        load(view, html)
    }

    /** Frees the hidden WebView when the activity goes away. */
    fun dispose() {
        mainHandler.removeCallbacksAndMessages(null)
        release(webView)
        webView = null
    }

    private fun beginJob(): Boolean {
        if (busy) return false
        busy = true
        jobToken++
        return true
    }

    /// Guards the MethodChannel result: a late write callback after a timeout
    /// must not answer the same call twice ("Reply already submitted").
    private fun once(result: MethodChannel.Result): (Boolean) -> Unit {
        val done = AtomicBoolean(false)
        return { ok -> if (done.compareAndSet(false, true)) result.success(ok) }
    }

    private fun startTimeout(token: Int, onTimeout: () -> Unit) {
        mainHandler.postDelayed({
            if (token == jobToken && busy) onTimeout()
        }, TIMEOUT_MS)
    }

    private fun newWebView(): WebView {
        release(webView)
        val view = WebView(activity)
        view.settings.apply {
            javaScriptEnabled = false
            allowFileAccess = true
            // Fonts are inlined as data URIs, so no file subresource access is
            // needed; keeping it off avoids the Android 11+ unique-origin
            // behavior and narrows the attack surface.
            allowFileAccessFromFileURLs = false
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
        // 150 dpi keeps memory sane on low-RAM phones; text stays vector, only
        // images are sampled at this rate.
        .setResolution(PrintAttributes.Resolution("pdf", "pdf", 150, 150))
        .build()

    private fun writeAndShare(view: WebView, filename: String, reply: (Boolean) -> Unit) {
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
                    // The adapter reports on a worker thread: only close the
                    // descriptor here, every View/channel call hops to the UI.
                    closeQuietly(descriptor)
                    activity.runOnUiThread {
                        release(view)
                        busy = false
                        shareFile(file, reply)
                    }
                },
                onError = {
                    closeQuietly(descriptor)
                    finishShare(reply, view, false)
                },
            )
        } catch (error: Exception) {
            android.util.Log.w("NasvenPdf", "PDF export failed", error)
            finishShare(reply, view, false)
        }
    }

    private fun finishPrint(reply: (Boolean) -> Unit, success: Boolean) {
        activity.runOnUiThread {
            release(webView)
            busy = false
            reply(success)
        }
    }

    private fun finishShare(
        reply: (Boolean) -> Unit,
        view: WebView,
        success: Boolean,
    ) {
        activity.runOnUiThread {
            release(view)
            busy = false
            reply(success)
        }
    }

    private fun shareFile(file: File, reply: (Boolean) -> Unit) {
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
                    clipData = ClipData.newRawUri(file.name, uri)
                    addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
                }
                val chooser = Intent.createChooser(intent, "रिपोर्ट भेजें").apply {
                    addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
                }
                activity.startActivity(chooser)
                reply(true)
            } catch (error: Exception) {
                android.util.Log.w("NasvenPdf", "Share sheet failed", error)
                reply(false)
            }
        }
    }

    /**
     * Inserts @font-face rules with base64 data URIs into the HTML that is
     * written to the cache file. Inlining here (not over the method channel,
     * not as file:// subresources) is what makes the PDF use the same faces
     * as the preview on every Android version.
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
                val cssFamily = if (family == "RozhaOne") "Rozha One" else family
                val fonts = fam.optJSONArray("fonts") ?: continue
                for (j in 0 until fonts.length()) {
                    val f = fonts.getJSONObject(j)
                    val assetPath = f.optString("asset")
                    if (assetPath.isEmpty()) continue
                    val bytes = activity.assets
                        .open("flutter_assets/$assetPath")
                        .use { it.readBytes() }
                    val b64 = Base64.encodeToString(bytes, Base64.NO_WRAP)
                    val weight = f.optInt("weight", 400)
                    sb.append("@font-face{font-family:'").append(cssFamily)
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

    private fun release(view: WebView?) {
        if (view == null) return
        if (webView === view) webView = null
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
