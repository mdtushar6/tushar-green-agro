package com.goatfarm.manager

import androidx.test.core.app.ApplicationProvider
import androidx.test.ext.junit.runners.AndroidJUnit4
import androidx.work.ListenableWorker
import androidx.work.testing.TestListenableWorkerBuilder
import androidx.work.workDataOf
import kotlinx.coroutines.test.runTest
import org.junit.Assert.assertEquals
import org.junit.Test
import org.junit.runner.RunWith

@RunWith(AndroidJUnit4::class)
class FarmWorkManagerTest {

    @Test
    fun farmReminderWorkerExecutesSuccessfullyOfflineAndIsIdempotent() = runTest {
        val context = ApplicationProvider.getApplicationContext<android.content.Context>()
        val input = workDataOf(ReminderNotificationChannels.KEY_FORCE_NOTIFY_NOW to false)

        val workerFirst = TestListenableWorkerBuilder<FarmReminderWorker>(context)
            .setInputData(input)
            .build()
        val result1 = workerFirst.doWork()
        assertEquals(ListenableWorker.Result.success(), result1)

        // Repeat immediately -> must remain idempotent without crashing or throwing
        val workerSecond = TestListenableWorkerBuilder<FarmReminderWorker>(context)
            .setInputData(input)
            .build()
        val result2 = workerSecond.doWork()
        assertEquals(ListenableWorker.Result.success(), result2)
    }
}
