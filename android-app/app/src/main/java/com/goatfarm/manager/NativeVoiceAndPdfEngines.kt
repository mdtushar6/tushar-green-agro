package com.goatfarm.manager

import android.content.Context
import android.content.Intent
import android.graphics.Bitmap
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.Paint
import android.graphics.Typeface
import android.graphics.pdf.PdfDocument
import android.os.Bundle
import android.os.CancellationSignal
import android.os.ParcelFileDescriptor
import android.print.PageRange
import android.print.PrintAttributes
import android.print.PrintDocumentAdapter
import android.print.PrintDocumentInfo
import android.print.PrintManager
import android.speech.RecognitionListener
import android.speech.RecognizerIntent
import android.speech.SpeechRecognizer
import android.text.Layout
import android.text.StaticLayout
import android.text.TextPaint
import androidx.core.content.FileProvider
import com.google.zxing.BarcodeFormat
import com.google.zxing.EncodeHintType
import com.google.zxing.MultiFormatWriter
import java.io.File
import java.io.FileInputStream
import java.io.FileOutputStream
import java.util.Locale
import java.util.UUID

/**
 * Custom Automation Rule Engine (§88) — always safety-locked so medical/dosage rules
 * cannot bypass veterinary verification.
 */
data class CustomAutomationRule(
    val id: String = "RULE-${UUID.randomUUID().toString().take(8).uppercase()}",
    val farmId: String,
    val name: String,
    val metric: String, // low_stock_qty, overdue_reminders, active_animals_above
    val threshold: Double,
    val alertBn: String,
    val alertEn: String,
    val enabled: Boolean = true,
    val safetyLocked: Boolean = true
)

data class CustomRuleEvalResult(
    val rule: CustomAutomationRule,
    val triggered: Boolean,
    val currentValue: Double,
    val summaryBn: String,
    val summaryEn: String
)

object CustomAutomationRuleEngine {
    fun evaluateAll(
        rules: List<CustomAutomationRule>,
        state: AndroidFarmUiState
    ): List<CustomRuleEvalResult> {
        val farmId = state.activeFarmId
        val activeAnimals = state.animals.count {
            it.farmId == farmId && !it.archived && it.status.lowercase() !in setOf("sold", "deceased")
        }
        val lowStockCount = state.inventory.count {
            it.farmId == farmId && it.quantity <= it.minAlertQty
        }
        val overdueCount = state.reminderItems.count {
            it.farmId == farmId && it.status == ReminderStatus.OVERDUE.name
        }
        return rules.filter { it.enabled && it.farmId == farmId }.map { rule ->
            val current = when (rule.metric) {
                "low_stock_qty" -> lowStockCount.toDouble()
                "overdue_reminders" -> overdueCount.toDouble()
                "active_animals_above" -> activeAnimals.toDouble()
                else -> 0.0
            }
            val triggered = current >= rule.threshold && rule.threshold > 0.0
            CustomRuleEvalResult(
                rule = rule.copy(safetyLocked = true),
                triggered = triggered,
                currentValue = current,
                summaryBn = if (triggered) "সক্রিয় সতর্কতা: ${rule.alertBn} (বর্তমান: $current ≥ ${rule.threshold})"
                else "স্বাভাবিক (বর্তমান: $current < ${rule.threshold})",
                summaryEn = if (triggered) "Triggered: ${rule.alertEn} (current: $current >= ${rule.threshold})"
                else "Normal (current: $current < ${rule.threshold})"
            )
        }
    }
}

/**
 * Extended Bengali Smart Voice/Text Entry Parser (§82) matching Web centralFarmBrain.ts.
 */
sealed class ParsedBengaliEntry {
    data class Weight(val kg: Double) : ParsedBengaliEntry()
    data class Purchase(val qtyKg: Double, val totalBdt: Double, val unitPriceBdt: Double, val item: String) : ParsedBengaliEntry()
    data class Birth(val offspringCount: Int, val maleCount: Int, val femaleCount: Int) : ParsedBengaliEntry()
    data class Unknown(val raw: String) : ParsedBengaliEntry()
}

