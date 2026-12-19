package com.goatfarm.manager

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class NativeVoiceAndPdfTest {

    @Test
    fun parsesBengaliWeightPurchaseAndBirthEntriesAccurately() {
        val w = NativeBengaliVoiceHelper.parseBengaliEntry("ওজন ২২ কেজি ৫০০ গ্রাম")
        assertTrue(w is ParsedBengaliEntry.Weight)
        assertEquals(22.5, (w as ParsedBengaliEntry.Weight).kg, 0.001)

        val p = NativeBengaliVoiceHelper.parseBengaliEntry("৩ হাজার টাকা দিয়ে ৫০ কেজি ভুট্টা কিনেছি")
        assertTrue(p is ParsedBengaliEntry.Purchase)
        val purchase = p as ParsedBengaliEntry.Purchase
        assertEquals(50.0, purchase.qtyKg, 0.001)
        assertEquals(3000.0, purchase.totalBdt, 0.01)
        assertEquals(60.0, purchase.unitPriceBdt, 0.01)

        val b = NativeBengaliVoiceHelper.parseBengaliEntry("দুইটা বাচ্চা, একটা ছেলে একটা মেয়ে")
        assertTrue(b is ParsedBengaliEntry.Birth)
        val birth = b as ParsedBengaliEntry.Birth
        assertEquals(2, birth.offspringCount)
        assertEquals(1, birth.maleCount)
        assertEquals(1, birth.femaleCount)
    }

    @Test
    fun customAutomationRuleEngineEvaluatesLowStockAndStaysSafetyLocked() {
        val state = AndroidFarmUiState(
            activeFarmId = "FARM-MAIN",
            inventory = listOf(
                InventoryItem("INV-1", "FARM-MAIN", "feed", "Corn", "BC-1", 4.0, "kg", 10.0, 60.0, "")
            )
        )
        val rule = CustomAutomationRule(
            id = "R1",
            farmId = "FARM-MAIN",
            name = "Low Stock Alert",
            metric = "low_stock_qty",
            threshold = 1.0,
            alertBn = "স্টক কম আছে",
            alertEn = "Low stock detected",
            safetyLocked = false // Engine must force safetyLocked = true
        )
        val results = CustomAutomationRuleEngine.evaluateAll(listOf(rule), state)
        assertEquals(1, results.size)
        assertTrue(results[0].triggered)
        assertTrue(results[0].rule.safetyLocked)

        val disabled = rule.copy(enabled = false)
        assertTrue(CustomAutomationRuleEngine.evaluateAll(listOf(disabled), state).isEmpty())
        assertFalse(LinkedHealthAndBrainEngines.MEDICAL_AUTOMATION_ALLOWED)
    }
}
