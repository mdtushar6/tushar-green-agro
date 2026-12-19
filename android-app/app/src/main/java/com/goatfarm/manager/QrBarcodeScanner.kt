package com.goatfarm.manager

import android.Manifest
import android.annotation.SuppressLint
import android.content.Context
import android.content.pm.PackageManager
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.graphics.ImageFormat
import android.graphics.Matrix
import android.graphics.RectF
import android.graphics.SurfaceTexture
import android.hardware.camera2.CameraCaptureSession
import android.hardware.camera2.CameraCharacteristics
import android.hardware.camera2.CameraDevice
import android.hardware.camera2.CameraManager
import android.hardware.camera2.CaptureRequest
import android.media.ImageReader
import android.net.Uri
import android.os.Handler
import android.os.HandlerThread
import android.os.Looper
import android.util.Size
import android.view.Surface
import android.view.TextureView
import android.view.WindowManager
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.imePadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberUpdatedState
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.viewinterop.AndroidView
import androidx.compose.ui.window.Dialog
import androidx.compose.ui.window.DialogProperties
import androidx.core.content.ContextCompat
import com.google.zxing.BarcodeFormat
import com.google.zxing.BinaryBitmap
import com.google.zxing.DecodeHintType
import com.google.zxing.LuminanceSource
import com.google.zxing.MultiFormatReader
import com.google.zxing.PlanarYUVLuminanceSource
import com.google.zxing.RGBLuminanceSource
import com.google.zxing.common.GlobalHistogramBinarizer
import com.google.zxing.common.HybridBinarizer
import org.json.JSONObject
import java.util.concurrent.atomic.AtomicBoolean

object QrBarcodeDecoder {
    private val supportedFormats = listOf(
        BarcodeFormat.QR_CODE,
        BarcodeFormat.CODE_128,
        BarcodeFormat.CODE_39,
        BarcodeFormat.CODE_93,
        BarcodeFormat.EAN_13,
        BarcodeFormat.EAN_8,
        BarcodeFormat.UPC_A,
        BarcodeFormat.UPC_E,
        BarcodeFormat.ITF,
        BarcodeFormat.CODABAR,
        BarcodeFormat.DATA_MATRIX,
        BarcodeFormat.AZTEC,
        BarcodeFormat.PDF_417
    )

    private fun buildReader(): MultiFormatReader = MultiFormatReader().apply {
        setHints(
            mapOf(
                DecodeHintType.POSSIBLE_FORMATS to supportedFormats,
                DecodeHintType.TRY_HARDER to true,
                DecodeHintType.CHARACTER_SET to "UTF-8"
            )
        )
    }

    private fun tryDecodeSource(reader: MultiFormatReader, source: LuminanceSource): String? {
        val hybrid = runCatching {
            reader.decodeWithState(BinaryBitmap(HybridBinarizer(source))).text
        }.getOrNull()
        reader.reset()
        if (!hybrid.isNullOrBlank()) return hybrid

        val global = runCatching {
            reader.decodeWithState(BinaryBitmap(GlobalHistogramBinarizer(source))).text
        }.getOrNull()
        reader.reset()
        return global?.takeIf { it.isNotBlank() }
    }

    fun decodeFromArgb(pixels: IntArray, width: Int, height: Int): String? {
        if (width <= 0 || height <= 0 || pixels.size < width * height) return null
        val reader = buildReader()
        return tryDecodeSource(reader, RGBLuminanceSource(width, height, pixels))
    }

    fun decodeFromBitmap(bitmap: Bitmap): String? {
        val maxSide = maxOf(bitmap.width, bitmap.height)
        val scaled = if (maxSide > 1280) {
            val scale = 1280f / maxSide.toFloat()
            val nw = (bitmap.width * scale).toInt().coerceAtLeast(1)
            val nh = (bitmap.height * scale).toInt().coerceAtLeast(1)
            Bitmap.createScaledBitmap(bitmap, nw, nh, true)
        } else {
            bitmap
        }
        val argb = if (scaled.config == Bitmap.Config.ARGB_8888) {
            scaled
        } else {
            scaled.copy(Bitmap.Config.ARGB_8888, false)
        }
        val pixels = IntArray(argb.width * argb.height)
        argb.getPixels(pixels, 0, argb.width, 0, 0, argb.width, argb.height)
        val res = decodeFromArgb(pixels, argb.width, argb.height)
        if (argb !== scaled) argb.recycle()
        if (scaled !== bitmap) scaled.recycle()
        return res
    }

