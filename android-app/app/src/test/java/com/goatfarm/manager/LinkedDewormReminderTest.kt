package com.goatfarm.manager

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class LinkedDewormReminderTest {

    private fun makeAnimal(
        id: String,
        dob: String,
        status: String = "active",
        archived: Boolean = false
    ) = AnimalRecord(
        id = id,
        farmId = "FARM-MAIN",
        speciesId = "goat",
        breed = "Black Bengal",
        name = "Goat $id",
        gender = "female",
        color = "black",
        dob = dob,
        birthWeightKg = 1.5,
        currentWeightKg = 14.0,
        purchaseDate = dob,
        purchasePrice = 5000.0,
        estimatedMarketValue = 9000.0,
        motherId = "",
        fatherId = "",
        owner = "Tushar",
        location = "Shed A",
        status = status,
        notes = "",
        uuid = "uuid-$id",
        archived = archived
    )

    @Test
    fun excludesSoldDeceasedAndArchivedAnimals() {
        val animals = listOf(
            makeAnimal("TAF-GT-000001", "2026-01-10", status = "active"),
            makeAnimal("TAF-GT-000002", "2026-01-10", status = "sold"),
            makeAnimal("TAF-GT-000003", "2026-01-10", status = "deceased"),
            makeAnimal("TAF-GT-000004", "2026-01-10", status = "active", archived = true)
        )
        val generated = LinkedHealthAndBrainEngines.generateLinkedDewormReviewReminders(
            farmId = "FARM-MAIN",
            animals = animals,
            existingReminders = emptyList(),
            todayIso = "2026-12-19"
        )
        val ids = generated.map { it.animalId }.toSet()
        assertEquals(setOf("TAF-GT-000001"), ids)
        assertTrue(generated.all { it.requiresVetVerification })
    }

    @Test
    fun mergesPreVaccineMinus15dWithRoutineReviewWithin14Days() {
        val adult = makeAnimal("TAF-GT-000010", "2025-11-10", status = "active")
        // Next 2-month routine due from 2025-11-10 after 2026-12-19 is 2027-01-10
        // Upcoming vaccination on 2027-01-20 -> pre-vaccine review = 2027-01-05 (within 14d of 2027-01-10!)
        val vacReminder = ReminderItemEntity(
            id = "VAC-1",
            farmId = "FARM-MAIN",
            groupKey = "VACCINATION|PPR|2027-01-20",
            category = ReminderCategory.VACCINATION.name,
            titleBn = "পিপিআর টিকা",
            titleEn = "PPR Vaccine",
            vaccineId = "PPR",
            doseNumber = 1,
            animalId = adult.id,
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
        val generated = LinkedHealthAndBrainEngines.generateLinkedDewormReviewReminders(
            farmId = "FARM-MAIN",
            animals = listOf(adult),
            existingReminders = listOf(vacReminder),
            todayIso = "2026-12-19"
        )
        assertEquals(1, generated.size)
        assertEquals("2027-01-05", generated[0].originalDueDate)
        assertTrue(generated[0].notes.contains("Pre-vaccine review"))
        assertTrue(generated[0].notes.contains("Adult 2-month review"))
        assertTrue(generated[0].notes.contains("automationAllowed=false"))
    }

    @Test
    fun enforcesKidOneMonthCycleDefaultNoonTargetAndMedicalSafetyFlag() {
        val kid = makeAnimal("TAF-GT-000020", "2026-10-31", status = "active")
        val generated = LinkedHealthAndBrainEngines.generateLinkedDewormReviewReminders(
            farmId = "FARM-MAIN",
            animals = listOf(kid),
            existingReminders = emptyList(),
            todayIso = "2026-12-19"
        )
        assertEquals(1, generated.size)
        assertTrue(generated[0].notes.contains("Kid 1-month review"))
        assertFalse(LinkedHealthAndBrainEngines.MEDICAL_AUTOMATION_ALLOWED)

        val defaults = ReminderSettingsConfig()
        assertEquals(12, defaults.notificationHour)
        assertEquals(0, defaults.notificationMinute)
        assertEquals(30, defaults.leadDays)
        assertEquals("Asia/Dhaka", defaults.timezoneId)
    }
}
