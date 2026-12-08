package android.print

import android.os.Bundle
import android.os.CancellationSignal
import android.os.Handler
import android.os.Looper
import android.os.ParcelFileDescriptor
import android.util.Log
import java.io.File
import java.util.concurrent.Executors

/**
 * Drives a [PrintDocumentAdapter] to completion without the system dialog.
 *
 * Page ranges: the adapter is asked how many pages it laid out and is then
 * asked for exactly that range. **But WebView never reports a page count** —
 * `AwPrintDocumentAdapter.onLayout` builds its [PrintDocumentInfo] without
 * calling `setPageCount(...)`, so `pageCount` is always
 * `PAGE_COUNT_UNKNOWN` (-1). Treating that as "no pages" is what made the
 * share button fail. When the count is unknown the whole document is
 * requested with `PageRange.ALL_PAGES`, which the adapter normalises
 * internally to "every page" and the exporter validates against the real
 * count once it has rendered.
 *
 * Threading matters, and was the reason the share button used to fail:
 * the platform calls `onLayout` on the main thread but `onWrite` on a worker
 * thread. WebView's exporter posts its rendering back to the UI thread and
 * waits for it, so calling `onWrite` on the UI thread deadlocks until a
 * watchdog cancels the job. Every write below runs on its own worker.
 */
object PdfPrintHelper {
    private const val TAG = "NasvenPdf"
    private const val MIN_PDF_BYTES = 512L

    private val main = Handler(Looper.getMainLooper())

    fun print(
        adapter: PrintDocumentAdapter,
        attributes: PrintAttributes,
        descriptor: ParcelFileDescriptor,
        file: File,
        onSuccess: () -> Unit,
        onError: () -> Unit,
    ) {
        val writer = Executors.newSingleThreadExecutor()

        fun finish(success: Boolean, why: String) {
            Log.d(TAG, "finish success=$success ($why)")
            main.post {
                try {
                    adapter.onFinish()
                } catch (error: Exception) {
                    Log.w(TAG, "onFinish failed", error)
                }
                if (success) onSuccess() else onError()
            }
        }

        fun write(pages: Array<PageRange>) {
            writer.execute {
                try {
                    adapter.onWrite(
                        pages,
                        descriptor,
                        CancellationSignal(),
                        object : PrintDocumentAdapter.WriteResultCallback() {
                            override fun onWriteFinished(completed: Array<out PageRange>) {
                                val size = file.length()
                                Log.d(TAG, "Wrote ${completed.size} page range(s), $size bytes")
                                if (size < MIN_PDF_BYTES) {
                                    finish(false, "empty PDF ($size bytes)")
                                } else {
                                    finish(true, "written")
                                }
                            }

                            override fun onWriteFailed(error: CharSequence?) {
                                Log.w(TAG, "Write failed: $error")
                                finish(false, "write failed")
                            }

                            override fun onWriteCancelled() {
                                Log.w(TAG, "Write cancelled")
                                finish(false, "write cancelled")
                            }
                        },
                    )
                } catch (error: Throwable) {
                    Log.w(TAG, "onWrite threw", error)
                    finish(false, "onWrite threw")
                } finally {
                    writer.shutdown()
                }
            }
        }

        fun layout() {
            adapter.onLayout(
                null,
                attributes,
                CancellationSignal(),
                object : PrintDocumentAdapter.LayoutResultCallback() {
                    override fun onLayoutFinished(info: PrintDocumentInfo, changed: Boolean) {
                        // WebView's AwPrintDocumentAdapter never sets pageCount (stays
                        // PAGE_COUNT_UNKNOWN == -1). When count is unknown, request
                        // the full document via ALL_PAGES; the exporter normalises it
                        // once rendering finishes.
                        val pages = if (info.pageCount > 0) {
                            Log.d(TAG, "Adapter laid out ${info.pageCount} pages -> ${file.name}")
                            arrayOf(PageRange(0, info.pageCount - 1))
                        } else {
                            Log.d(TAG, "Page count unknown (${info.pageCount}), requesting ALL_PAGES")
                            arrayOf(PageRange.ALL_PAGES)
                        }
                        write(pages)
                    }

                    override fun onLayoutFailed(error: CharSequence?) {
                        Log.w(TAG, "Layout failed: $error")
                        finish(false, "layout failed")
                    }

                    override fun onLayoutCancelled() {
                        finish(false, "layout cancelled")
                    }
                },
                Bundle(),
            )
        }

        main.post {
            try {
                adapter.onStart()
                layout()
            } catch (error: Throwable) {
                Log.w(TAG, "Layout threw", error)
                finish(false, "layout threw")
            }
        }
    }
}