object NativeBengaliVoiceHelper {

    fun parseBengaliEntry(raw: String): ParsedBengaliEntry {
        val norm = LinkedHealthAndBrainEngines.normalizeBengaliDigits(raw.trim())
        if (norm.isBlank()) return ParsedBengaliEntry.Unknown(raw)

        // Purchase intent (e.g. "৩ হাজার টাকা দিয়ে ৫০ কেজি ভুট্টা কিনেছি")
        if (norm.contains("কিনেছি") || norm.contains("ক্রয়") || norm.contains("bought", ignoreCase = true)) {
            val thousandMatch = Regex("""(\d+(?:\.\d+)?)\s*(?:হাজার|thousand)""", RegexOption.IGNORE_CASE).find(norm)
            val totalBdt = when {
                thousandMatch != null -> (thousandMatch.groupValues[1].toDoubleOrNull() ?: 0.0) * 1000.0
                else -> Regex("""(\d+(?:\.\d+)?)\s*(?:টাকা|taka|bdt)""", RegexOption.IGNORE_CASE)
                    .find(norm)?.groupValues?.get(1)?.toDoubleOrNull() ?: 0.0
            }
            val qtyKg = Regex("""(\d+(?:\.\d+)?)\s*(?:কেজি|kg)""", RegexOption.IGNORE_CASE)
                .find(norm)?.groupValues?.get(1)?.toDoubleOrNull() ?: 0.0
            val item = when {
                norm.contains("ভুট্টা") -> "ভুট্টা"
                norm.contains("ভুসি") || norm.contains("ভুষি") -> "ভুসি"
                norm.contains("খৈল") -> "খৈল"
                norm.contains("ঘাস") -> "ঘাস"
                else -> "খাদ্য/সামগ্রী"
            }
            val unit = if (qtyKg > 0.0) Math.round((totalBdt / qtyKg) * 100.0) / 100.0 else 0.0
            return ParsedBengaliEntry.Purchase(qtyKg, totalBdt, unit, item)
        }

        // Birth intent (e.g. "দুইটা বাচ্চা, একটা ছেলে একটা মেয়ে")
        if (norm.contains("বাচ্চা") || norm.contains("প্রসব") || norm.contains("kid", ignoreCase = true)) {
            val total = when {
                norm.contains("তিনটা") || norm.contains("৩") || norm.contains("3") -> 3
                norm.contains("দুইটা") || norm.contains("২") || norm.contains("2") -> 2
                else -> 1
            }
            val male = when {
                norm.contains("একটা ছেলে") || norm.contains("১টা ছেলে") -> 1
                norm.contains("দুইটা ছেলে") || norm.contains("২টা ছেলে") -> 2
                else -> 0
            }
            val female = when {
                norm.contains("একটা মেয়ে") || norm.contains("একটা মেয়ে") || norm.contains("১টা মেয়ে") -> 1
                norm.contains("দুইটা মেয়ে") || norm.contains("২টা মেয়ে") -> 2
                else -> 0
            }
            return ParsedBengaliEntry.Birth(total, male, female)
        }

        // Weight intent (e.g. "২২ কেজি ৫০০ গ্রাম")
        val w = LinkedHealthAndBrainEngines.parseWeightKgFromBengali(norm)
        if (w > 0.0) return ParsedBengaliEntry.Weight(w)

        return ParsedBengaliEntry.Unknown(raw)
    }

