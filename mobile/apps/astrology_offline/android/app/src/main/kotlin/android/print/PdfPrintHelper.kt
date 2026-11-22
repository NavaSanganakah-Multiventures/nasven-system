package android.print

import android.os.Bundle
import android.os.CancellationSignal
import android.os.ParcelFileDescriptor
import java.io.File

object PdfPrintHelper {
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
                    adapter.onWrite(
                        arrayOf(PageRange.ALL_PAGES),
                        descriptor,
                        CancellationSignal(),
                        object : PrintDocumentAdapter.WriteResultCallback() {
                            override fun onWriteFinished(pages: Array<out PageRange>) {
                                onSuccess()
                            }

                            override fun onWriteFailed(error: CharSequence?) {
                                onError()
                            }
                        },
                    )
                }

                override fun onLayoutFailed(error: CharSequence?) {
                    onError()
                }
            },
            Bundle(),
        )
    }
}
