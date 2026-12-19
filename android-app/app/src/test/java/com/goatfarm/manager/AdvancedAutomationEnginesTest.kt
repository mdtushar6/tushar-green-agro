package com.goatfarm.manager

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class AdvancedAutomationEnginesTest {

    @Test
    fun previewRuleChange_doesNotApplyToLiveData() {
        val tasks = listOf(
            AdvancedAutomationEngines.PreviewTask("K1", "TAF-GT-000001", "goat", "PPR", "2026-12-20")
        )
        val res = AdvancedAutomationEngines.previewRuleChange30Days(tasks, -5, false, "2026-12-19")
        assertFalse(res.appliedToLiveData)
        assertEquals(1, res.changedCount)
        assertTrue(res.conflictNotes.isNotEmpty())
    }

    @Test
    fun fefoReservation_preventsDoubleAllocationAndReportsShortage() {
        val lots = listOf(
            AdvancedAutomationEngines.StockLot("LOT-EARLY", "PPR Vaccine", 5, "2027-01-10"),
            AdvancedAutomationEngines.StockLot("LOT-LATE", "PPR Vaccine", 3, "2027-06-01")
        )
        val first = AdvancedAutomationEngines.reserveStockFefo("GRP-1", "PPR", 10, lots, emptyList(), "2026-12-19")
        assertEquals(8, first.reservedQty)
        assertEquals(2, first.shortageQty)
        assertEquals("LOT-EARLY", first.newAllocations.first().inventoryId)

        // Idempotent repeat for same group
        val repeat = AdvancedAutomationEngines.reserveStockFefo("GRP-1", "PPR", 10, lots, first.newAllocations, "2026-12-19")
        assertTrue(repeat.newAllocations.isEmpty())

        // Second group cannot double-allocate reserved 8 doses
        val second = AdvancedAutomationEngines.reserveStockFefo("GRP-2", "PPR", 4, lots, first.newAllocations, "2026-12-19")
        assertEquals(0, second.reservedQty)
        assertEquals(4, second.shortageQty)
    }

    @Test
    fun withdrawalSafety_treatsNullAsUnknownNotZero() {
        val status = AdvancedAutomationEngines.evaluateWithdrawalSafety(
            listOf(AdvancedAutomationEngines.WithdrawalEntry("UnknownDrug", "2026-12-15", null)),
            "2026-12-19"
        )
        assertEquals(AdvancedAutomationEngines.WithdrawalStatus.REVIEW_UNKNOWN, status)
    }

    @Test
    fun missedReminderSummary_deduplicatesAndIgnoresCompleted() {
        val sum = AdvancedAutomationEngines.buildMissedReminderSummary(
            "2026-12-12",
            "2026-12-19",
            listOf(
                AdvancedAutomationEngines.CandidateAlert("A1", "PPR", "2026-12-14"),
                AdvancedAutomationEngines.CandidateAlert("A1", "PPR", "2026-12-14"),
                AdvancedAutomationEngines.CandidateAlert("A2", "FMD", "2026-12-15", completed = true)
            )
        )
        assertEquals(7L, sum.missedDays)
        assertEquals(1, sum.consolidatedCount)
        assertEquals(1, sum.duplicatesSuppressed)
    }

    @Test
    fun qrTaskVerification_isStrictlyReadOnly() {
        val (status, mutated) = AdvancedAutomationEngines.verifyQrTaskReadOnly(
            scannedId = "TAF-GT-000001",
            knownAnimalIds = setOf("TAF-GT-000001"),
            expectedAnimalId = "TAF-GT-000002",
            taskAlreadyCompleted = false
        )
        assertEquals(AdvancedAutomationEngines.QrVerifyStatus.WRONG_ANIMAL, status)
        assertFalse(mutated)
    }

    @Test
    fun predictionAccuracy_blocksAutoPlanOnLargeErrors() {
        val bad = AdvancedAutomationEngines.evaluatePredictionAccuracy(
            listOf(20.0 to 10.0, 25.0 to 12.0, 30.0 to 15.0)
        )
        assertEquals("low", bad.reliability)
        assertFalse(bad.autoPlanAllowed)
    }
}