    fun decodeFromUri(context: Context, uri: Uri): String? {
        return runCatching {
            context.contentResolver.openInputStream(uri)?.use { stream ->
                val bmp = BitmapFactory.decodeStream(stream) ?: return@use null
                try {
                    decodeFromBitmap(bmp)
                } finally {
                    bmp.recycle()
                }
            }
        }.getOrNull()
    }

    fun decodeFromYuvPlane(
        yBytes: ByteArray,
        width: Int,
        height: Int,
        rowStride: Int
    ): String? {
        if (width <= 0 || height <= 0) return null
        val packed = if (rowStride == width && yBytes.size >= width * height) {
            yBytes
        } else {
            val out = ByteArray(width * height)
            for (r in 0 until height) {
                val srcOff = r * rowStride
                val copyLen = minOf(width, (yBytes.size - srcOff).coerceAtLeast(0))
                if (copyLen > 0) {
                    System.arraycopy(yBytes, srcOff, out, r * width, copyLen)
                }
            }
            out
        }

        val reader = buildReader()
        val direct = tryDecodeSource(
            reader,
            PlanarYUVLuminanceSource(packed, width, height, 0, 0, width, height, false)
        )
        if (!direct.isNullOrBlank()) return direct

        // Rotate 90 deg clockwise so vertical barcodes & portrait QR frames decode reliably
        val rotated = ByteArray(width * height)
        for (y in 0 until height) {
            val rowOff = y * width
            val destCol = height - 1 - y
            for (x in 0 until width) {
                rotated[x * height + destCol] = packed[rowOff + x]
            }
        }
        return tryDecodeSource(
            reader,
            PlanarYUVLuminanceSource(rotated, height, width, 0, 0, height, width, false)
        )
    }

    fun resolveScannedTarget(raw: String, animals: List<AnimalRecord>): Pair<AnimalRecord?, String> {
        val trimmed = raw.trim()
        if (trimmed.isEmpty()) return null to ""

        val candidates = mutableListOf(trimmed)
        if (trimmed.startsWith("{") && trimmed.endsWith("}")) {
            runCatching {
                val obj = JSONObject(trimmed)
                listOf("id", "animalId", "uuid", "code", "barcode").forEach { key ->
                    val v = obj.optString(key).trim()
                    if (v.isNotEmpty()) candidates.add(v)
                }
            }
        }
        if (trimmed.contains("=", ignoreCase = true)) {
            Regex("(?:animal|id|animalId|uuid|code|barcode)=([A-Za-z0-9_\\-]+)", RegexOption.IGNORE_CASE)
                .find(trimmed)
                ?.groupValues
                ?.getOrNull(1)
                ?.let { candidates.add(it) }
        }
        Regex("TAF-[A-Z0-9]+-[0-9]+", RegexOption.IGNORE_CASE)
            .find(trimmed)
            ?.value
            ?.let { candidates.add(it) }

        for (c in candidates) {
            val match = animals.firstOrNull {
                it.id.equals(c, ignoreCase = true) || it.uuid.equals(c, ignoreCase = true)
            }
            if (match != null) return match to c
        }
        return null to (candidates.lastOrNull() ?: trimmed)
    }
}

