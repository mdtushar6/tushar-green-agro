package com.goatfarm.manager

import com.google.zxing.BarcodeFormat
import com.google.zxing.oned.Code128Writer
import com.google.zxing.qrcode.QRCodeWriter
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNotEquals
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test
import java.time.ZonedDateTime
import java.time.ZoneId

class ReminderAndVaccinationTest {

    private fun sampleGoat(
        id: String,
        dob: String = "2026-01-01",
        motherId: String = "",
        acquisitionSource: String = "birth",
        purchaseDate: String = "",
        status: String = "active"
    ) = AnimalRecord(
        id = id,
        farmId = "FARM-MAIN",
        speciesId = "goat",
        breed = "Black Bengal",
        name = "Goat $id",
        gender = "female",
        color = "Black",
        dob = dob,
        birthWeightKg = 1.5,
        currentWeightKg = 12.0,
        purchaseDate = purchaseDate,
        purchasePrice = if (acquisitionSource == "purchase") 15000.0 else 0.0,
        estimatedMarketValue = 18000.0,
        motherId = motherId,
        fatherId = "",
        owner = "Tushar",
        location = "Shed A",
        status = status,
        notes = "",
        acquisitionSource = acquisitionSource
    )

    @Test
    fun newbornRegistrationCalculatesAgeEligibilityAnd30DayLeadDate() {
        val kid = sampleGoat("TAF-GT-000010", dob = "2026-01-01")
        val generated = SmartReminderEngine.generateAnimalScheduleReminders(
            farmId = "FARM-MAIN",
            animal = kid,
            allAnimals = listOf(kid),
            existingVaccinations = emptyList(),
            existingReminders = emptyList(),
            leadDays = 30,
            todayIso = "2026-01-01"
        )
        val ppr = generated.firstOrNull { it.vaccineId == "VAC-GT-PPR" }
        assertNotNull(ppr)
        // Goat PPR eligible age is 90 days: 2026-01-01 + 90d = 2026-04-01
        assertEquals("2026-04-01", ppr!!.originalDueDate)
        // 30-day lead window starts 2026-03-02
        assertEquals("2026-03-02", ppr.startNotifyDate)
        assertEquals(ReminderStatus.SCHEDULED.name, ppr.status)
    }

    @Test
    fun maternalVaccinationDelaysKidScheduleAppropriately() {
        val mother = sampleGoat("TAF-GT-000001", dob = "2024-01-01")
        val motherVac = VaccinationRecordEntity(
            id = "VAC-1",
            farmId = "FARM-MAIN",
            animalId = "TAF-GT-000001",
            vaccineId = "VAC-GT-PPR",
            vaccineName = "PPR Vaccine",
            brandName = "LRI",
            batchNumber = "B1",
            doseNumber = 1,
            administeredDate = "2025-11-01",
            nextDueDate = "2026-11-01",
            vetName = "Dr. Karim",
            cost = 50.0,
            scheduleVersion = 1,
            vetVerified = true,
            notes = ""
        )
        val kid = sampleGoat("TAF-GT-000011", dob = "2026-01-01", motherId = "TAF-GT-000001")
        val generated = SmartReminderEngine.generateAnimalScheduleReminders(
            farmId = "FARM-MAIN",
            animal = kid,
            allAnimals = listOf(mother, kid),
            existingVaccinations = listOf(motherVac),
            existingReminders = emptyList(),
            leadDays = 30,
            todayIso = "2026-01-01"
        )
        val ppr = generated.first { it.vaccineId == "VAC-GT-PPR" }
        // Mother vaccinated -> maternalVaccinatedDelayDays = 120d -> 2026-05-01
        assertEquals("2026-05-01", ppr.originalDueDate)
    }

