package com.goatfarm.manager

import androidx.room.Room
import androidx.test.core.app.ApplicationProvider
import androidx.test.ext.junit.runners.AndroidJUnit4
import kotlinx.coroutines.test.runTest
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Test
import org.junit.runner.RunWith

@RunWith(AndroidJUnit4::class)
class FarmRoomDatabaseTest {

    private lateinit var db: FarmRoomDatabase

    @Before
    fun setup() {
        db = Room.inMemoryDatabaseBuilder(
            ApplicationProvider.getApplicationContext(),
            FarmRoomDatabase::class.java
        ).allowMainThreadQueries().build()
    }

    @After
    fun teardown() {
        db.close()
    }

    @Test
    fun reminderInsertIgnorePreventsDuplicatesForSameAnimalVaccineDate() = runTest {
        val dao = db.smartReminderDao()
        val first = ReminderItemEntity(
            id = "REM-1",
            farmId = "FARM-MAIN",
            groupKey = "VACCINATION|PPR|2027-01-20",
            category = ReminderCategory.VACCINATION.name,
            titleBn = "পিপিআর টিকা",
            titleEn = "PPR Vaccine",
            vaccineId = "PPR",
            doseNumber = 1,
            animalId = "TAF-GT-000001",
            speciesId = "goat",
            originalDueDate = "2027-01-20",
            activeDueDate = "2027-01-20",
            startNotifyDate = "2026-12-21",
            status = ReminderStatus.SCHEDULED.name,
            snoozedUntilDate = "",
            priority = "HIGH",
            scheduleVersion = 1,
            requiresVetVerification = false,
            completedAt = "",
            lastNotifiedDate = "",
            notes = ""
        )
        val duplicateWithDifferentPk = first.copy(id = "REM-2")

        val row1 = dao.insertIgnore(first)
        val row2 = dao.insertIgnore(duplicateWithDifferentPk)

        assertTrue(row1 > 0L)
        assertEquals(-1L, row2)
        assertEquals(1, dao.getAllReminders().size)
    }

    @Test
    fun vaccinationInsertIgnorePreventsDuplicateDose() = runTest {
        val dao = db.smartReminderDao()
        val rec = VaccinationRecordEntity(
            id = "VAC-REC-1",
            farmId = "FARM-MAIN",
            animalId = "TAF-GT-000001",
            vaccineId = "PPR",
            vaccineName = "PPR",
            brandName = "BLRI",
            batchNumber = "B-101",
            doseNumber = 1,
            administeredDate = "2026-12-19",
            nextDueDate = "2027-12-19",
            vetName = "Dr. Rahman",
            cost = 50.0,
            scheduleVersion = 1,
            vetVerified = true,
            notes = ""
        )
        val duplicateDose = rec.copy(id = "VAC-REC-2")

        assertTrue(dao.insertVaccinationIgnore(rec) > 0L)
        assertEquals(-1L, dao.insertVaccinationIgnore(duplicateDose))
        assertEquals(1, dao.getAllVaccinations().size)
    }

    @Test
    fun snoozePreservesOriginalDueDateAndDocumentUpsertKeepsPermanentId() = runTest {
        val remDao = db.smartReminderDao()
        val item = ReminderItemEntity(
            id = "REM-SNOOZE",
            farmId = "FARM-MAIN",
            groupKey = "DEWORMING|DEW|2026-12-19",
            category = ReminderCategory.DEWORMING.name,
            titleBn = "কৃমিনাশক পর্যালোচনা",
            titleEn = "Deworming Review",
            vaccineId = "DEWORM-LINKED-REV",
            doseNumber = 1,
            animalId = "TAF-GT-000001",
            speciesId = "goat",
            originalDueDate = "2026-12-19",
            activeDueDate = "2026-12-19",
            startNotifyDate = "2026-12-12",
            status = ReminderStatus.DUE_TODAY.name,
            snoozedUntilDate = "",
            priority = "MEDIUM",
            scheduleVersion = 1,
            requiresVetVerification = true,
            completedAt = "",
            lastNotifiedDate = "",
            notes = ""
        )
        remDao.upsertReminder(item)
        remDao.upsertReminder(
            item.copy(status = ReminderStatus.SNOOZED.name, snoozedUntilDate = "2026-12-20")
        )
        val stored = remDao.getAllReminders().first { it.id == "REM-SNOOZE" }
        assertEquals("2026-12-19", stored.originalDueDate)
        assertEquals("2026-12-20", stored.snoozedUntilDate)

        val docDao = db.documentDao()
        val doc = FarmDocumentEntity(
            id = "TAF-GT-000001",
            farmId = "FARM-MAIN",
            collection = "animals",
            payloadJson = """{"id":"TAF-GT-000001","uuid":"u-1","name":"Rani"}""",
            updatedAt = "2026-12-19"
        )
        docDao.upsert(doc)
        val fetched = docDao.getAll().first { it.id == "TAF-GT-000001" }
        assertTrue(fetched.payloadJson.contains("TAF-GT-000001"))
    }
}
