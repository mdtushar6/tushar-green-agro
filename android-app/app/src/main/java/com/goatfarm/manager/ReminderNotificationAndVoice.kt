package com.goatfarm.manager

import android.Manifest
import android.app.AlarmManager
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.media.AudioManager
import android.os.Build
import android.speech.tts.TextToSpeech
import androidx.core.app.NotificationCompat
import androidx.core.content.ContextCompat
import androidx.work.CoroutineWorker
import androidx.work.ExistingPeriodicWorkPolicy
import androidx.work.ExistingWorkPolicy
import androidx.work.OneTimeWorkRequestBuilder
import androidx.work.PeriodicWorkRequestBuilder
import androidx.work.WorkManager
import androidx.work.WorkerParameters
import androidx.work.workDataOf
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.flow.first
import kotlinx.coroutines.launch
import org.json.JSONObject
import java.time.Duration
import java.time.ZoneId
import java.time.ZonedDateTime
import java.util.Locale
import java.util.UUID
import java.util.concurrent.TimeUnit

object ReminderNotificationChannels {
    const val CHANNEL_DAILY_REMINDERS = "tushar_agro_daily_reminders_v2"
    const val CHANNEL_OVERDUE_ALERTS = "tushar_agro_overdue_alerts_v2"
    const val EXTRA_OPEN_REMINDER_GROUP = "extra_open_reminder_group"
    const val EXTRA_OPEN_REMINDERS_TAB = "extra_open_reminders_tab"
    const val ACTION_SNOOZE_GROUP = "com.goatfarm.manager.ACTION_SNOOZE_GROUP"
    const val ACTION_DAILY_ALARM = "com.goatfarm.manager.ACTION_DAILY_REMINDER_ALARM"
    const val KEY_FORCE_NOTIFY_NOW = "key_force_notify_now"
    const val EXTRA_GROUP_KEY = "extra_group_key"
    const val EXTRA_NOTIF_ID = "extra_notif_id"

    fun ensureChannels(context: Context) {
        val manager = context.getSystemService(Context.NOTIFICATION_SERVICE) as? NotificationManager ?: return
        val daily = NotificationChannel(
            CHANNEL_DAILY_REMINDERS,
            "Tushar Agro Daily Reminders",
            NotificationManager.IMPORTANCE_HIGH
        ).apply {
            description = "দৈনিক টিকা, স্বাস্থ্য, প্রসব ও খামার রিমাইন্ডার"
        }
        val overdue = NotificationChannel(
            CHANNEL_OVERDUE_ALERTS,
            "Overdue Vaccination & Health Alerts",
            NotificationManager.IMPORTANCE_HIGH
        ).apply {
            description = "সময় উত্তীর্ণ টিকা ও জরুরি সতর্কতা"
        }
        manager.createNotificationChannel(daily)
        manager.createNotificationChannel(overdue)
    }

    fun hasNotificationPermission(context: Context): Boolean {
        return if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            ContextCompat.checkSelfPermission(
                context,
                Manifest.permission.POST_NOTIFICATIONS
            ) == PackageManager.PERMISSION_GRANTED
        } else {
            true
        }
    }
}

object BanglaVoiceSpeaker {
    @Volatile
    private var tts: TextToSpeech? = null
    @Volatile
    private var ready: Boolean = false
    @Volatile
    private var lastSignature: String = ""
    @Volatile
    private var lastSpokenAtMs: Long = 0L