    @Test
    fun missingDobOnPurchasedAnimalFlagsAllRemindersForVetVerification() {
        val unknown = sampleGoat("TAF-GT-000020", dob = "", acquisitionSource = "purchase", purchaseDate = "2026-03-01")
        val generated = SmartReminderEngine.generateAnimalScheduleReminders(
            farmId = "FARM-MAIN",
            animal = unknown,
            allAnimals = listOf(unknown),
            existingVaccinations = emptyList(),
            existingReminders = emptyList(),
            leadDays = 30,
            todayIso = "2026-03-01"
        )
        assertTrue(generated.any { it.vaccineId == "VET_VERIFY" })
        val ppr = generated.firstOrNull { it.vaccineId == "VAC-GT-PPR" }
        assertNotNull("Purchased goat without DOB should get advisory post-arrival PPR reminder", ppr)
        assertEquals("2026-03-08", ppr!!.originalDueDate)
        assertEquals(ReminderStatus.PENDING.name, ppr.status)
        assertTrue("Every reminder when DOB/history is missing must require vet verification", generated.all { it.requiresVetVerification })
    }

    @Test
    fun duplicateGenerationIsStrictlyPrevented() {
        val goat = sampleGoat("TAF-GT-000030", dob = "2026-01-01")
        val firstRun = SmartReminderEngine.generateAnimalScheduleReminders(
            farmId = "FARM-MAIN",
            animal = goat,
            allAnimals = listOf(goat),
            existingVaccinations = emptyList(),
            existingReminders = emptyList(),
            leadDays = 30,
            todayIso = "2026-01-01"
        )
        assertTrue(firstRun.isNotEmpty())
        val secondRun = SmartReminderEngine.generateAnimalScheduleReminders(
            farmId = "FARM-MAIN",
            animal = goat,
            allAnimals = listOf(goat),
            existingVaccinations = emptyList(),
            existingReminders = firstRun,
            leadDays = 30,
            todayIso = "2026-01-01"
        )
        assertTrue("Second run must create zero duplicates", secondRun.isEmpty())
    }

    @Test
    fun sameDateSameVaccineRemindersGroupIntoSingleClusterAndSeparateOtherwise() {
        val g1 = sampleGoat("TAF-GT-000001", dob = "2026-01-01")
        val g2 = sampleGoat("TAF-GT-000002", dob = "2026-01-01")
        val g3DifferentDate = sampleGoat("TAF-GT-000003", dob = "2026-01-05")

        val all = SmartReminderEngine.generateAnimalScheduleReminders(
            farmId = "FARM-MAIN",
            animal = g1,
            allAnimals = listOf(g1, g2, g3DifferentDate),
            existingVaccinations = emptyList(),
            existingReminders = emptyList(),
            leadDays = 30,
            todayIso = "2026-04-01"
        ) + SmartReminderEngine.generateAnimalScheduleReminders(
            farmId = "FARM-MAIN",
            animal = g2,
            allAnimals = listOf(g1, g2, g3DifferentDate),
            existingVaccinations = emptyList(),
            existingReminders = emptyList(),
            leadDays = 30,
            todayIso = "2026-04-01"
        ) + SmartReminderEngine.generateAnimalScheduleReminders(
            farmId = "FARM-MAIN",
            animal = g3DifferentDate,
            allAnimals = listOf(g1, g2, g3DifferentDate),
            existingVaccinations = emptyList(),
            existingReminders = emptyList(),
            leadDays = 30,
            todayIso = "2026-04-01"
        )

        val clusters = SmartReminderEngine.groupReminders(all, todayIso = "2026-04-01", groupIdentical = true)
        val pprApr1 = clusters.firstOrNull { it.vaccineId == "VAC-GT-PPR" && it.originalDueDate == "2026-04-01" }
        val pprApr5 = clusters.firstOrNull { it.vaccineId == "VAC-GT-PPR" && it.originalDueDate == "2026-04-05" }
        assertNotNull(pprApr1)
        assertNotNull(pprApr5)
        assertEquals(2, pprApr1!!.remainingCount)
        assertEquals(1, pprApr5!!.remainingCount)
        assertNotEquals(pprApr1.groupKey, pprApr5.groupKey)
    }