    /**
     * Starts Android native SpeechRecognizer preferring offline Bengali pack where installed.
     * Falls back cleanly if the device lacks an offline bn-BD model.
     */
    fun startBengaliListening(
        context: Context,
        preferOffline: Boolean = true,
        onResult: (String) -> Unit,
        onError: (String) -> Unit
    ): SpeechRecognizer? {
        if (!SpeechRecognizer.isRecognitionAvailable(context)) {
            onError("এই ডিভাইসে ভয়েস রেকগনিশন পাওয়া যায়নি")
            return null
        }
        val recognizer = SpeechRecognizer.createSpeechRecognizer(context)
        recognizer.setRecognitionListener(object : RecognitionListener {
            override fun onReadyForSpeech(params: Bundle?) = Unit
            override fun onBeginningOfSpeech() = Unit
            override fun onRmsChanged(rmsdB: Float) = Unit
            override fun onBufferReceived(buffer: ByteArray?) = Unit
            override fun onEndOfSpeech() = Unit
            override fun onPartialResults(partialResults: Bundle?) = Unit
            override fun onEvent(eventType: Int, params: Bundle?) = Unit

            override fun onError(error: Int) {
                val msg = when (error) {
                    SpeechRecognizer.ERROR_NO_MATCH -> "কথা বোঝা যায়নি — আবার চেষ্টা করুন"
                    SpeechRecognizer.ERROR_INSUFFICIENT_PERMISSIONS -> "মাইক্রোফোন অনুমতি দিন (RECORD_AUDIO)"
                    SpeechRecognizer.ERROR_NETWORK -> "অফলাইন বাংলা ভয়েস প্যাক নেই বা ইন্টারনেট বন্ধ"
                    else -> "ভয়েস এরর কোড: $error"
                }
                onError(msg)
                recognizer.destroy()
            }

            override fun onResults(results: Bundle?) {
                val text = results?.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION)
                    ?.firstOrNull().orEmpty().trim()
                if (text.isNotEmpty()) onResult(text) else onError("কোনো টেক্সট পাওয়া যায়নি")
                recognizer.destroy()
            }
        })

        val intent = Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH).apply {
            putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM)
            putExtra(RecognizerIntent.EXTRA_LANGUAGE, "bn-BD")
            putExtra(RecognizerIntent.EXTRA_LANGUAGE_PREFERENCE, "bn-BD")
            putExtra(RecognizerIntent.EXTRA_PARTIAL_RESULTS, false)
            putExtra(RecognizerIntent.EXTRA_MAX_RESULTS, 1)
            putExtra(RecognizerIntent.EXTRA_PREFER_OFFLINE, preferOffline)
            putExtra(RecognizerIntent.EXTRA_PROMPT, "বাংলায় বলুন (যেমন: ২২ কেজি ৫০০ গ্রাম)")
        }
        recognizer.startListening(intent)
        return recognizer
    }

    fun buildFallbackSpeechIntent(bn: Boolean): Intent =
        Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH).apply {
            putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM)
            putExtra(RecognizerIntent.EXTRA_LANGUAGE, if (bn) "bn-BD" else Locale.US.toLanguageTag())
            putExtra(RecognizerIntent.EXTRA_PREFER_OFFLINE, true)
            putExtra(
                RecognizerIntent.EXTRA_PROMPT,
                if (bn) "তুষার গ্রিন এগ্রো — বাংলায় বলুন" else "Tushar Green Agro — Speak now"
            )
        }
}

/**
 * Native Android PDF Invoice & QR/Code-128 Ear-Tag Print Sheet Generator.
 * Uses Android's built-in StaticLayout (HarfBuzz/ICU shaping with system Noto Sans Bengali)
 * so Bengali conjuncts render properly with zero tofu boxes.
 */
object NativeBengaliPdfEngine {

    private fun drawTextBlock(
        canvas: Canvas,
        text: String,
        x: Float,
        y: Float,
        width: Int,
        textSize: Float,
        bold: Boolean = false,
        color: Int = Color.BLACK
    ): Float {
        val paint = TextPaint(Paint.ANTI_ALIAS_FLAG).apply {
            this.color = color
            this.textSize = textSize
            this.typeface = if (bold) Typeface.DEFAULT_BOLD else Typeface.DEFAULT
        }
        val layout = StaticLayout.Builder
            .obtain(text, 0, text.length, paint, width.coerceAtLeast(40))
            .setAlignment(Layout.Alignment.ALIGN_NORMAL)
            .build()
        canvas.save()
        canvas.translate(x, y)
        layout.draw(canvas)
        canvas.restore()
        return y + layout.height
    }