    fun speak(
        context: Context,
        text: String,
        languageCode: String = "BN",
        forceSpeak: Boolean = false
    ): Boolean {
        if (text.isBlank()) return false
        val audioManager = context.getSystemService(Context.AUDIO_SERVICE) as? AudioManager
        if (!forceSpeak && audioManager != null && audioManager.ringerMode != AudioManager.RINGER_MODE_NORMAL) {
            // Respect silent / vibrate mode silently
            return false
        }
        val nowMs = System.currentTimeMillis()
        val sig = "$languageCode|$text"
        if (!forceSpeak && sig == lastSignature && nowMs - lastSpokenAtMs < 60_000L) {
            // Prevent duplicate voice output
            return false
        }
        lastSignature = sig
        lastSpokenAtMs = nowMs

        return runCatching {
            val appCtx = context.applicationContext
            val targetLocale = if (languageCode.equals("EN", ignoreCase = true)) {
                Locale.US
            } else {
                Locale("bn", "BD")
            }

            if (tts == null) {
                var instance: TextToSpeech? = null
                instance = TextToSpeech(appCtx) { status ->
                    if (status == TextToSpeech.SUCCESS) {
                        ready = true
                        val inst = instance ?: return@TextToSpeech
                        val res = inst.setLanguage(targetLocale)
                        if (res == TextToSpeech.LANG_MISSING_DATA || res == TextToSpeech.LANG_NOT_SUPPORTED) {
                            inst.setLanguage(Locale("bn"))
                        }
                        inst.setSpeechRate(0.95f)
                        inst.speak(text, TextToSpeech.QUEUE_ADD, null, "TAF-${UUID.randomUUID()}")
                    }
                }
                tts = instance
            } else if (ready) {
                val inst = tts!!
                val res = inst.setLanguage(targetLocale)
                if (res == TextToSpeech.LANG_MISSING_DATA || res == TextToSpeech.LANG_NOT_SUPPORTED) {
                    inst.setLanguage(Locale("bn"))
                }
                inst.setSpeechRate(0.95f)
                inst.speak(text, TextToSpeech.QUEUE_ADD, null, "TAF-${UUID.randomUUID()}")
            }
            true
        }.getOrDefault(false)
    }

    fun testVoice(context: Context, bn: Boolean): Boolean {
        val sample = if (bn) {
            "তুষার গ্রিন এগ্রো ভয়েস রিমাইন্ডার সক্রিয় আছে। আজকের টিকা ও খামারের কাজ পরীক্ষা করুন।"
        } else {
            "Tushar Green Agro voice reminder is active. Please check today's tasks."
        }
        return speak(context, sample, if (bn) "BN" else "EN", forceSpeak = true)
    }
}

object ReminderWorkScheduler {
    private const val DAILY_EXACT_WORK = "tushar_agro_daily_12pm_worker"
    private const val PERIODIC_BACKUP_WORK = "tushar_agro_periodic_safety_worker"

    fun computeDelayUntilNextScheduledTimeMillis(
        hour: Int,
        minute: Int,
        timezoneId: String
    ): Long {
        val zone = runCatching { ZoneId.of(timezoneId) }.getOrElse { ZoneId.of("Asia/Dhaka") }
        val now = ZonedDateTime.now(zone)
        var target = now.withHour(hour.coerceIn(0, 23)).withMinute(minute.coerceIn(0, 59)).withSecond(0).withNano(0)
        if (!target.isAfter(now)) {
            target = target.plusDays(1)
        }
        return Duration.between(now, target).toMillis().coerceAtLeast(60_000L)
    }

