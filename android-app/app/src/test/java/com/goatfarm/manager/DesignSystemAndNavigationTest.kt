package com.goatfarm.manager

import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test

class DesignSystemAndNavigationTest {

    @Test
    fun all22NavSectionsResolveCleanly() {
        assertEquals(22, NavSection.entries.size)
        for (sec in NavSection.entries) {
            val dest = FarmRouter.resolveSection(sec)
            assertTrue("Section $sec bottomTab out of range: ${dest.bottomTab}", dest.bottomTab in 0..5)
        }
        assertEquals(5, FarmRouter.resolveSection(NavSection.AUTOMATION).bottomTab)
        assertEquals(FarmHubTab.INVENTORY, FarmRouter.resolveSection(NavSection.INVENTORY).hubTab)
        assertEquals(5, FarmHubTab.INVENTORY.ordinal)
        assertEquals(1, FarmHubTab.QUARANTINE.ordinal)
        assertEquals("milk", FarmRouter.resolveSection(NavSection.DAIRY).productionType)
        assertEquals("eggs", FarmRouter.resolveSection(NavSection.EGG_HATCHERY).productionType)
        assertEquals(1, FarmRouter.resolveSection(NavSection.AI_ADVISOR).settingsJumpIndex)
        assertEquals(SpeciesCategory.POULTRY, FarmRouter.resolveSection(NavSection.POULTRY).speciesCategory)
    }

    @Test
    fun quickAddCatalogHas17UniqueActions() {
        assertEquals(17, QuickAddCatalog.actions.size)
        val ids = QuickAddCatalog.actions.map { it.id }.toSet()
        assertEquals(17, ids.size)
        assertTrue(QuickAddCatalog.actions.all { it.bn.isNotBlank() && it.en.isNotBlank() })
    }

    @Test
    fun farmManagementScoreMatchesEmpty41AndPopulated100() {
        val empty = FarmCalculators.calcFarmManagementScore(
            animals = emptyList(),
            farmId = "F1",
            vaccinatedAnimalIds = emptySet(),
            inventory = emptyList(),
            tasks = emptyList(),
            finance = emptyList(),
            pinConfigured = false,
            hasBackupOrAudit = false
        )
        assertEquals(41, empty.totalScore)
        assertEquals(5, empty.breakdown.size)

        val goat = AnimalRecord(
            id = "TAF-GT-000001", farmId = "F1", speciesId = "goat", breed = "Black Bengal",
            name = "Rani", gender = "female", color = "black", dob = "2025-01-01",
            birthWeightKg = 2.0, currentWeightKg = 26.0, purchaseDate = "2025-01-01",
            purchasePrice = 12000.0, estimatedMarketValue = 18000.0, motherId = "", fatherId = "",
            owner = "Tushar", location = "Shed A", status = "active", notes = ""
        )
        val inv = InventoryItem("I1", "F1", "Feed", "Dana", "", 50.0, "kg", 10.0, 45.0, "")
        val task = FarmTask("T1", "F1", "Clean shed", "2026-12-16", "medium", done = true)
        val tx = FinanceTx("TX1", "F1", "income", "Milk", "Sale", 2000.0, 2000.0, "2026-12-16", "")

        val full = FarmCalculators.calcFarmManagementScore(
            animals = listOf(goat),
            farmId = "F1",
            vaccinatedAnimalIds = setOf("TAF-GT-000001"),
            inventory = listOf(inv),
            tasks = listOf(task),
            finance = listOf(tx),
            pinConfigured = true,
            hasBackupOrAudit = true
        )
        assertEquals(100, full.totalScore)
    }

    @Test
    fun dailyFeedRequirementSumsActiveAnimalsOnly() {
        val activeGoat = AnimalRecord("A1", "F1", "goat", "BB", "G1", "female", "", "", 0.0, 20.0, "", 0.0, 0.0, "", "", "", "", "active", "")
        val soldCow = AnimalRecord("A2", "F1", "cattle", "Deshi", "C1", "male", "", "", 0.0, 200.0, "", 0.0, 0.0, "", "", "", "", "sold", "")
        val req = FarmCalculators.calcDailyFeedRequirement(listOf(activeGoat, soldCow), DefaultSpeciesCatalog.items)
        assertEquals(0.5, req.dryFeedKg, 0.001)
        assertEquals(3.0, req.greenFodderKg, 0.001)
    }

    @Test
    fun monthlyFinanceAndExpenseSeriesComputeCorrectly() {
        val txs = listOf(
            FinanceTx("1", "F1", "income", "Sales", "Goat", 10000.0, 10000.0, "2026-12-05", ""),
            FinanceTx("2", "F1", "expense", "Feed", "Dana", 3000.0, 3000.0, "2026-12-06", ""),
            FinanceTx("3", "F1", "expense", "Medicine", "PPR", 1000.0, 1000.0, "2026-12-07", ""),
            FinanceTx("4", "F1", "expense", "Old", "Old", 5000.0, 5000.0, "2026-10-01", "")
        )
        val series = FarmCalculators.calcMonthlyFinanceSeries(txs, "F1", "2026-12-16", 6)
        assertEquals(6, series.size)
        assertEquals("2026-12", series.last().yearMonth)
        assertEquals(10000.0, series.last().income, 0.01)
        assertEquals(4000.0, series.last().expense, 0.01)

        val slices = FarmCalculators.calcExpenseCategorySeries(txs, "F1", minDateIso = "2026-12-01")
        assertEquals(2, slices.size)
        assertEquals("Feed", slices.first().category)
        assertEquals(0.75f, slices.first().share, 0.001f)
    }
}
