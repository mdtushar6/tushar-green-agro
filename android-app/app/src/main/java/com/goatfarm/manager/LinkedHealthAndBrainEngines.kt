package com.goatfarm.manager

import java.time.LocalDate
import java.time.YearMonth
import java.time.temporal.ChronoUnit

/**
 * Pure Kotlin mirror for Part T (§113–130) Linked Vaccination & Deworming
 * plus Dental Age (§13) and Bengali Smart Entry Parser (§82).
 */
object LinkedHealthAndBrainEngines {

    // Calendar-month addition clamping end-of-month (Jan 31 + 1m -> Feb 28 / leap Feb 29)
    fun addCalendarMonthsClamped(isoDate: String, monthsToAdd: Long): String {
        val base = LocalDate.parse(isoDate)
        val targetYm = YearMonth.from(base).plusMonths(monthsToAdd)
        val clampedDay = minOf(base.dayOfMonth, targetYm.lengthOfMonth())
        return targetYm.atDay(clampedDay).toString()
    }

    // Pre-vaccination deworming review = Vaccination Due Date - preDays (default 15)
    fun computePreVaccinationReviewDate(vaccineDueIso: String, preDays: Long = 15L): String {
        return LocalDate.parse(vaccineDueIso).minusDays(preDays).toString()
    }

    // Smart duplicate deworming review merger (§120 / B06)
    data class DewormReviewItem(
        val animalId: String,
        val dueDateIso: String,
        val reasons: Set<String>,
        val mergedDates: Set<String>,
        val requiresVetReview: Boolean = true
    )

    fun mergeOverlappingDewormReviews(
        items: List<DewormReviewItem>,
        maxMergeGapDays: Long = 14L
    ): List<DewormReviewItem> {
        val sorted = items.sortedBy { it.dueDateIso }
        val merged = mutableListOf<DewormReviewItem>()
        for (item in sorted) {
            val prev = merged.lastOrNull()
            if (prev != null && prev.animalId == item.animalId) {
                val gap = kotlin.math.abs(
                    ChronoUnit.DAYS.between(
                        LocalDate.parse(prev.dueDateIso),
                        LocalDate.parse(item.dueDateIso)
                    )
                )
                if (gap <= maxMergeGapDays) {
                    merged[merged.lastIndex] = prev.copy(
                        reasons = prev.reasons + item.reasons,
                        mergedDates = prev.mergedDates + item.mergedDates,
                        requiresVetReview = true
                    )
                    continue
                }
            }
            merged.add(item)
        }
        return merged
    }

    // Dental age estimate (Wave Foundation Dec 2021 printed p.15)
    fun estimateMonthsFromDentalPairs(pairs: Int): Pair<Int, Int> = when (pairs) {
        1 -> 14 to 16
        2 -> 18 to 21
        3 -> 26 to 28
        4 -> 34 to 40
        else -> 0 to 13
    }

    // Bengali digit normalization helper for Voice/Text parser (§82)
    fun normalizeBengaliDigits(text: String): String {
        val map = mapOf(
            '০' to '0', '১' to '1', '২' to '2', '৩' to '3', '৪' to '4',
            '৫' to '5', '৬' to '6', '৭' to '7', '৮' to '8', '৯' to '9'
        )
        return text.map { map[it] ?: it }.joinToString("")
    }

    fun parseWeightKgFromBengali(text: String): Double {
        val norm = normalizeBengaliDigits(text)
        val kg = Regex("""(\d+(?:\.\d+)?)\s*(?:কেজি|kg)""", RegexOption.IGNORE_CASE)
            .find(norm)?.groupValues?.get(1)?.toDoubleOrNull() ?: 0.0
        val gm = Regex("""(\d+(?:\.\d+)?)\s*(?:গ্রাম|g)""", RegexOption.IGNORE_CASE)
            .find(norm)?.groupValues?.get(1)?.toDoubleOrNull() ?: 0.0
        return Math.round((kg + gm / 1000.0) * 1000.0) / 1000.0
    }

    // Wave Foundation Dec 2021 safety gate: medical dosages/UMS/milk replacer NEVER auto-prescribe
    const val WAVE_MANUAL_YEAR = 2021
    const val MEDICAL_AUTOMATION_ALLOWED = false