    @Test
    fun partialCompletionKeepsGroupActiveAndFullCompletionNeverReappearsAfterMidnight() {
        val g1 = sampleGoat("TAF-GT-000001", dob = "2026-01-01")
        val g2 = sampleGoat("TAF-GT-000002", dob = "2026-01-01")
        val items = (SmartReminderEngine.generateAnimalScheduleReminders(
            farmId = "FARM-MAIN", animal = g1, allAnimals = listOf(g1, g2),
            existingVaccinations = emptyList(), existingReminders = emptyList(), leadDays = 30, todayIso = "2026-04-01"
        ) + SmartReminderEngine.generateAnimalScheduleReminders(
            farmId = "FARM-MAIN", animal = g2, allAnimals = listOf(g1, g2),
            existingVaccinations = emptyList(), existingReminders = emptyList(), leadDays = 30, todayIso = "2026-04-01"
        )).filter { it.vaccineId == "VAC-GT-PPR" }

        // Complete g1 only
        val afterPartial = items.map {
            if (it.animalId == "TAF-GT-000001") it.copy(status = ReminderStatus.COMPLETED.name, completedAt = "2026-04-01T12:15:00")
            else it
        }
        val partialClusters = SmartReminderEngine.groupReminders(afterPartial, "2026-04-01", groupIdentical = true)
        assertEquals(1, partialClusters.size)
        assertEquals(1, partialClusters.first().remainingCount)
        assertEquals(1, partialClusters.first().completedItems.size)
        assertEquals("TAF-GT-000002", partialClusters.first().activeItems.first().animalId)

        // Midnight passes to 2026-04-02 -> g2 carries forward as OVERDUE preserving originalDueDate; g1 stays COMPLETED
        val nextDayReconciled = SmartReminderEngine.reconcileDailyReminders(afterPartial, todayIso = "2026-04-02")
        val item1 = nextDayReconciled.first { it.animalId == "TAF-GT-000001" }
        val item2 = nextDayReconciled.first { it.animalId == "TAF-GT-000002" }
        assertEquals(ReminderStatus.COMPLETED.name, item1.status)
        assertEquals(ReminderStatus.OVERDUE.name, item2.status)
        assertEquals("2026-04-01", item2.originalDueDate)
    }

    @Test
    fun recordingFirstDoseAutoSchedulesBoosterAndRevaccination() {
        val goat = sampleGoat("TAF-GT-000001", dob = "2026-01-01")
        // FMD has doseCount = 2 and boosterIntervalDays = 30
        val booster = SmartReminderEngine.createNextBoosterOrRevaccinationReminder(
            farmId = "FARM-MAIN",
            animal = goat,
            vaccineId = "VAC-GT-FMD",
            vaccineName = "FMD Vaccine",
            doseNumber = 1,
            administeredDate = "2026-05-01",
            explicitNextDueDate = "",
            existingReminders = emptyList(),
            leadDays = 30,
            todayIso = "2026-05-01"
        )
        assertNotNull(booster)
        assertEquals(2, booster!!.doseNumber)
        assertEquals("2026-05-31", booster.originalDueDate)

        // Second dose complete -> schedules 180-day revaccination
        val revac = SmartReminderEngine.createNextBoosterOrRevaccinationReminder(
            farmId = "FARM-MAIN",
            animal = goat,
            vaccineId = "VAC-GT-FMD",
            vaccineName = "FMD Vaccine",
            doseNumber = 2,
            administeredDate = "2026-05-31",
            explicitNextDueDate = "",
            existingReminders = listOf(booster),
            leadDays = 30,
            todayIso = "2026-05-31"
        )
        assertNotNull(revac)
        assertEquals(3, revac!!.doseNumber)
        assertEquals("2026-11-27", revac.originalDueDate)
    }

    @Test
    fun daily12PmSchedulerReturnsPositiveDelayWithin24Hours() {
        val delayMs = ReminderWorkScheduler.computeDelayUntilNextScheduledTimeMillis(
            hour = 12,
            minute = 0,
            timezoneId = "Asia/Dhaka"
        )
        val oneDayMs = 24L * 60L * 60L * 1000L
        assertTrue(delayMs >= 60_000L)
        assertTrue(delayMs <= oneDayMs)
    }