    fun scheduleDailyWork(
        context: Context,
        hour: Int = 12,
        minute: Int = 0,
        timezoneId: String = "Asia/Dhaka"
    ) {
        val appCtx = context.applicationContext
        val wm = WorkManager.getInstance(appCtx)
        val delayMs = computeDelayUntilNextScheduledTimeMillis(hour, minute, timezoneId)

        val oneTime = OneTimeWorkRequestBuilder<FarmReminderWorker>()
            .setInitialDelay(delayMs, TimeUnit.MILLISECONDS)
            .build()
        wm.enqueueUniqueWork(DAILY_EXACT_WORK, ExistingWorkPolicy.REPLACE, oneTime)

        val periodic = PeriodicWorkRequestBuilder<FarmReminderWorker>(12, TimeUnit.HOURS).build()
        wm.enqueueUniquePeriodicWork(PERIODIC_BACKUP_WORK, ExistingPeriodicWorkPolicy.KEEP, periodic)

        // Doze-tolerant AlarmManager wake-up backup (no SCHEDULE_EXACT_ALARM permission required)
        runCatching {
            val alarmManager = appCtx.getSystemService(Context.ALARM_SERVICE) as? AlarmManager ?: return@runCatching
            val alarmIntent = Intent(appCtx, ReminderActionReceiver::class.java).apply {
                action = ReminderNotificationChannels.ACTION_DAILY_ALARM
            }
            val pi = PendingIntent.getBroadcast(
                appCtx,
                19001,
                alarmIntent,
                PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
            )
            alarmManager.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, System.currentTimeMillis() + delayMs, pi)
        }
    }

    fun triggerImmediateCheck(context: Context, forceNotifyNow: Boolean = false) {
        val oneTime = OneTimeWorkRequestBuilder<FarmReminderWorker>()
            .setInputData(workDataOf(ReminderNotificationChannels.KEY_FORCE_NOTIFY_NOW to forceNotifyNow))
            .build()
        WorkManager.getInstance(context.applicationContext)
            .enqueueUniqueWork("tushar_agro_immediate_reconcile", ExistingWorkPolicy.REPLACE, oneTime)
    }
}