    /**
     * Generates linked deworming review reminders (Part T §113–130) directly as Room ReminderItemEntity:
     * - Excludes sold / deceased / archived animals
     * - Pre-vaccine deworming review at Vaccination Due Date - preVaccineDays (default 15)
     * - Periodic review: kid (< adultAgeMonths) = 1 month, adult = 2 months (calendar-month clamped)
     * - Merges overlapping reviews within 14 days into ONE card (Duplicate Dose Prevention)
     * - Always marks requiresVetVerification = true (never fabricates dosages)
     */
    fun generateLinkedDewormReviewReminders(
        farmId: String,
        animals: List<AnimalRecord>,
        existingReminders: List<ReminderItemEntity>,
        todayIso: String,
        preVaccineDays: Long = 15L,
        kidCycleMonths: Long = 1L,
        adultCycleMonths: Long = 2L,
        adultAgeMonths: Long = 6L,
        leadDays: Long = 7L,
        mergeGapDays: Long = 14L
    ): List<ReminderItemEntity> {
        val today = runCatching { LocalDate.parse(todayIso) }.getOrElse { LocalDate.now() }
        val activeAnimals = animals.filter { a ->
            a.farmId == farmId &&
                !a.archived &&
                a.status.lowercase() !in setOf("sold", "deceased", "archived", "deleted")
        }
        val existingKeys = existingReminders.map {
            "${it.farmId}|${it.category}|${it.vaccineId}|${it.animalId}|${it.originalDueDate}"
        }.toMutableSet()

        val candidates = mutableListOf<DewormReviewItem>()
        for (animal in activeAnimals) {
            val ageMonths = runCatching {
                if (animal.dob.isBlank()) null
                else ChronoUnit.MONTHS.between(LocalDate.parse(animal.dob.take(10)), today).coerceAtLeast(0)
            }.getOrNull()

            // 1) Pre-vaccination linked reviews from active upcoming VACCINATION reminders
            val vacReminders = existingReminders.filter { r ->
                r.farmId == farmId &&
                    r.animalId == animal.id &&
                    r.category == ReminderCategory.VACCINATION.name &&
                    !SmartReminderEngine.isTerminalStatus(r.status) &&
                    r.originalDueDate.isNotBlank()
            }
            for (vr in vacReminders) {
                runCatching {
                    val revDate = computePreVaccinationReviewDate(vr.originalDueDate.take(10), preVaccineDays)
                    candidates.add(
                        DewormReviewItem(
                            animalId = animal.id,
                            dueDateIso = revDate,
                            reasons = setOf("Pre-vaccine review (${vr.titleEn})"),
                            mergedDates = setOf(revDate),
                            requiresVetReview = true
                        )
                    )
                }
            }

            // 2) Routine age-based deworming review cycle (kid: 1m, adult: 2m)
            val cycleMonths = if (ageMonths != null && ageMonths < adultAgeMonths) kidCycleMonths else adultCycleMonths
            val baseDateIso = when {
                animal.dob.isNotBlank() -> animal.dob.take(10)
                else -> todayIso
            }
            runCatching {
                val base = LocalDate.parse(baseDateIso)
                val monthsSinceBase = ChronoUnit.MONTHS.between(base, today).coerceAtLeast(0)
                val steps = ((monthsSinceBase / cycleMonths) + 1) * cycleMonths
                val nextDue = addCalendarMonthsClamped(baseDateIso, steps)
                val label = if (cycleMonths == 1L) "Kid 1-month review" else "Adult 2-month review"
                candidates.add(
                    DewormReviewItem(
                        animalId = animal.id,
                        dueDateIso = nextDue,
                        reasons = setOf(label),
                        mergedDates = setOf(nextDue),
                        requiresVetReview = true
                    )
                )
            }
        }

        val merged = mergeOverlappingDewormReviews(candidates, mergeGapDays)
        val out = mutableListOf<ReminderItemEntity>()
        for (item in merged) {
            val animal = activeAnimals.firstOrNull { it.id == item.animalId } ?: continue
            val vacKey = "DEWORM-LINKED-REV"
            val uniqueTuple = "$farmId|${ReminderCategory.DEWORMING.name}|$vacKey|${item.animalId}|${item.dueDateIso}"
            if (!existingKeys.add(uniqueTuple)) continue

            val dueDate = runCatching { LocalDate.parse(item.dueDateIso) }.getOrNull() ?: continue
            val startNotify = dueDate.minusDays(leadDays.coerceAtLeast(1L)).toString()
            val status = when {
                dueDate.isBefore(today) -> ReminderStatus.OVERDUE.name
                dueDate.isEqual(today) -> ReminderStatus.DUE_TODAY.name
                else -> ReminderStatus.SCHEDULED.name
            }
            val reasonSummary = item.reasons.joinToString(" + ")
            out.add(
                ReminderItemEntity(
                    id = "DEW-REV-$farmId-${item.animalId}-${item.dueDateIso}",
                    farmId = farmId,
                    groupKey = "${ReminderCategory.DEWORMING.name}|$vacKey|${item.dueDateIso}",
                    category = ReminderCategory.DEWORMING.name,
                    titleBn = "কৃমিনাশক পর্যালোচনা (ভেট পরামর্শ প্রয়োজন)",
                    titleEn = "Deworming Review (Vet Required)",
                    vaccineId = vacKey,
                    doseNumber = 1,
                    animalId = item.animalId,
                    speciesId = animal.speciesId,
                    originalDueDate = item.dueDateIso,
                    activeDueDate = item.dueDateIso,
                    startNotifyDate = startNotify,
                    status = status,
                    snoozedUntilDate = "",
                    priority = if (status == ReminderStatus.OVERDUE.name) "HIGH" else "MEDIUM",
                    scheduleVersion = 1,
                    requiresVetVerification = true,
                    completedAt = "",
                    lastNotifiedDate = "",
                    notes = "$reasonSummary · Wave $WAVE_MANUAL_YEAR (automationAllowed=$MEDICAL_AUTOMATION_ALLOWED)"
                )
            )
        }
        return out
    }
}