    @Test
    fun vaccinePurchasePlannerAndQuarantineSummaryAggregateAccurately() {
        val g1 = sampleGoat("TAF-GT-000001", dob = "2026-01-01")
        val g2 = sampleGoat("TAF-GT-000002", dob = "2026-01-02")
        val items = SmartReminderEngine.generateAnimalScheduleReminders(
            "FARM-MAIN", g1, listOf(g1, g2), emptyList(), emptyList(), 30, "2026-03-15"
        ) + SmartReminderEngine.generateAnimalScheduleReminders(
            "FARM-MAIN", g2, listOf(g1, g2), emptyList(), emptyList(), 30, "2026-03-15"
        )
        val plan = SmartReminderEngine.buildVaccinePurchasePlan(items, todayIso = "2026-03-15", horizonDays = 30)
        val pprNeed = plan.firstOrNull { it.vaccineId == "VAC-GT-PPR" }
        assertNotNull(pprNeed)
        assertEquals(2, pprNeed!!.dosesNeeded)

        val qSummary = SmartReminderEngine.buildQuarantinePlanSummary("goat", "", 30)
        assertTrue(qSummary.contains("30"))
        assertTrue(qSummary.contains("ভেট"))
    }

    @Test
    fun groundedOfflineAiResponseReflectsVerifiedDatabaseNumbers() {
        val goat = sampleGoat("TAF-GT-000001", dob = "2026-01-01")
        val state = AndroidFarmUiState(
            language = AppLanguage.BN,
            animals = listOf(goat),
            currentInboxDateIso = "2026-04-01"
        )
        val reply = AiAssistant.answerOfflineGrounded(state, "আজকের অবস্থা কী?", todayIso = "2026-04-01")
        assertTrue(reply.contains("1টি"))
        assertTrue(reply.contains("ভেটেরিনারি"))
    }

    @Test
    fun qrAndBarcodeDecodeAndTargetResolutionWorkReliably() {
        val qrMatrix = QRCodeWriter().encode("TAF-GT-000001", BarcodeFormat.QR_CODE, 220, 220)
        val qrPixels = IntArray(qrMatrix.width * qrMatrix.height) { idx ->
            val x = idx % qrMatrix.width
            val y = idx / qrMatrix.width
            if (qrMatrix[x, y]) 0xFF000000.toInt() else 0xFFFFFFFF.toInt()
        }
        assertEquals("TAF-GT-000001", QrBarcodeDecoder.decodeFromArgb(qrPixels, qrMatrix.width, qrMatrix.height))

        val barMatrix = Code128Writer().encode("890123456789", BarcodeFormat.CODE_128, 320, 120)
        val barPixels = IntArray(barMatrix.width * barMatrix.height) { idx ->
            val x = idx % barMatrix.width
            val y = idx / barMatrix.width
            if (barMatrix[x, y]) 0xFF000000.toInt() else 0xFFFFFFFF.toInt()
        }
        assertEquals("890123456789", QrBarcodeDecoder.decodeFromArgb(barPixels, barMatrix.width, barMatrix.height))

        val goat = sampleGoat("TAF-GT-000001").copy(uuid = "uuid-abc-123")
        assertEquals(goat, QrBarcodeDecoder.resolveScannedTarget("TAF-GT-000001", listOf(goat)).first)
        assertEquals(goat, QrBarcodeDecoder.resolveScannedTarget("""{"id":"TAF-GT-000001"}""", listOf(goat)).first)
        assertEquals(goat, QrBarcodeDecoder.resolveScannedTarget("tushar://animal?id=TAF-GT-000001", listOf(goat)).first)
        assertEquals(goat, QrBarcodeDecoder.resolveScannedTarget("uuid-abc-123", listOf(goat)).first)
        val (noneMatch, rawBar) = QrBarcodeDecoder.resolveScannedTarget("890123456789", listOf(goat))
        assertNull(noneMatch)
        assertEquals("890123456789", rawBar)
    }