    private fun renderBarcodeBitmap(
        content: String,
        format: BarcodeFormat,
        width: Int,
        height: Int
    ): Bitmap? = runCatching {
        val hints = mapOf(EncodeHintType.MARGIN to 1)
        val matrix = MultiFormatWriter().encode(content, format, width, height, hints)
        val bmp = Bitmap.createBitmap(matrix.width, matrix.height, Bitmap.Config.RGB_565)
        for (x in 0 until matrix.width) {
            for (y in 0 until matrix.height) {
                bmp.setPixel(x, y, if (matrix.get(x, y)) Color.BLACK else Color.WHITE)
            }
        }
        bmp
    }.getOrNull()

    fun generateFinanceInvoicePdf(
        context: Context,
        farmName: String,
        invoiceId: String,
        dateIso: String,
        transactions: List<FinanceTx>,
        bn: Boolean
    ): File {
        val doc = PdfDocument()
        val pageInfo = PdfDocument.PageInfo.Builder(595, 842, 1).create() // A4 72dpi
        val page = doc.startPage(pageInfo)
        val c = page.canvas
        c.drawColor(Color.WHITE)

        val primary = Color.parseColor("#075E45")
        val headerPaint = Paint().apply { color = primary }
        c.drawRect(0f, 0f, 595f, 84f, headerPaint)

        drawTextBlock(c, farmName, 36f, 18f, 520, 20f, bold = true, color = Color.WHITE)
        drawTextBlock(
            c,
            if (bn) "আয়-ব্যয় ও বিক্রয় ইনভয়েস · আইডি: $invoiceId · তারিখ: $dateIso"
            else "Finance & Sales Invoice · ID: $invoiceId · Date: $dateIso",
            36f, 48f, 520, 11f, color = Color.WHITE
        )

        var y = 108f
        var totalIncome = 0.0
        var totalExpense = 0.0
        val linePaint = Paint().apply { color = Color.LTGRAY; strokeWidth = 1f }

        for (tx in transactions.take(22)) {
            if (tx.kind.equals("income", ignoreCase = true)) totalIncome += tx.amount
            else totalExpense += tx.amount
            val sign = if (tx.kind.equals("income", ignoreCase = true)) "+" else "-"
            val row = "${tx.date} | ${tx.category} — ${tx.description} | $sign৳${"%.0f".format(tx.amount)}"
            y = drawTextBlock(c, row, 36f, y, 523, 11f) + 6f
            c.drawLine(36f, y, 559f, y, linePaint)
            y += 6f
            if (y > 720f) break
        }

        val net = totalIncome - totalExpense
        y += 12f
        y = drawTextBlock(
            c,
            if (bn) "মোট আয়: ৳${"%.0f".format(totalIncome)}   ·   মোট ব্যয়: ৳${"%.0f".format(totalExpense)}   ·   নিট লাভ/ক্ষতি: ৳${"%.0f".format(net)}"
            else "Total Income: ৳${"%.0f".format(totalIncome)}   ·   Total Expense: ৳${"%.0f".format(totalExpense)}   ·   Net: ৳${"%.0f".format(net)}",
            36f, y, 523, 13f, bold = true, color = primary
        )
        drawTextBlock(
            c,
            if (bn) "তুষার গ্রিন এগ্রো — অফলাইন PDF ইনভয়েস জেনারেটর (স্থায়ী রেকর্ড)"
            else "Tushar Green Agro — Offline PDF Invoice Generator",
            36f, 795f, 523, 9f, color = Color.DKGRAY
        )

        doc.finishPage(page)
        val outDir = File(context.cacheDir, "pdfs").apply { mkdirs() }
        val outFile = File(outDir, "TGA-Invoice-$invoiceId.pdf")
        FileOutputStream(outFile).use { doc.writeTo(it) }
        doc.close()
        return outFile
    }