@Composable
fun QrBarcodeScannerDialog(
    bn: Boolean,
    title: String = if (bn) "QR ও বারকোড স্ক্যানার" else "QR & Barcode Scanner",
    subtitle: String = if (bn) "পশুর QR ট্যাগ অথবা খাদ্য/ওষুধের বারকোড ক্যামেরার সামনে ধরুন" else "Point camera at an Animal QR code or Inventory barcode",
    onScanned: (String) -> Unit,
    onDismiss: () -> Unit
) {
    val ctx = LocalContext.current
    val latestOnScanned by rememberUpdatedState(onScanned)
    var hasCameraPermission by remember {
        mutableStateOf(
            ContextCompat.checkSelfPermission(ctx, Manifest.permission.CAMERA) == PackageManager.PERMISSION_GRANTED
        )
    }
    var torchEnabled by remember { mutableStateOf(false) }
    var flashSupported by remember { mutableStateOf(false) }
    var cameraError by remember { mutableStateOf("") }
    var manualCode by remember { mutableStateOf("") }
    var statusNote by remember { mutableStateOf("") }
    var activeSession by remember { mutableStateOf<CameraCaptureSession?>(null) }
    var activeBuilder by remember { mutableStateOf<CaptureRequest.Builder?>(null) }

    val permissionLauncher = rememberLauncherForActivityResult(
        ActivityResultContracts.RequestPermission()
    ) { granted ->
        hasCameraPermission = granted
        if (!granted) {
            statusNote = if (bn) "ক্যামেরা অনুমতি না থাকলে গ্যালারি থেকে ছবি বা নিচে কোড লিখুন" else "Grant Camera permission or use Gallery / Manual entry below"
        }
    }

    val imagePickerLauncher = rememberLauncherForActivityResult(
        ActivityResultContracts.GetContent()
    ) { uri ->
        if (uri != null) {
            val decoded = QrBarcodeDecoder.decodeFromUri(ctx, uri)
            if (!decoded.isNullOrBlank()) {
                latestOnScanned(decoded)
            } else {
                statusNote = if (bn) "এই ছবিতে কোনো QR বা বারকোড পাওয়া যায়নি" else "No QR or barcode found in selected image"
            }
        }
    }

    Dialog(
        onDismissRequest = onDismiss,
        properties = DialogProperties(usePlatformDefaultWidth = false)
    ) {
        Card(
            modifier = Modifier
                .fillMaxWidth()
                .padding(horizontal = 16.dp, vertical = 20.dp)
                .imePadding(),
            shape = RoundedCornerShape(24.dp),
            colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surface)
        ) {
            Column(
                modifier = Modifier
                    .verticalScroll(rememberScrollState())
                    .padding(16.dp),
                verticalArrangement = Arrangement.spacedBy(12.dp)
            ) {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Column(modifier = Modifier.weight(1f)) {
                        Text(title, style = MaterialTheme.typography.titleMedium, fontWeight = FontWeight.Bold, maxLines = 1, overflow = TextOverflow.Ellipsis)
                        Text(subtitle, style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                    }
                    IconButton(onClick = onDismiss) {
                        Icon(FarmIcons.Close, contentDescription = "Close")
                    }
                }

                Box(
                    modifier = Modifier
                        .fillMaxWidth()
                        .height(270.dp)
                        .clip(RoundedCornerShape(18.dp))
                        .background(Color(0xFF0B1120)),
                    contentAlignment = Alignment.Center
                ) {
                    if (hasCameraPermission && cameraError.isBlank()) {
                        Camera2QrScannerPreview(
                            onDecoded = { code -> latestOnScanned(code) },
                            onFlashAvailability = { flashSupported = it },
                            onSessionReady = { session, builder ->
                                activeSession = session
                                activeBuilder = builder
                            },
                            onCameraFailure = { err -> cameraError = err }
                        )

                        // Scan Reticle Overlay
                        Canvas(modifier = Modifier.fillMaxSize()) {
                            val boxSize = minOf(size.width, size.height) * 0.64f
                            val left = (size.width - boxSize) / 2f
                            val top = (size.height - boxSize) / 2f
                            val right = left + boxSize
                            val bottom = top + boxSize
                            val cornerLen = 30.dp.toPx()
                            val strokeW = 4.dp.toPx()
                            val teal = Color(0xFF2DD4BF)

                            drawRect(
                                color = Color.White.copy(alpha = 0.16f),
                                topLeft = Offset(left, top),
                                size = androidx.compose.ui.geometry.Size(boxSize, boxSize),
                                style = androidx.compose.ui.graphics.drawscope.Stroke(width = 1.dp.toPx())
                            )
                            // 4 Corner Brackets
                            drawLine(teal, Offset(left, top), Offset(left + cornerLen, top), strokeW, StrokeCap.Round)
                            drawLine(teal, Offset(left, top), Offset(left, top + cornerLen), strokeW, StrokeCap.Round)
                            drawLine(teal, Offset(right - cornerLen, top), Offset(right, top), strokeW, StrokeCap.Round)
                            drawLine(teal, Offset(right, top), Offset(right, top + cornerLen), strokeW, StrokeCap.Round)
                            drawLine(teal, Offset(left, bottom), Offset(left + cornerLen, bottom), strokeW, StrokeCap.Round)
                            drawLine(teal, Offset(left, bottom - cornerLen), Offset(left, bottom), strokeW, StrokeCap.Round)
                            drawLine(teal, Offset(right - cornerLen, bottom), Offset(right, bottom), strokeW, StrokeCap.Round)
                            drawLine(teal, Offset(right, bottom - cornerLen), Offset(right, bottom), strokeW, StrokeCap.Round)

                            // Laser guide line
                            drawLine(
                                color = teal.copy(alpha = 0.78f),
                                start = Offset(left + 12f, top + boxSize / 2f),
                                end = Offset(right - 12f, top + boxSize / 2f),
                                strokeWidth = 2.dp.toPx()
                            )
                        }

                        if (flashSupported) {
                            IconButton(
                                onClick = {
                                    val next = !torchEnabled
                                    torchEnabled = next
                                    val b = activeBuilder
                                    val s = activeSession
                                    if (b != null && s != null) {
                                        runCatching {
                                            b.set(
                                                CaptureRequest.FLASH_MODE,
                                                if (next) CaptureRequest.FLASH_MODE_TORCH else CaptureRequest.FLASH_MODE_OFF
                                            )
                                            s.setRepeatingRequest(b.build(), null, null)
                                        }
                                    }
                                },
                                modifier = Modifier
                                    .align(Alignment.TopEnd)
                                    .padding(10.dp)
                                    .size(40.dp)
                                    .clip(CircleShape)
                                    .background(if (torchEnabled) Color(0xFF0F766E) else Color.Black.copy(alpha = 0.45f))
                            ) {
                                Icon(FarmIcons.FlashOn, contentDescription = "Torch", tint = Color.White, modifier = Modifier.size(20.dp))
                            }
                        }

                        Text(
                            text = if (bn) "QR কোড বা বারকোডের ওপর ধরুন (অফলাইন)" else "Align QR or Barcode inside frame",
                            color = Color.White,
                            style = MaterialTheme.typography.labelSmall,
                            modifier = Modifier
                                .align(Alignment.BottomCenter)
                                .padding(bottom = 10.dp)
                                .clip(RoundedCornerShape(8.dp))
                                .background(Color.Black.copy(alpha = 0.55f))
                                .padding(horizontal = 10.dp, vertical = 4.dp)
                        )
                    } else {
                        Column(
                            modifier = Modifier.padding(20.dp),
                            horizontalAlignment = Alignment.CenterHorizontally,
                            verticalArrangement = Arrangement.spacedBy(10.dp)
                        ) {
                            Icon(FarmIcons.QrCodeScanner, contentDescription = null, tint = Color(0xFF2DD4BF), modifier = Modifier.size(46.dp))
                            Text(
                                text = cameraError.ifBlank {
                                    if (bn) "লাইভ স্ক্যান করতে ক্যামেরার অনুমতি দিন অথবা নিচে গ্যালারি থেকে ছবি নির্বাচন করুন"
                                    else "Enable Camera access to scan live or pick an image below"
                                },
                                color = Color.White,
                                style = MaterialTheme.typography.bodySmall
                            )
                            if (!hasCameraPermission) {
                                Button(
                                    onClick = { permissionLauncher.launch(Manifest.permission.CAMERA) },
                                    colors = ButtonDefaults.buttonColors(containerColor = Color(0xFF0F766E))
                                ) {
                                    Text(if (bn) "ক্যামেরা অনুমতি দিন" else "Allow Camera", color = Color.White)
                                }
                            }
                        }
                    }
                }

                OutlinedButton(
                    onClick = { imagePickerLauncher.launch("image/*") },
                    modifier = Modifier.fillMaxWidth(),
                    shape = RoundedCornerShape(12.dp),
                    border = BorderStroke(1.dp, MaterialTheme.colorScheme.outlineVariant)
                ) {
                    Icon(FarmIcons.ImagePicker, contentDescription = null, modifier = Modifier.size(18.dp))
                    Spacer(Modifier.width(8.dp))
                    Text(
                        text = if (bn) "গ্যালারি ছবি থেকে QR / বারকোড স্ক্যান করুন" else "Scan QR / Barcode from Gallery Image",
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis
                    )
                }

                if (statusNote.isNotBlank()) {
                    Text(
                        text = statusNote,
                        color = MaterialTheme.colorScheme.error,
                        style = MaterialTheme.typography.labelMedium,
                        fontWeight = FontWeight.SemiBold
                    )
                }

                OutlinedTextField(
                    value = manualCode,
                    onValueChange = { manualCode = it },
                    label = { Text(if (bn) "অথবা কোড / ID লিখুন (যেমন TAF-GT-000001)" else "Or enter ID / Barcode manually") },
                    singleLine = true,
                    modifier = Modifier.fillMaxWidth()
                )

                Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    TextButton(
                        onClick = onDismiss,
                        modifier = Modifier.weight(1f)
                    ) {
                        Text(if (bn) "বন্ধ করুন" else "Cancel", maxLines = 1)
                    }
                    Button(
                        onClick = {
                            val code = manualCode.trim()
                            if (code.isNotEmpty()) latestOnScanned(code)
                        },
                        enabled = manualCode.isNotBlank(),
                        modifier = Modifier.weight(1f),
                        shape = RoundedCornerShape(12.dp),
                        colors = ButtonDefaults.buttonColors(containerColor = Color(0xFF0F5132))
                    ) {
                        Text(if (bn) "সাবমিট" else "Apply Code", color = Color.White, maxLines = 1)
                    }
                }
            }
        }
    }
}

