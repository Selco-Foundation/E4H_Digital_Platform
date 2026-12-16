package org.e4h.asset

import android.graphics.Bitmap
import android.graphics.BitmapFactory
import io.flutter.embedding.android.FlutterActivity
import io.flutter.embedding.android.RenderMode
import io.flutter.embedding.engine.FlutterEngine
import io.flutter.plugin.common.MethodChannel
import java.io.File
import java.io.FileOutputStream
import java.util.concurrent.atomic.AtomicInteger
import kotlinx.coroutines.*
import android.os.Handler
import android.os.Looper
import android.Manifest
import android.content.ContentValues
import android.content.pm.PackageManager
import android.os.Build
import android.os.Environment
import android.provider.MediaStore

class MainActivity : FlutterActivity() {
    private val imageCompressionScope = CoroutineScope(SupervisorJob() + Dispatchers.IO)
    private val mainHandler = Handler(Looper.getMainLooper())
    private val imageCounter = AtomicInteger(0)

    override fun getRenderMode(): RenderMode = RenderMode.texture

    override fun configureFlutterEngine(flutterEngine: FlutterEngine) {
        super.configureFlutterEngine(flutterEngine)

        MethodChannel(flutterEngine.dartExecutor.binaryMessenger, "org.e4h.asset/image_tools")
            .setMethodCallHandler { call, result ->
                if (call.method == "compressImage") {
                    val path = call.argument<String>("path")
                    if (path.isNullOrBlank()) {
                        result.error("ARG", "path is required", null)
                        return@setMethodCallHandler
                    }

                    val maxW = call.argument<Int>("maxWidth") ?: 1600
                    val maxH = call.argument<Int>("maxHeight") ?: 1600
                    val quality = (call.argument<Int>("quality") ?: 70).coerceIn(0, 100)
                    imageCompressionScope.launch {
                        try {
                            val outPath = compressImage(path, maxW, maxH, quality)
                            mainHandler.post {
                                result.success(outPath)
                            }
                        } catch (e: CompressionException) {
                            mainHandler.post {
                                result.error(e.code, e.message, null)
                            }
                        } catch (e: Exception) {
                            mainHandler.post {
                                result.error("COMPRESS_FAILED", e.message ?: "Image compression failed", null)
                            }
                        }
                    }
                } else if (call.method == "saveToDownloads") {
                    val path = call.argument<String>("path")
                    val name = call.argument<String>("name")
                    val mime = call.argument<String>("mime") ?: "application/pdf"
                    val folder = call.argument<String>("folder") ?: "E4H"
                    if (path.isNullOrBlank() || name.isNullOrBlank()) {
                        result.error("ARG", "path and name are required", null)
                        return@setMethodCallHandler
                    }
                    imageCompressionScope.launch {
                        try {
                            val saved = saveToDownloads(File(path), name, mime, folder)
                            mainHandler.post { result.success(saved) }
                        } catch (e: SecurityException) {
                            mainHandler.post { result.error("PERMISSION", e.message, null) }
                        } catch (e: Exception) {
                            mainHandler.post { result.error("SAVE_FAILED", e.message ?: "Could not save the file", null) }
                        }
                    }
                } else {
                    result.notImplemented()
                }
            }
    }