    fun generateAnimalQrTagSheetPdf(
        context: Context,
        farmName: String,
        animals: List<AnimalRecord>,
        bn: Boolean
    ): File {
        val doc = PdfDocument()
        val perPage = 6
        val chunks = animals.ifEmpty { emptyList() }.chunked(perPage).ifEmpty { listOf(emptyList()) }

        chunks.forEachIndexed { pageIdx, group ->
            val pageInfo = PdfDocument.PageInfo.Builder(595, 842, pageIdx + 1).create()
            val page = doc.startPage(pageInfo)
            val c = page.canvas
            c.drawColor(Color.WHITE)

            drawTextBlock(
                c,
                if (bn) "$farmName — স্থায়ী QR ও Code-128 কানের ট্যাগ শিট"
                else "$farmName — Permanent QR & Code-128 Ear-Tag Sheet",
                32f, 22f, 530, 15f, bold = true, color = Color.parseColor("#075E45")
            )

            val boxPaint = Paint().apply {
                style = Paint.Style.STROKE
                strokeWidth = 1.5f
                color = Color.parseColor("#075E45")
            }

            group.forEachIndexed { i, animal ->
                val col = i % 2
                val row = i / 2
                val left = 32f + col * 272f
                val top = 66f + row * 246f
                c.drawRoundRect(left, top, left + 256f, top + 228f, 12f, 12f, boxPaint)

                drawTextBlock(c, animal.name, left + 12f, top + 10f, 232, 13f, bold = true)
                drawTextBlock(c, "${animal.id} · ${animal.speciesId}", left + 12f, top + 30f, 232, 10f, color = Color.DKGRAY)

                renderBarcodeBitmap(animal.id, BarcodeFormat.QR_CODE, 110, 110)?.let { qr ->
                    c.drawBitmap(qr, left + 73f, top + 50f, null)
                }
                renderBarcodeBitmap(animal.id, BarcodeFormat.CODE_128, 220, 40)?.let { bar ->
                    c.drawBitmap(bar, left + 18f, top + 170f, null)
                }
                drawTextBlock(c, animal.id, left + 12f, top + 211f, 232, 9f, color = Color.BLACK)
            }

            doc.finishPage(page)
        }

        val outDir = File(context.cacheDir, "pdfs").apply { mkdirs() }
        val outFile = File(outDir, "TGA-QR-Tags-${FarmCalculators.todayDhaka()}.pdf")
        FileOutputStream(outFile).use { doc.writeTo(it) }
        doc.close()
        return outFile
    }

    fun sharePdf(context: Context, file: File, subject: String) {
        val uri = FileProvider.getUriForFile(context, "${context.packageName}.fileprovider", file)
        val intent = Intent(Intent.ACTION_SEND).apply {
            type = "application/pdf"
            putExtra(Intent.EXTRA_STREAM, uri)
            putExtra(Intent.EXTRA_SUBJECT, subject)
            addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
        }
        context.startActivity(Intent.createChooser(intent, subject).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
    }

    fun printPdf(context: Context, file: File, jobName: String) {
        val pm = context.getSystemService(Context.PRINT_SERVICE) as? PrintManager ?: return
        pm.print(
            jobName,
            object : PrintDocumentAdapter() {
                override fun onLayout(
                    oldAttributes: PrintAttributes?,
                    newAttributes: PrintAttributes?,
                    cancellationSignal: CancellationSignal?,
                    callback: LayoutResultCallback,
                    extras: Bundle?
                ) {
                    if (cancellationSignal?.isCanceled == true) {
                        callback.onLayoutCancelled()
                        return
                    }
                    val info = PrintDocumentInfo.Builder(file.name)
                        .setContentType(PrintDocumentInfo.CONTENT_TYPE_DOCUMENT)
                        .build()
                    callback.onLayoutFinished(info, true)
                }

                override fun onWrite(
                    pages: Array<out PageRange>?,
                    destination: ParcelFileDescriptor,
                    cancellationSignal: CancellationSignal?,
                    callback: WriteResultCallback
                ) {
                    runCatching {
                        FileInputStream(file).use { input ->
                            FileOutputStream(destination.fileDescriptor).use { output ->
                                input.copyTo(output)
                            }
                        }
                        callback.onWriteFinished(arrayOf(PageRange.ALL_PAGES))
                    }.onFailure { err ->
                        callback.onWriteFailed(err.message)
                    }
                }
            },
            null
        )
    }
}