class FarmReminderWorker(
    appContext: Context,
    workerParams: WorkerParameters
) : CoroutineWorker(appContext, workerParams) {

    override suspend fun doWork(): Result {
        val ctx = applicationContext
        val repo = FarmSettingsRepository(ctx)
        val settings = repo.reminderSettings.first()

        // Re-schedule next day 12:00 PM Asia/Dhaka run automatically
        ReminderWorkScheduler.scheduleDailyWork(
            ctx,
            settings.notificationHour,
            settings.notificationMinute,
            settings.timezoneId
        )

        if (!settings.offlineRemindersEnabled) return Result.success()

        val db = FarmRoomDatabase.getInstance(ctx)
        val dao = db.smartReminderDao()
        val today = SmartReminderEngine.todayIso(settings.timezoneId)

        // 0. Load stored animals to resolve real animal names & keep seasonal/age schedules generated even when app stays closed
        val animalDocs = db.documentDao().getAll().filter { it.collection == "animals" }
        val animalNamesById = mutableMapOf<String, String>()
        val loadedAnimals = mutableListOf<AnimalRecord>()
        for (doc in animalDocs) {
            runCatching {
                val obj = JSONObject(doc.payloadJson)
                val id = obj.optString("id", doc.id).ifBlank { doc.id }
                val name = obj.optString("name", "").trim()
                if (name.isNotBlank()) animalNamesById[id] = name
                loadedAnimals.add(
                    AnimalRecord(
                        id = id,
                        farmId = doc.farmId,
                        speciesId = obj.optString("speciesId", "goat"),
                        breed = obj.optString("breed", ""),
                        name = name.ifBlank { id },
                        gender = obj.optString("gender", "female"),
                        color = obj.optString("color", ""),
                        dob = obj.optString("dob", ""),
                        birthWeightKg = obj.optDouble("birthWeightKg", 0.0),
                        currentWeightKg = obj.optDouble("currentWeightKg", 0.0),
                        purchaseDate = obj.optString("purchaseDate", ""),
                        purchasePrice = obj.optDouble("purchasePrice", 0.0),
                        estimatedMarketValue = obj.optDouble("estimatedMarketValue", 0.0),
                        motherId = obj.optString("motherId", ""),
                        fatherId = obj.optString("fatherId", ""),
                        owner = obj.optString("owner", ""),
                        location = obj.optString("location", ""),
                        status = obj.optString("status", "active"),
                        notes = obj.optString("notes", ""),
                        uuid = obj.optString("uuid", id),
                        archived = obj.optBoolean("archived", false),
                        acquisitionSource = obj.optString("acquisitionSource", "birth")
                    )
                )
            }
        }

        val allReminders = dao.getAllReminders().toMutableList()
        if (loadedAnimals.isNotEmpty()) {
            val allVacs = dao.getAllVaccinations()
            val generatedMissing = mutableListOf<ReminderItemEntity>()
            for (animal in loadedAnimals) {
                generatedMissing.addAll(
                    SmartReminderEngine.generateAnimalScheduleReminders(
                        farmId = animal.farmId,
                        animal = animal,
                        allAnimals = loadedAnimals,
                        existingVaccinations = allVacs,
                        existingReminders = allReminders + generatedMissing,
                        leadDays = settings.leadDays,
                        todayIso = today
                    )
                )
            }
            if (generatedMissing.isNotEmpty()) {
                generatedMissing.forEach { dao.insertIgnore(it) }
                allReminders.addAll(generatedMissing)
            }

            // Part T (§113–130): Auto-generate linked -15d pre-vaccine & kid(1m)/adult(2m) deworming review cards
            val farmIds = loadedAnimals.map { it.farmId }.distinct()
            val linkedDeworm = mutableListOf<ReminderItemEntity>()
            for (fid in farmIds) {
                linkedDeworm.addAll(
                    LinkedHealthAndBrainEngines.generateLinkedDewormReviewReminders(
                        farmId = fid,
                        animals = loadedAnimals,
                        existingReminders = allReminders + linkedDeworm,
                        todayIso = today
                    )
                )
            }
            if (linkedDeworm.isNotEmpty()) {
                linkedDeworm.forEach { dao.insertIgnore(it) }
                allReminders.addAll(linkedDeworm)
            }
        }

        // 1. Automatic midnight transition & overdue carry-forward preserving originalDueDate
        val reconciled = SmartReminderEngine.reconcileDailyReminders(allReminders, today)
        if (reconciled != allReminders) {
            dao.upsertAll(reconciled)
        }

        val forceNotifyNow = inputData.getBoolean(ReminderNotificationChannels.KEY_FORCE_NOTIFY_NOW, false)
        val reachedScheduledTime = SmartReminderEngine.isNowPastOrAtScheduledTime(
            timezoneId = settings.timezoneId,
            scheduledHour = settings.notificationHour,
            scheduledMinute = settings.notificationMinute
        )
        if (!forceNotifyNow && !reachedScheduledTime) {
            return Result.success()
        }

        if (!ReminderNotificationChannels.hasNotificationPermission(ctx)) {
            return Result.success()
        }
        ReminderNotificationChannels.ensureChannels(ctx)
        val manager = ctx.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager

        // 2. Filter items active within notification lead window (daily from 30d before by default) and enabled category
        val eligibleToNotify = reconciled.filter { item ->
            item.category in settings.enabledCategories &&
                SmartReminderEngine.isNotificationEligibleToday(
                    item = item,
                    todayIso = today,
                    leadDays = settings.leadDays,
                    duplicateNotificationsEnabled = settings.duplicateNotificationsEnabled,
                    repeatFrequency = settings.repeatFrequency
                )
        }

        if (eligibleToNotify.isEmpty()) return Result.success()

        val clusters = SmartReminderEngine.groupReminders(
            eligibleToNotify,
            today,
            groupIdentical = settings.groupIdenticalReminders
        ).filter { it.activeItems.isNotEmpty() }

        val voicePhrases = mutableListOf<String>()

        clusters.forEach { cluster ->
            val notifId = (cluster.groupKey.hashCode() and 0x7FFFFFFF).coerceAtLeast(2000)
            val channelId = if (cluster.isOverdue) {
                ReminderNotificationChannels.CHANNEL_OVERDUE_ALERTS
            } else {
                ReminderNotificationChannels.CHANNEL_DAILY_REMINDERS
            }

            val phaseBn = SmartReminderEngine.alertPhaseLabel(cluster.daysRemaining, bn = true)
            val namesOnly = SmartReminderEngine.formatAnimalNamesOnly(cluster.activeItems, animalNamesById, bn = true, maxNames = 6)
            val speciesNamesDetailed = SmartReminderEngine.formatSpeciesAnimalNames(
                cluster.speciesAnimalIds,
                animalNamesById,
                bn = true,
                includeIds = true
            )
            val dueFormatted = SmartReminderEngine.formatDisplayDate(cluster.originalDueDate)
            val title = "Tushar Green Agro · ${cluster.titleBn}"
            val bodyShort = "$phaseBn · ${cluster.remainingCount}টি পশু: $namesOnly · $dueFormatted"
            val noteSnippet = cluster.activeItems.firstOrNull()?.notes?.trim().orEmpty().take(160)
            val bigText = buildString {
                append("$phaseBn · ${cluster.remainingCount}টি পশু")
                if (speciesNamesDetailed.isNotBlank()) append(" ($speciesNamesDetailed)")
                append("\nনির্ধারিত তারিখ: $dueFormatted")
                if (noteSnippet.isNotBlank()) append("\n$noteSnippet")
                append("\nটিক দিতে ট্যাপ করুন। টিক না দেওয়া পশুর রিমাইন্ডার আগামীকাল আবার আসবে।")
            }

            val openIntent = Intent(ctx, MainActivity::class.java).apply {
                flags = Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_SINGLE_TOP
                putExtra(ReminderNotificationChannels.EXTRA_OPEN_REMINDERS_TAB, true)
                putExtra(ReminderNotificationChannels.EXTRA_OPEN_REMINDER_GROUP, cluster.groupKey)
            }
            val openPending = PendingIntent.getActivity(
                ctx,
                notifId,
                openIntent,
                PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
            )

            val snoozeIntent = Intent(ctx, ReminderActionReceiver::class.java).apply {
                action = ReminderNotificationChannels.ACTION_SNOOZE_GROUP
                putExtra(ReminderNotificationChannels.EXTRA_GROUP_KEY, cluster.groupKey)
                putExtra(ReminderNotificationChannels.EXTRA_NOTIF_ID, notifId)
            }
            val snoozePending = PendingIntent.getBroadcast(
                ctx,
                notifId + 1,
                snoozeIntent,
                PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
            )

            val notif = NotificationCompat.Builder(ctx, channelId)
                .setSmallIcon(R.drawable.ic_farm_notification)
                .setColor(0xFF075E45.toInt())
                .setContentTitle(title)
                .setContentText(bodyShort)
                .setStyle(NotificationCompat.BigTextStyle().bigText(bigText))
                .setPriority(NotificationCompat.PRIORITY_HIGH)
                .setAutoCancel(true)
                .setContentIntent(openPending)
                .addAction(0, "টিক দিন / দেখুন", openPending)
                .addAction(0, "১ দিন স্নুজ", snoozePending)
                .build()

            manager.notify(notifId, notif)

            // Mark lastNotifiedDate = today so duplicate notifications never fire same day
            val updatedItems = cluster.activeItems.map { it.copy(lastNotifiedDate = today) }
            dao.upsertAll(updatedItems)

            val spokenSummary = "${cluster.titleBn}, ${cluster.remainingCount}টি পশু: $namesOnly, তারিখ $dueFormatted"
            voicePhrases.add(spokenSummary)

            dao.insertNotificationLog(
                NotificationLogEntity(
                    id = "LOG-${UUID.randomUUID().toString().take(8).uppercase()}",
                    farmId = cluster.activeItems.first().farmId,
                    groupKey = cluster.groupKey,
                    scheduledDate = cluster.originalDueDate,
                    deliveredAtIso = FarmCalculators.nowDhakaIso(),
                    title = title,
                    message = bodyShort,
                    animalIdsCsv = cluster.activeItems.joinToString(",") { it.animalId },
                    category = cluster.category.name,
                    voiceSpoken = settings.voiceReminderEnabled,
                    actionTaken = "DELIVERED"
                )
            )
        }

        if (settings.voiceReminderEnabled && voicePhrases.isNotEmpty()) {
            val combinedVoice = "তুষার এগ্রো ফার্ম রিমাইন্ডার। " + voicePhrases.take(3).joinToString("। ")
            BanglaVoiceSpeaker.speak(ctx, combinedVoice, settings.voiceLanguage)
        }

        return Result.success()
    }
}

