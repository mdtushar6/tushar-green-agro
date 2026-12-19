package com.goatfarm.manager

import android.app.Application
import dagger.hilt.android.HiltAndroidApp
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.flow.first
import kotlinx.coroutines.launch

@HiltAndroidApp
class FarmApp : Application() {
    private val appScope = CoroutineScope(Dispatchers.IO + SupervisorJob())

    override fun onCreate() {
        super.onCreate()
        ReminderNotificationChannels.ensureChannels(this)
        appScope.launch {
            val settings = FarmSettingsRepository(this@FarmApp).reminderSettings.first()
            ReminderWorkScheduler.scheduleDailyWork(
                this@FarmApp,
                settings.notificationHour,
                settings.notificationMinute,
                settings.timezoneId
            )
            if (settings.offlineRemindersEnabled) {
                ReminderWorkScheduler.triggerImmediateCheck(this@FarmApp)
            }
        }
    }
}