@SuppressLint("MissingPermission")
@Composable
private fun Camera2QrScannerPreview(
    onDecoded: (String) -> Unit,
    onFlashAvailability: (Boolean) -> Unit,
    onSessionReady: (CameraCaptureSession, CaptureRequest.Builder) -> Unit,
    onCameraFailure: (String) -> Unit
) {
    val ctx = LocalContext.current
    val decodedOnce = remember { AtomicBoolean(false) }
    val latestOnDecoded by rememberUpdatedState(onDecoded)
    val latestOnFlash by rememberUpdatedState(onFlashAvailability)
    val latestOnSession by rememberUpdatedState(onSessionReady)
    val latestOnFailure by rememberUpdatedState(onCameraFailure)

    val textureView = remember { TextureView(ctx) }

    DisposableEffect(Unit) {
        val bgThread = HandlerThread("QrScannerBg").apply { start() }
        val bgHandler = Handler(bgThread.looper)
        val mainHandler = Handler(Looper.getMainLooper())
        var cameraDevice: CameraDevice? = null
        var captureSession: CameraCaptureSession? = null
        var imageReader: ImageReader? = null
        var lastAnalyzeMs = 0L

        fun closeCamera() {
            runCatching { captureSession?.close() }
            runCatching { cameraDevice?.close() }
            runCatching { imageReader?.close() }
            captureSession = null
            cameraDevice = null
            imageReader = null
        }

        fun configureTransform(viewWidth: Int, viewHeight: Int, previewSize: Size, sensorOrientation: Int) {
            if (viewWidth <= 0 || viewHeight <= 0) return
            val wm = ctx.getSystemService(Context.WINDOW_SERVICE) as? WindowManager
            val rotation = wm?.defaultDisplay?.rotation ?: Surface.ROTATION_0
            val matrix = Matrix()
            val viewRect = RectF(0f, 0f, viewWidth.toFloat(), viewHeight.toFloat())
            val bufferRect = RectF(0f, 0f, previewSize.height.toFloat(), previewSize.width.toFloat())
            val centerX = viewRect.centerX()
            val centerY = viewRect.centerY()

            if (rotation == Surface.ROTATION_90 || rotation == Surface.ROTATION_270) {
                bufferRect.offset(centerX - bufferRect.centerX(), centerY - bufferRect.centerY())
                matrix.setRectToRect(viewRect, bufferRect, Matrix.ScaleToFit.FILL)
                val scale = maxOf(
                    viewHeight.toFloat() / previewSize.height,
                    viewWidth.toFloat() / previewSize.width
                )
                matrix.postScale(scale, scale, centerX, centerY)
                matrix.postRotate((90 * (rotation - 2)).toFloat(), centerX, centerY)
            } else {
                val aspectW = if (sensorOrientation == 90 || sensorOrientation == 270) previewSize.height.toFloat() else previewSize.width.toFloat()
                val aspectH = if (sensorOrientation == 90 || sensorOrientation == 270) previewSize.width.toFloat() else previewSize.height.toFloat()
                val scaleX = viewWidth / aspectW
                val scaleY = viewHeight / aspectH
                val maxScale = maxOf(scaleX, scaleY)
                matrix.setScale((aspectW * maxScale) / viewWidth, (aspectH * maxScale) / viewHeight, centerX, centerY)
                if (rotation == Surface.ROTATION_180) {
                    matrix.postRotate(180f, centerX, centerY)
                }
            }
            mainHandler.post { textureView.setTransform(matrix) }
        }

        fun openCamera(surfaceTexture: SurfaceTexture, viewW: Int, viewH: Int) {
            if (ContextCompat.checkSelfPermission(ctx, Manifest.permission.CAMERA) != PackageManager.PERMISSION_GRANTED) {
                mainHandler.post { latestOnFailure("Camera permission missing") }
                return
            }
            val cm = ctx.getSystemService(Context.CAMERA_SERVICE) as? CameraManager
            if (cm == null) {
                mainHandler.post { latestOnFailure("Camera service unavailable") }
                return
            }
            runCatching {
                val cameraId = cm.cameraIdList.firstOrNull { id ->
                    cm.getCameraCharacteristics(id).get(CameraCharacteristics.LENS_FACING) == CameraCharacteristics.LENS_FACING_BACK
                } ?: cm.cameraIdList.firstOrNull()

                if (cameraId == null) {
                    mainHandler.post { latestOnFailure("No camera hardware detected") }
                    return
                }

                val chars = cm.getCameraCharacteristics(cameraId)
                val flashAvail = chars.get(CameraCharacteristics.FLASH_INFO_AVAILABLE) == true
                val sensorOrientation = chars.get(CameraCharacteristics.SENSOR_ORIENTATION) ?: 90
                mainHandler.post { latestOnFlash(flashAvail) }

                val map = chars.get(CameraCharacteristics.SCALER_STREAM_CONFIGURATION_MAP)
                val previewChoices = map?.getOutputSizes(SurfaceTexture::class.java)?.toList().orEmpty()
                val chosenPreview = previewChoices
                    .filter { it.width in 640..1280 && it.height in 480..960 }
                    .minByOrNull { kotlin.math.abs(it.width * it.height - 960 * 720) }
                    ?: previewChoices.firstOrNull { it.width <= 1280 }
                    ?: Size(640, 480)

                val yuvChoices = map?.getOutputSizes(ImageFormat.YUV_420_888)?.toList().orEmpty()
                val chosenAnalysis = yuvChoices
                    .filter { it.width in 640..1280 && it.height in 480..960 }
                    .minByOrNull { kotlin.math.abs(it.width * it.height - 960 * 720) }
                    ?: chosenPreview

                surfaceTexture.setDefaultBufferSize(chosenPreview.width, chosenPreview.height)
                configureTransform(viewW, viewH, chosenPreview, sensorOrientation)

                val reader = ImageReader.newInstance(chosenAnalysis.width, chosenAnalysis.height, ImageFormat.YUV_420_888, 2)
                imageReader = reader
                reader.setOnImageAvailableListener({ ir ->
                    val image = ir.acquireLatestImage() ?: return@setOnImageAvailableListener
                    try {
                        val now = System.currentTimeMillis()
                        if (decodedOnce.get() || now - lastAnalyzeMs < 200L) return@setOnImageAvailableListener
                        lastAnalyzeMs = now
                        val yPlane = image.planes.firstOrNull() ?: return@setOnImageAvailableListener
                        val buf = yPlane.buffer
                        val bytes = ByteArray(buf.remaining())
                        buf.get(bytes)
                        val result = QrBarcodeDecoder.decodeFromYuvPlane(
                            yBytes = bytes,
                            width = image.width,
                            height = image.height,
                            rowStride = yPlane.rowStride
                        )
                        if (!result.isNullOrBlank() && decodedOnce.compareAndSet(false, true)) {
                            mainHandler.post { latestOnDecoded(result) }
                        }
                    } finally {
                        image.close()
                    }
                }, bgHandler)

                cm.openCamera(cameraId, object : CameraDevice.StateCallback() {
                    override fun onOpened(camera: CameraDevice) {
                        cameraDevice = camera
                        val previewSurface = Surface(surfaceTexture)
                        val analysisSurface = reader.surface
                        runCatching {
                            val reqBuilder = camera.createCaptureRequest(CameraDevice.TEMPLATE_PREVIEW).apply {
                                addTarget(previewSurface)
                                addTarget(analysisSurface)
                                set(CaptureRequest.CONTROL_AF_MODE, CaptureRequest.CONTROL_AF_MODE_CONTINUOUS_PICTURE)
                            }
                            @Suppress("DEPRECATION")
                            camera.createCaptureSession(
                                listOf(previewSurface, analysisSurface),
                                object : CameraCaptureSession.StateCallback() {
                                    override fun onConfigured(session: CameraCaptureSession) {
                                        if (cameraDevice == null) return
                                        captureSession = session
                                        runCatching {
                                            session.setRepeatingRequest(reqBuilder.build(), null, bgHandler)
                                            mainHandler.post { latestOnSession(session, reqBuilder) }
                                        }
                                    }

                                    override fun onConfigureFailed(session: CameraCaptureSession) {
                                        mainHandler.post { latestOnFailure("Camera preview configuration failed") }
                                    }
                                },
                                bgHandler
                            )
                        }.onFailure { err ->
                            mainHandler.post { latestOnFailure(err.message ?: "Camera session failed") }
                        }
                    }

                    override fun onDisconnected(camera: CameraDevice) {
                        camera.close()
                        if (cameraDevice === camera) cameraDevice = null
                    }

                    override fun onError(camera: CameraDevice, error: Int) {
                        camera.close()
                        if (cameraDevice === camera) cameraDevice = null
                        mainHandler.post { latestOnFailure("Camera error ($error)") }
                    }
                }, bgHandler)
            }.onFailure { err ->
                mainHandler.post { latestOnFailure(err.message ?: "Camera initialization error") }
            }
        }

        textureView.surfaceTextureListener = object : TextureView.SurfaceTextureListener {
            override fun onSurfaceTextureAvailable(surface: SurfaceTexture, width: Int, height: Int) {
                openCamera(surface, width, height)
            }

            override fun onSurfaceTextureSizeChanged(surface: SurfaceTexture, width: Int, height: Int) {}
            override fun onSurfaceTextureDestroyed(surface: SurfaceTexture): Boolean {
                closeCamera()
                return true
            }

            override fun onSurfaceTextureUpdated(surface: SurfaceTexture) {}
        }

        if (textureView.isAvailable) {
            textureView.surfaceTexture?.let { st ->
                openCamera(st, textureView.width, textureView.height)
            }
        }

        onDispose {
            closeCamera()
            bgThread.quitSafely()
        }
    }

    AndroidView(
        factory = { textureView },
        modifier = Modifier.fillMaxSize()
    )
}