    @Test
    fun notificationDaily30DayAndMilestoneEligibilityWithoutSameDaySpam() {
        val base = ReminderItemEntity(
            id = "REM-TEST-1",
            farmId = "FARM-MAIN",
            groupKey = "VACCINATION|VAC-GT-PPR|2026-04-10|1",
            category = ReminderCategory.VACCINATION.name,
            titleBn = "PPR টিকা",
            titleEn = "PPR Vaccine",
            vaccineId = "VAC-GT-PPR",
            doseNumber = 1,
            animalId = "TAF-GT-000001",
            speciesId = "goat",
            originalDueDate = "2026-04-10",
            activeDueDate = "2026-04-10",
            startNotifyDate = "2026-03-11",
            status = ReminderStatus.PENDING.name,
            snoozedUntilDate = "",
            priority = "high",
            scheduleVersion = 1,
            requiresVetVerification = false,
            completedAt = "",
            lastNotifiedDate = "2026-03-10",
            notes = ""
        )

        // Day 31 before due date (before startNotifyDate) -> false
        assertFalse(SmartReminderEngine.isNotificationEligibleToday(base, "2026-03-10", 30, false, "DAILY"))

        // Default DAILY mode: every single day from 30 days before (2026-03-11) through due date (2026-04-10) and overdue
        for (daysBefore in 30 downTo -2) {
            val today = SmartReminderEngine.addDays("2026-04-10", -daysBefore)
            val yesterday = SmartReminderEngine.addDays(today, -1)
            val withYesterday = base.copy(lastNotifiedDate = yesterday)
            assertTrue(
                "Expected DAILY reminder eligible at $daysBefore days before ($today)",
                SmartReminderEngine.isNotificationEligibleToday(withYesterday, today, 30, false)
            )
        }

        // MILESTONES mode: non-milestone day (6 days left) after prior notification -> false; 30/14/7/3/1/0/overdue -> true
        val notifiedMidWindow = base.copy(lastNotifiedDate = "2026-03-15")
        assertFalse(SmartReminderEngine.isNotificationEligibleToday(notifiedMidWindow, "2026-04-04", 30, false, "MILESTONES"))
        assertTrue(SmartReminderEngine.isNotificationEligibleToday(notifiedMidWindow, "2026-03-11", 30, false, "MILESTONES"))
        assertTrue(SmartReminderEngine.isNotificationEligibleToday(notifiedMidWindow, "2026-03-27", 30, false, "MILESTONES"))
        assertTrue(SmartReminderEngine.isNotificationEligibleToday(notifiedMidWindow, "2026-04-03", 30, false, "MILESTONES"))
        assertTrue(SmartReminderEngine.isNotificationEligibleToday(notifiedMidWindow, "2026-04-07", 30, false, "MILESTONES"))
        assertTrue(SmartReminderEngine.isNotificationEligibleToday(notifiedMidWindow, "2026-04-09", 30, false, "MILESTONES"))
        assertTrue(SmartReminderEngine.isNotificationEligibleToday(notifiedMidWindow, "2026-04-10", 30, false, "MILESTONES"))
        assertTrue(SmartReminderEngine.isNotificationEligibleToday(notifiedMidWindow, "2026-04-12", 30, false, "MILESTONES"))

        // EVERY_2_DAYS mode: 10d left -> true, 9d left -> false, final 3d -> true
        assertTrue(SmartReminderEngine.isNotificationEligibleToday(notifiedMidWindow, "2026-03-31", 30, false, "EVERY_2_DAYS"))
        assertFalse(SmartReminderEngine.isNotificationEligibleToday(notifiedMidWindow, "2026-04-01", 30, false, "EVERY_2_DAYS"))
        assertTrue(SmartReminderEngine.isNotificationEligibleToday(notifiedMidWindow, "2026-04-08", 30, false, "EVERY_2_DAYS"))

        // Same-day duplicate suppressed when duplicateNotificationsEnabled=false
        val alreadySentToday = base.copy(lastNotifiedDate = "2026-04-04")
        assertFalse(SmartReminderEngine.isNotificationEligibleToday(alreadySentToday, "2026-04-04", 30, false, "DAILY"))
        assertTrue(SmartReminderEngine.isNotificationEligibleToday(alreadySentToday, "2026-04-04", 30, true, "DAILY"))

        // First-time lead-window trigger when lastNotifiedDate is blank
        val brandNewInWindow = base.copy(lastNotifiedDate = "")
        assertTrue(SmartReminderEngine.isNotificationEligibleToday(brandNewInWindow, "2026-03-20", 30, false, "MILESTONES"))

        // Snoozed and completed suppressed
        val snoozed = base.copy(status = ReminderStatus.SNOOZED.name, snoozedUntilDate = "2026-04-12")
        assertFalse(SmartReminderEngine.isNotificationEligibleToday(snoozed, "2026-04-10", 30, false, "DAILY"))
        assertTrue(SmartReminderEngine.isNotificationEligibleToday(snoozed, "2026-04-12", 30, false, "DAILY"))
        val completed = base.copy(status = ReminderStatus.COMPLETED.name)
        assertFalse(SmartReminderEngine.isNotificationEligibleToday(completed, "2026-04-10", 30, false, "DAILY"))
    }