class BootAndTimeChangeReceiver : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent) {
        val pendingResult = goAsync()
        CoroutineScope(Dispatchers.IO + SupervisorJob()).launch {
            try {
                val repo = FarmSettingsRepository(context)
                val settings = repo.reminderSettings.first()
                ReminderWorkScheduler.scheduleDailyWork(
                    context,
                    settings.notificationHour,
                    settings.notificationMinute,
                    settings.timezoneId
                )
                ReminderWorkScheduler.triggerImmediateCheck(context)
            } finally {
                pendingResult.finish()
            }
        }
    }
}

class ReminderActionReceiver : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent) {
        if (intent.action == ReminderNotificationChannels.ACTION_DAILY_ALARM) {
            val pendingResult = goAsync()
            CoroutineScope(Dispatchers.IO + SupervisorJob()).launch {
                try {
                    val settings = FarmSettingsRepository(context).reminderSettings.first()
                    ReminderWorkScheduler.scheduleDailyWork(
                        context,
                        settings.notificationHour,
                        settings.notificationMinute,
                        settings.timezoneId
                    )
                    if (settings.offlineRemindersEnabled) {
                        ReminderWorkScheduler.triggerImmediateCheck(context)
                    }
                } finally {
                    pendingResult.finish()
                }
            }
            return
        }
        if (intent.action != ReminderNotificationChannels.ACTION_SNOOZE_GROUP) return
        val groupKey = intent.getStringExtra(ReminderNotificationChannels.EXTRA_GROUP_KEY) ?: return
        val notifId = intent.getIntExtra(ReminderNotificationChannels.EXTRA_NOTIF_ID, -1)
        val pendingResult = goAsync()
        CoroutineScope(Dispatchers.IO + SupervisorJob()).launch {
            try {
                val repo = FarmSettingsRepository(context)
                val settings = repo.reminderSettings.first()
                val today = SmartReminderEngine.todayIso(settings.timezoneId)
                val tomorrow = SmartReminderEngine.addDays(today, 1)
                val dao = FarmRoomDatabase.getInstance(context).smartReminderDao()
                val matching = dao.getAllReminders().filter {
                    it.groupKey == groupKey && !SmartReminderEngine.isTerminalStatus(it.status)
                }
                if (matching.isNotEmpty()) {
                    // Snooze preserves originalDueDate strictly!
                    dao.upsertAll(
                        matching.map {
                            it.copy(
                                status = ReminderStatus.SNOOZED.name,
                                snoozedUntilDate = tomorrow
                            )
                        }
                    )
                    dao.insertNotificationLog(
                        NotificationLogEntity(
                            id = "LOG-${UUID.randomUUID().toString().take(8).uppercase()}",
                            farmId = matching.first().farmId,
                            groupKey = groupKey,
                            scheduledDate = matching.first().originalDueDate,
                            deliveredAtIso = FarmCalculators.nowDhakaIso(),
                            title = matching.first().titleBn,
                            message = "Snoozed until $tomorrow (Original due: ${matching.first().originalDueDate})",
                            animalIdsCsv = matching.joinToString(",") { it.animalId },
                            category = matching.first().category,
                            voiceSpoken = false,
                            actionTaken = "SNOOZED"
                        )
                    )
                }
                if (notifId > 0) {
                    (context.getSystemService(Context.NOTIFICATION_SERVICE) as? NotificationManager)?.cancel(notifId)
                }
            } finally {
                pendingResult.finish()
            }
        }
    }
}
