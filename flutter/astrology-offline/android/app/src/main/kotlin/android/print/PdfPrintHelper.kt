package android.print

import android.os.Bundle
import android.os.CancellationSignal
import android.os.ParcelFileDescriptor
import android.util.Log
import java.io.File

/**
 * Drives a [PrintDocumentAdapter] to completion without the system dialog.
 *
 * The adapter is asked how many pages it laid out ([PrintDocumentInfo.pageCount])
 * and is then asked for exactly that range. Requesting `PageRange.ALL_PAGES`
 * directly can reach the WebView exporter as an unbounded range and some
 * systems then write only the first page or two; an explicit `0..count-1`
 * range always produces the complete document.
 */
object PdfPrintHelper {
    private const val TAG = "NasvenPdf"

    fun print(
        adapter: PrintDocumentAdapter,
        attributes: PrintAttributes,
        descriptor: ParcelFileDescriptor,
        file: File,
        onSuccess: () -> Unit,
        onError: () -> Unit,
    ) {
        adapter.onStart()
        adapter.onLayout(
            null,
            attributes,
            CancellationSignal(),
            object : PrintDocumentAdapter.LayoutResultCallback() {
                override fun onLayoutFinished(info: PrintDocumentInfo, changed: Boolean) {
                    val pages = if (info.pageCount > 0) {
                        Log.d(TAG, "Adapter laid out ${info.pageCount} pages -> ${file.name}")
                        arrayOf(PageRange(0, info.pageCount - 1))
                    } else {
                        Log.d(TAG, "Page count unknown, requesting all pages")
                        arrayOf(PageRange.ALL_PAGES)
                    }
                    adapter.onWrite(
                        pages,
                        descriptor,
                        CancellationSignal(),
                        object : PrintDocumentAdapter.WriteResultCallback() {
                            override fun onWriteFinished(completed: Array<out PageRange>) {
                                Log.d(TAG, "Wrote ${completed.size} page range(s), ${file.length()} bytes")
                                adapter.onFinish()
                                onSuccess()
                            }

                            override fun onWriteFailed(error: CharSequence?) {
                                Log.w(TAG, "Write failed: $error")
                                adapter.onFinish()
                                onError()
                            }

                            override fun onWriteCancelled() {
                                Log.w(TAG, "Write cancelled")
                                adapter.onFinish()
                                onError()
                            }
                        },
                    )
                }

                override fun onLayoutFailed(error: CharSequence?) {
                    Log.w(TAG, "Layout failed: $error")
                    adapter.onFinish()
                    onError()
                }

                override fun onLayoutCancelled() {
                    adapter.onFinish()
                    onError()
                }
            },
            Bundle(),
        )
    }
}