    /// Copies [source] into the public Downloads/[folder] folder and returns
    /// where it went. Android 10+ uses MediaStore (no permission needed);
    /// older versions write the file directly and need storage permission.
    private fun saveToDownloads(source: File, name: String, mime: String, folder: String): String {
        if (!source.exists()) throw IllegalArgumentException("File not found")
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
            val resolver = applicationContext.contentResolver
            val relative = Environment.DIRECTORY_DOWNLOADS + "/" + folder
            // Same name saved again: replace it instead of adding "name (1)".
            resolver.delete(
                MediaStore.Downloads.EXTERNAL_CONTENT_URI,
                MediaStore.MediaColumns.DISPLAY_NAME + "=? AND " + MediaStore.MediaColumns.RELATIVE_PATH + "=?",
                arrayOf(name, "$relative/")
            )
            val values = ContentValues().apply {
                put(MediaStore.MediaColumns.DISPLAY_NAME, name)
                put(MediaStore.MediaColumns.MIME_TYPE, mime)
                put(MediaStore.MediaColumns.RELATIVE_PATH, relative)
                put(MediaStore.MediaColumns.IS_PENDING, 1)
            }
            val uri = resolver.insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, values)
                ?: throw IllegalStateException("Could not create the download")
            try {
                resolver.openOutputStream(uri)?.use { out -> source.inputStream().use { it.copyTo(out) } }
                    ?: throw IllegalStateException("Could not write the download")
                values.clear()
                values.put(MediaStore.MediaColumns.IS_PENDING, 0)
                resolver.update(uri, values, null, null)
            } catch (e: Exception) {
                resolver.delete(uri, null, null)
                throw e
            }
            return "$relative/$name"
        }
        if (checkSelfPermission(Manifest.permission.WRITE_EXTERNAL_STORAGE) != PackageManager.PERMISSION_GRANTED) {
            throw SecurityException("Storage permission needed")
        }
        @Suppress("DEPRECATION")
        val dir = File(Environment.getExternalStoragePublicDirectory(Environment.DIRECTORY_DOWNLOADS), folder)
        if (!dir.exists() && !dir.mkdirs()) throw IllegalStateException("Could not create the folder")
        val target = File(dir, name)
        source.copyTo(target, overwrite = true)
        return target.absolutePath
    }

    override fun onDestroy() {
        imageCompressionScope.cancel()
        super.onDestroy()
    }

    private fun compressImage(inputPath: String, maxW: Int, maxH: Int, quality: Int): String {
        val inFile = File(inputPath)
        if (!inFile.exists()) {
            throw CompressionException("INPUT_NOT_FOUND", "Input file not found")
        }

        val bounds = BitmapFactory.Options().apply { inJustDecodeBounds = true }
        BitmapFactory.decodeFile(inputPath, bounds)
        val srcW = bounds.outWidth
        val srcH = bounds.outHeight
        if (srcW <= 0 || srcH <= 0) {
            throw CompressionException("INVALID_BOUNDS", "Invalid image bounds")
        }

        var inSampleSize = 1
        while ((srcW / inSampleSize) > maxW || (srcH / inSampleSize) > maxH) {
            inSampleSize *= 2
        }

        var bmp: Bitmap? = null
        try {
            val decodedBitmap = decodeBitmapWithFallback(inputPath, inSampleSize)
            bmp = decodedBitmap
            var workingBitmap: Bitmap = decodedBitmap

            val w = workingBitmap.width
            val h = workingBitmap.height
            val scale = minOf(maxW.toFloat() / w.toFloat(), maxH.toFloat() / h.toFloat(), 1f)
            if (scale < 1f) {
                val nw = (w * scale).toInt().coerceAtLeast(1)
                val nh = (h * scale).toInt().coerceAtLeast(1)
                val scaled = Bitmap.createScaledBitmap(workingBitmap, nw, nh, true)
                if (scaled != workingBitmap) {
                    workingBitmap.recycle()
                    workingBitmap = scaled
                    bmp = scaled
                }
            }

            val outFile = File(
                cacheDir,
                "img_${System.currentTimeMillis()}_${imageCounter.incrementAndGet()}.jpg"
            )
            FileOutputStream(outFile).use { fos ->
                val success = workingBitmap.compress(Bitmap.CompressFormat.JPEG, quality, fos)
                fos.flush()
                if (!success) {
                    throw CompressionException("COMPRESS_WRITE_FAILED", "Failed to write compressed image")
                }
            }
            return outFile.absolutePath
        } finally {
            bmp?.recycle()
        }
    }

    private fun decodeBitmapWithFallback(inputPath: String, initialSampleSize: Int): Bitmap {
        var sampleSize = initialSampleSize.coerceAtLeast(1)
        repeat(4) {
            try {
                val opts = BitmapFactory.Options().apply {
                    inSampleSize = sampleSize
                    inPreferredConfig = Bitmap.Config.RGB_565
                }
                return BitmapFactory.decodeFile(inputPath, opts)
                    ?: throw CompressionException("DECODE_FAILED", "Failed to decode image")
            } catch (oom: OutOfMemoryError) {
                sampleSize *= 2
            }
        }
        throw CompressionException(
            "DECODE_OOM",
            "Image decode ran out of memory after fallback attempts"
        )
    }
}

private class CompressionException(
    val code: String,
    override val message: String
) : Exception(message)
