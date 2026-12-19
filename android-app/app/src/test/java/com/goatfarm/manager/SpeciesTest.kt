package com.goatfarm.manager

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNotEquals
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

class SpeciesTest {
    @Test
    fun gestationCalculationMatchesSpecies() {
        val goatDue = FarmCalculators.calcExpectedDelivery("2026-01-01", "goat", DefaultSpeciesCatalog.items)
        assertEquals("2026-05-31", goatDue)

        val cattleDue = FarmCalculators.calcExpectedDelivery("2026-01-01", "cattle", DefaultSpeciesCatalog.items)
        assertEquals("2026-10-11", cattleDue)
    }

    @Test
    fun inbreedingRiskDetectsParentOffspringAndHalfSiblings() {
        val sire = AnimalRecord("S1", "F1", "goat", "Black Bengal", "King", "male", "", "", 0.0, 28.0, "", 0.0, 0.0, "", "", "", "", "active", "")
        val daughter = AnimalRecord("D1", "F1", "goat", "Black Bengal", "Queen", "female", "", "", 0.0, 22.0, "", 0.0, 0.0, "", "S1", "", "", "active", "")
        val risk = FarmCalculators.detectInbreedingRisk("D1", "S1", listOf(sire, daughter))
        assertNotNull(risk)

        val unrelated = AnimalRecord("S2", "F1", "goat", "Boer", "Duke", "male", "", "", 0.0, 35.0, "", 0.0, 0.0, "", "", "", "", "active", "")
        assertNull(FarmCalculators.detectInbreedingRisk("D1", "S2", listOf(sire, daughter, unrelated)))
    }

    @Test
    fun permanentAnimalIdIsSequentialAndNonDecreasing() {
        val first = AnimalIdentityGenerator.generateNext("goat", emptyList(), emptyMap())
        assertEquals("TAF-GT-000001", first.permanentId)
        assertEquals(1, first.updatedCounters["GT"])

        // Even if the first animal is removed from existing list, counter ensures 000002 next
        val second = AnimalIdentityGenerator.generateNext("goat", emptyList(), first.updatedCounters)
        assertEquals("TAF-GT-000002", second.permanentId)

        val cattle = AnimalIdentityGenerator.generateNext("cattle", emptyList(), second.updatedCounters)
        assertEquals("TAF-CT-000001", cattle.permanentId)

        val rabbit = AnimalIdentityGenerator.generateNext("rabbit", emptyList(), cattle.updatedCounters)
        assertEquals("TAF-RB-000001", rabbit.permanentId)

        val horse = AnimalIdentityGenerator.generateNext("horse", emptyList(), rabbit.updatedCounters)
        assertEquals("TAF-HR-000001", horse.permanentId)

        val turkey = AnimalIdentityGenerator.generateNext("turkey", emptyList(), horse.updatedCounters)
        assertEquals("TAF-TK-000001", turkey.permanentId)

        val goose = AnimalIdentityGenerator.generateNext("goose", emptyList(), turkey.updatedCounters)
        assertEquals("TAF-GS-000001", goose.permanentId)

        val other = AnimalIdentityGenerator.generateNext("other", emptyList(), goose.updatedCounters)
        assertEquals("TAF-OT-000001", other.permanentId)
    }

    @Test
    fun animalPnlBreakdownDeduplicatesPurchasePrice() {
        val goat = AnimalRecord("TAF-GT-000001", "F1", "goat", "Black Bengal", "Rani", "female", "", "", 0.0, 32.0, "2026-01-01", 15000.0, 25000.0, "", "", "", "", "active", "")
        val purchaseTx = FinanceTx("FIN-1", "F1", "expense", "animals", "Animal Purchase (TAF-GT-000001)", 15000.0, 15000.0, "2026-01-01", "", "TAF-GT-000001", "TAF-GT-000001")
        val milkIncome = FinanceTx("FIN-2", "F1", "income", "দুধ বিক্রি", "Milk", 5000.0, 5000.0, "2026-02-01", "", "TAF-GT-000001", "")
        val feed = FeedEntry("FD-1", "F1", "TAF-GT-000001", "2026-01-15", "Dana", 20.0, 1200.0)

        val pnl = FarmCalculators.calcAnimalFinancialBreakdown(goat, listOf(purchaseTx, milkIncome), emptyList(), emptyList(), listOf(feed))
        assertEquals(15000.0, pnl.purchaseCost, 0.01)
        assertEquals(16200.0, pnl.totalExpense, 0.01)
        assertEquals(5000.0, pnl.totalIncome, 0.01)
        assertEquals(-11200.0, pnl.netProfit, 0.01)
    }

    @Test
    fun pinFormatAndPbkdf2HashingWork() {
        assertTrue(FarmSecurity.isValidPinFormat("1234"))
        assertTrue(FarmSecurity.isValidPinFormat("123456"))
        assertFalse(FarmSecurity.isValidPinFormat("123"))
        assertFalse(FarmSecurity.isValidPinFormat("12345"))
        assertFalse(FarmSecurity.isValidPinFormat("abcd"))

        val h1 = FarmSecurity.pbkdf2HashBase64("1234", "MTIzNDU2Nzg5MDEyMzQ1Ng==")
        val h2 = FarmSecurity.pbkdf2HashBase64("1234", "MTIzNDU2Nzg5MDEyMzQ1Ng==")
        val h3 = FarmSecurity.pbkdf2HashBase64("1234", "AAAAAAAAAAAAAAAAAAAAAA==")
        assertEquals(h1, h2)
        assertNotEquals(h1, h3)
    }

    @Test
    fun bdtLocalizationFormatsLakhAndBengaliDigits() {
        assertEquals("৳8,50,000", FarmCalculators.formatBDTLocalized(850000.0, bn = false))
        assertEquals("৳ ৮,৫০,০০০", FarmCalculators.formatBDTLocalized(850000.0, bn = true))
        assertEquals("১২৫", FarmCalculators.toBengaliDigits("125"))
    }
}
