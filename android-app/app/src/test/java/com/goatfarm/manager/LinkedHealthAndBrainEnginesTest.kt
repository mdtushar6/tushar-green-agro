package com.goatfarm.manager

import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test

class LinkedHealthAndBrainEnginesTest {

    @Test
    fun addCalendarMonths_handlesMonthEndAndLeapYear() {
        assertEquals("2026-02-28", LinkedHealthAndBrainEngines.addCalendarMonthsClamped("2026-01-31", 1))
        assertEquals("2028-02-29", LinkedHealthAndBrainEngines.addCalendarMonthsClamped("2028-01-31", 1))
        assertEquals("2026-03-10", LinkedHealthAndBrainEngines.addCalendarMonthsClamped("2026-01-10", 2))
    }

    @Test
    fun preVaccinationReviewDate_isExactly15DaysPrior() {
        assertEquals("2026-01-15", LinkedHealthAndBrainEngines.computePreVaccinationReviewDate("2026-01-30"))
        assertEquals("2026-02-05", LinkedHealthAndBrainEngines.computePreVaccinationReviewDate("2026-02-20"))
        assertEquals("2026-03-10", LinkedHealthAndBrainEngines.computePreVaccinationReviewDate("2026-03-25"))
        assertEquals("2026-04-15", LinkedHealthAndBrainEngines.computePreVaccinationReviewDate("2026-04-30"))
    }

    @Test
    fun mergeOverlappingDewormReviews_preventsDuplicateDoseOrders() {
        val merged = LinkedHealthAndBrainEngines.mergeOverlappingDewormReviews(
            listOf(
                LinkedHealthAndBrainEngines.DewormReviewItem("TAF-GT-000001", "2026-03-10", setOf("regular"), setOf("2026-03-10")),
                LinkedHealthAndBrainEngines.DewormReviewItem("TAF-GT-000001", "2026-03-15", setOf("pre_vaccine"), setOf("2026-03-15"))
            )
        )
        assertEquals(1, merged.size)
        assertTrue(merged[0].reasons.contains("regular"))
        assertTrue(merged[0].reasons.contains("pre_vaccine"))
    }

    @Test
    fun bengaliWeightParser_handlesKgAndGram() {
        assertEquals(22.5, LinkedHealthAndBrainEngines.parseWeightKgFromBengali("আজ রানীর ওজন ২২ কেজি ৫০০ গ্রাম"), 0.001)
    }
}