    @Test
    fun scheduledTimeGateAndLeadWindowRecalculationBehaveCorrectly() {
        // Default 12:00 with 10-minute Doze grace window (11:50+)
        assertFalse(SmartReminderEngine.isPastOrAtScheduledTime(0, 1, 12, 0))
        assertFalse(SmartReminderEngine.isPastOrAtScheduledTime(11, 49, 12, 0))
        assertTrue(SmartReminderEngine.isPastOrAtScheduledTime(11, 50, 12, 0))
        assertTrue(SmartReminderEngine.isPastOrAtScheduledTime(12, 0, 12, 0))
        assertTrue(SmartReminderEngine.isPastOrAtScheduledTime(18, 30, 12, 0))

        val vac = ReminderItemEntity(
            id = "REM-VAC",
            farmId = "FARM-MAIN",
            groupKey = "g1",
            category = ReminderCategory.VACCINATION.name,
            titleBn = "PPR",
            titleEn = "PPR",
            vaccineId = "VAC-GT-PPR",
            doseNumber = 1,
            animalId = "TAF-GT-000001",
            speciesId = "goat",
            originalDueDate = "2026-05-01",
            activeDueDate = "2026-05-01",
            startNotifyDate = "2026-04-24",
            status = ReminderStatus.SCHEDULED.name,
            snoozedUntilDate = "",
            priority = "high",
            scheduleVersion = 1,
            requiresVetVerification = false,
            completedAt = "",
            lastNotifiedDate = "",
            notes = ""
        )
        val quarantine = vac.copy(id = "REM-Q", category = ReminderCategory.QUARANTINE.name, startNotifyDate = "2026-04-15")
        val done = vac.copy(id = "REM-D", status = ReminderStatus.COMPLETED.name, startNotifyDate = "2026-04-24")

        val updated = SmartReminderEngine.recalculateLeadWindow(listOf(vac, quarantine, done), 30)
        assertEquals("2026-04-01", updated[0].startNotifyDate)
        assertEquals("2026-04-15", updated[1].startNotifyDate)
        assertEquals("2026-04-24", updated[2].startNotifyDate)
    }

