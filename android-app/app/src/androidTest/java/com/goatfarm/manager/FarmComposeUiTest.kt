package com.goatfarm.manager

import androidx.compose.ui.test.assertIsDisplayed
import androidx.compose.ui.test.junit4.createComposeRule
import androidx.compose.ui.test.onNodeWithTag
import androidx.compose.ui.test.performClick
import androidx.test.ext.junit.runners.AndroidJUnit4
import org.junit.Assert.assertTrue
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith

@RunWith(AndroidJUnit4::class)
class FarmComposeUiTest {

    @get:Rule
    val composeRule = createComposeRule()

    @Test
    fun automationCenterDisplaysTabsSafetyGateAndDryRunPreview() {
        var syncClicked = false
        val sampleState = AndroidFarmUiState(
            language = AppLanguage.EN,
            activeFarmId = "FARM-MAIN",
            currentInboxDateIso = "2026-12-19",
            animals = listOf(
                AnimalRecord(
                    id = "TAF-GT-000001",
                    farmId = "FARM-MAIN",
                    speciesId = "goat",
                    breed = "Black Bengal",
                    name = "Rani",
                    gender = "female",
                    color = "black",
                    dob = "2026-01-10",
                    birthWeightKg = 1.5,
                    currentWeightKg = 18.0,
                    purchaseDate = "2026-01-10",
                    purchasePrice = 6000.0,
                    estimatedMarketValue = 12000.0,
                    motherId = "",
                    fatherId = "",
                    owner = "Tushar",
                    location = "Shed A",
                    status = "active",
                    notes = ""
                )
            )
        )

        composeRule.setContent {
            FarmTheme(darkTheme = false) {
                AutomationAndBrainScreen(
                    state = sampleState,
                    onRunReminderSync = { syncClicked = true },
                    onOpenQrScanner = {},
                    onOpenAnimalProfile = {}
                )
            }
        }

        composeRule.onNodeWithTag("automation_brain_screen").assertIsDisplayed()
        composeRule.onNodeWithTag("btn_sync_reminders").performClick()
        assertTrue(syncClicked)

        // Switch to Tab 1 (Linked Health & Wave 2021 Safety Banner)
        composeRule.onNodeWithTag("automation_tab_1").performClick()
        composeRule.onNodeWithTag("wave_safety_banner").assertIsDisplayed()

        // Switch to Tab 3 (30-Day Dry-Run Rule Preview)
        composeRule.onNodeWithTag("automation_tab_3").performClick()
        composeRule.onNodeWithTag("preview_result_text").assertIsDisplayed()
    }
}