    @Test
    fun seasonalMarchFmdGroupsAllEligibleAnimalsAndStarts30DaysPriorWithPartialTickRepeat() {
        val raja = sampleGoat("TAF-GT-000001", dob = "2025-01-10").copy(name = "রাজা")
        val rani = sampleGoat("TAF-GT-000002", dob = "2025-08-20").copy(name = "রানি")
        val cow = AnimalRecord(
            id = "TAF-CT-000001", farmId = "FARM-MAIN", speciesId = "cattle", breed = "Desi",
            name = "লালু", gender = "male", color = "Red", dob = "2024-06-01",
            birthWeightKg = 20.0, currentWeightKg = 220.0, purchaseDate = "", purchasePrice = 0.0,
            estimatedMarketValue = 90000.0, motherId = "", fatherId = "", owner = "Tushar",
            location = "Shed B", status = "active", notes = "", acquisitionSource = "birth"
        )
        val tooYoungKid = sampleGoat("TAF-GT-000003", dob = "2027-01-20").copy(name = "ছোট্ট")

        val animals = listOf(raja, rani, cow, tooYoungKid)
        val today = "2027-01-30" // Exactly 30 days before 2027-03-01
        val all = animals.flatMap { a ->
            SmartReminderEngine.generateAnimalScheduleReminders(
                farmId = "FARM-MAIN", animal = a, allAnimals = animals,
                existingVaccinations = emptyList(), existingReminders = emptyList(),
                leadDays = 30, todayIso = today
            )
        }

        val marchFmd = all.filter { it.originalDueDate == "2027-03-01" && it.vaccineId.contains("FMD") }
        assertEquals("Raja, Rani, and Lalu should all get March FMD; too-young kid excluded", 3, marchFmd.size)
        assertTrue(marchFmd.all { it.startNotifyDate == "2027-01-30" })
        assertTrue(marchFmd.all { it.status == ReminderStatus.PENDING.name })

        val clusters = SmartReminderEngine.groupReminders(marchFmd, today, groupIdentical = true)
        assertEquals("All eligible animals across species must share one March FMD cluster", 1, clusters.size)

        val namesMap = animals.associate { it.id to it.name }
        val namesLine = SmartReminderEngine.formatAnimalNamesOnly(clusters.first().activeItems, namesMap, bn = true)
        assertTrue(namesLine.contains("রাজা"))
        assertTrue(namesLine.contains("রানি"))
        assertTrue(namesLine.contains("লালু"))

        // Notify on Jan 30, then tick ONLY Raja as completed
        val afterDay1 = marchFmd.map { item ->
            if (item.animalId == raja.id) {
                item.copy(status = ReminderStatus.COMPLETED.name, completedAt = "2027-01-30T12:10:00", lastNotifiedDate = today)
            } else {
                item.copy(lastNotifiedDate = today)
            }
        }

        // Next day (Jan 31): Raja stops, Rani & Lalu MUST trigger again
        val eligibleDay2 = afterDay1.filter {
            SmartReminderEngine.isNotificationEligibleToday(it, "2027-01-31", 30, false, "DAILY")
        }
        assertEquals(2, eligibleDay2.size)
        val day2Names = SmartReminderEngine.formatAnimalNamesOnly(eligibleDay2, namesMap, bn = true)
        assertFalse(day2Names.contains("রাজা"))
        assertTrue(day2Names.contains("রানি"))
        assertTrue(day2Names.contains("লালু"))
    }

    @Test
    fun newbornAndPurchasedDueWithin30DaysStartDailyNotificationsImmediatelyWithReason() {
        // Newborn chick: BCRDV due at day 5 (< 30d lead) -> starts notifying immediately every day
        val chick = AnimalRecord(
            id = "TAF-CK-000001", farmId = "FARM-MAIN", speciesId = "chicken", breed = "Sonali",
            name = "সোনালি-১", gender = "female", color = "Gold", dob = "2026-12-16",
            birthWeightKg = 0.04, currentWeightKg = 0.04, purchaseDate = "", purchasePrice = 0.0,
            estimatedMarketValue = 50.0, motherId = "", fatherId = "", owner = "Tushar",
            location = "Brooder", status = "active", notes = "", acquisitionSource = "birth"
        )
        val chickRems = SmartReminderEngine.generateAnimalScheduleReminders(
            "FARM-MAIN", chick, listOf(chick), emptyList(), emptyList(), 30, "2026-12-16"
        )
        val bcrdv = chickRems.firstOrNull { it.vaccineId == "VAC-CK-BCRDV" }
        assertNotNull(bcrdv)
        assertEquals("2026-12-21", bcrdv!!.originalDueDate)
        assertEquals(ReminderStatus.PENDING.name, bcrdv.status)
        assertTrue("Newborn reminder must explain WHY to vaccinate", bcrdv.notes.contains("কেন দিতে হবে"))
        for (offset in 0..5) {
            val d = SmartReminderEngine.addDays("2026-12-16", offset)
            assertTrue(SmartReminderEngine.isNotificationEligibleToday(bcrdv.copy(lastNotifiedDate = ""), d, 30, false, "DAILY"))
        }

        // Purchased 1-year-old goat: PPR scheduled 7 days after purchase -> immediate daily notifications every day
        val boughtGoat = sampleGoat(
            id = "TAF-GT-000050",
            dob = "2025-12-16",
            acquisitionSource = "purchase",
            purchaseDate = "2026-12-16"
        ).copy(name = "হী")
        val boughtRems = SmartReminderEngine.generateAnimalScheduleReminders(
            "FARM-MAIN", boughtGoat, listOf(boughtGoat), emptyList(), emptyList(), 30, "2026-12-16"
        )
        val ppr = boughtRems.firstOrNull { it.vaccineId == "VAC-GT-PPR" }
        assertNotNull(ppr)
        assertEquals("2026-12-23", ppr!!.originalDueDate)
        assertTrue(ppr.requiresVetVerification)
        for (offset in 0..7) {
            val d = SmartReminderEngine.addDays("2026-12-16", offset)
            val prev = if (offset == 0) "" else SmartReminderEngine.addDays("2026-12-16", offset - 1)
            assertTrue(
                "Expected purchased goat PPR eligible on day +$offset ($d)",
                SmartReminderEngine.isNotificationEligibleToday(ppr.copy(lastNotifiedDate = prev), d, 30, false, "DAILY")
            )
        }
    }

    @Test
    fun ageToDobAndAnimalNameFallbackHelpersWork() {
        assertEquals("2026-12-09", SmartReminderEngine.computeDobFromAge("2026-12-16", 7, "DAYS"))
        assertEquals("2026-06-16", SmartReminderEngine.computeDobFromAge("2026-12-16", 6, "MONTHS"))
        assertEquals("2024-12-16", SmartReminderEngine.computeDobFromAge("2026-12-16", 2, "YEARS"))
        assertEquals("হী", SmartReminderEngine.displayAnimalName("TAF-GT-000001", mapOf("TAF-GT-000001" to "হী"), true))
        assertEquals("TAF-GT-000099", SmartReminderEngine.displayAnimalName("TAF-GT-000099", emptyMap(), true))
        assertEquals(11, ReminderSettingsConfig().notificationHour)
        assertEquals(30, ReminderSettingsConfig().notificationMinute)
    }

    @Test
    fun displayDatesUseDdMmYyyyAndViewedDoesNotCompleteAcrossMidnightRollover() {
        assertEquals("05-12-2026", SmartReminderEngine.formatDisplayDate("2026-12-05"))

        val snoozedItem = ReminderItemEntity(
            id = "REM-SNZ-1",
            farmId = "FARM-MAIN",
            groupKey = "VACCINATION|VAC-GT-PPR|2026-04-01|v1",
            category = ReminderCategory.VACCINATION.name,
            titleBn = "PPR টিকা",
            titleEn = "PPR Vaccine",
            vaccineId = "VAC-GT-PPR",
            doseNumber = 1,
            animalId = "TAF-GT-000001",
            speciesId = "goat",
            originalDueDate = "2026-04-01",
            activeDueDate = "2026-04-01",
            startNotifyDate = "2026-03-02",
            status = ReminderStatus.SNOOZED.name,
            snoozedUntilDate = "2026-04-03",
            priority = "high",
            scheduleVersion = 1,
            requiresVetVerification = false,
            completedAt = "",
            lastNotifiedDate = "",
            notes = ""
        )
        val viewedItem = snoozedItem.copy(
            id = "REM-VIEW-1",
            status = ReminderStatus.VIEWED.name,
            snoozedUntilDate = ""
        )

        val dayApr3 = SmartReminderEngine.reconcileDailyReminders(listOf(snoozedItem, viewedItem), todayIso = "2026-04-03")
        assertEquals(ReminderStatus.OVERDUE.name, dayApr3[0].status)
        assertEquals("2026-04-01", dayApr3[0].originalDueDate)
        assertEquals(ReminderStatus.OVERDUE.name, dayApr3[1].status)
        assertFalse(SmartReminderEngine.isTerminalStatus(dayApr3[1].status))
    }

    @Test
    fun goatFatteningReferenceFormulaFlags97KgVs100KgShortfallAndScalesCleanly() {
        val ref = FarmCalculators.goatFatteningReferenceFormula
        val validation = FarmCalculators.validateFeedFormulaTotals(
            ref.ingredients.map { it.kgForBatch },
            ref.claimedTotalKg
        )
        assertEquals(97.0, validation.sum, 0.01)
        assertEquals(3.0, validation.discrepancy, 0.01)
        assertFalse(validation.isValid)
        assertEquals("unverified_reference", ref.verificationStatus)

        val scaledHalf = FarmCalculators.scaleFeedFormulaBatch(ref.ingredients, 50.0)
        assertEquals(50.0, scaledHalf.sumOf { it.scaledKg }, 0.1)
    }
}
