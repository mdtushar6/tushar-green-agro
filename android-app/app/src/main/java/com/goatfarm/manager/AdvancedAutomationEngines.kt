package com.goatfarm.manager

import java.time.LocalDate
import java.time.temporal.ChronoUnit
import kotlin.math.abs

/**
 * Pure deterministic engines mirroring Sections 131-138 of the Master Spec:
 * 131 Rule Preview | 132 Smart Correction | 133 Missed Reminder Recovery
 * 134 FEFO Stock Reservation | 135 Withdrawal Safety (unknown != 0)
 * 136 Read-Only QR Task Verification | 137 Prediction Accuracy | 138 Monitoring Snapshot
 */
object AdvancedAutomationEngines {

    // 131. 30-day dry-run rule preview (never mutates live data)
    data class PreviewTask(
        val key: String,
        val animalId: String,
        val speciesId: String,
        val title: String,
        val dueDateIso: String
    )

    data class PreviewResult(
        val changedCount: Int,
        val canceledCount: Int,
        val affectedAnimalIds: Set<String>,
        val conflictNotes: List<String>,
        val estimatedBudgetBdt: Int,
        val appliedToLiveData: Boolean = false
    )

    fun previewRuleChange30Days(
        tasks: List<PreviewTask>,
        shiftDays: Long,
        cancelOverdue: Boolean,
        todayIso: String,
        unitCostBdt: Int = 25
    ): PreviewResult {
        val today = LocalDate.parse(todayIso)
        var changed = 0
        var canceled = 0
        val affected = mutableSetOf<String>()
        val conflicts = mutableListOf<String>()
        for (task in tasks) {
            val due = LocalDate.parse(task.dueDateIso)
            affected.add(task.animalId)
            if (cancelOverdue && due.isBefore(today)) {
                canceled += 1
            } else if (shiftDays != 0L) {
                changed += 1
                val next = due.plusDays(shiftDays)
                if (next.isBefore(today)) {
                    conflicts.add("${task.animalId}: shifted date $next is in the past")
                }
            }
        }
        return PreviewResult(
            changedCount = changed,
            canceledCount = canceled,
            affectedAnimalIds = affected,
            conflictNotes = conflicts,
            estimatedBudgetBdt = changed * unitCostBdt.coerceAtLeast(0),
            appliedToLiveData = false
        )
    }

    // 132. Smart correction entry with immutable original reference & idempotency key
    data class SmartCorrectionEntry(
        val idempotencyKey: String,
        val module: String,
        val originalRecordId: String,
        val reason: String,
        val stockDeltaQty: Double,
        val costDeltaBdt: Double,
        val requiresApproval: Boolean,
        val approvalStatus: String,
        val pinVerified: Boolean
    )

    fun createSmartCorrection(
        module: String,
        originalRecordId: String,
        reason: String,
        stockDeltaQty: Double,
        costDeltaBdt: Double,
        actorRole: String,
        pinVerified: Boolean
    ): SmartCorrectionEntry {
        val isMedical = module.equals("health", ignoreCase = true) ||
            module.equals("vaccination", ignoreCase = true)
        val requiresApproval = isMedical || actorRole.equals("worker", ignoreCase = true)
        val key = "CORR|$module|$originalRecordId|$stockDeltaQty|$costDeltaBdt|${reason.trim()}"
        return SmartCorrectionEntry(
            idempotencyKey = key,
            module = module,
            originalRecordId = originalRecordId,
            reason = reason.trim(),
            stockDeltaQty = stockDeltaQty,
            costDeltaBdt = costDeltaBdt,
            requiresApproval = requiresApproval,
            approvalStatus = if (requiresApproval) "pending_review" else "approved",
            pinVerified = pinVerified
        )
    }

    // 133. Missed reminder recovery summary (single consolidated alert, zero spam)
    data class CandidateAlert(
        val key: String,
        val title: String,
        val dueDateIso: String,
        val completed: Boolean = false,
        val cancelled: Boolean = false
    )

    data class RecoverySummary(
        val missedDays: Long,
        val consolidatedCount: Int,
        val duplicatesSuppressed: Int,
        val items: List<CandidateAlert>
    )

    fun buildMissedReminderSummary(
        lastSuccessfulDateIso: String,
        todayIso: String,
        candidates: List<CandidateAlert>
    ): RecoverySummary {
        val last = LocalDate.parse(lastSuccessfulDateIso)
        val today = LocalDate.parse(todayIso)
        val missedDays = ChronoUnit.DAYS.between(last, today).coerceAtLeast(0)
        val seen = mutableSetOf<String>()
        val active = mutableListOf<CandidateAlert>()
        var dupes = 0
        for (item in candidates) {
            if (item.completed || item.cancelled) continue
            if (item.dueDateIso > todayIso) continue
            if (!seen.add(item.key)) {
                dupes += 1
                continue
            }
            active.add(item)
        }
        return RecoverySummary(missedDays, active.size, dupes, active)
    }

    // 134. FEFO automatic stock reservation (earliest expiry first, prevents double-allocation)
    data class StockLot(
        val inventoryId: String,
        val itemName: String,
        val quantity: Int,
        val expiryDateIso: String
    )

    data class StockReservation(
        val groupKey: String,
        val inventoryId: String,
        val reservedQty: Int,
        val expiryDateIso: String
    )

    data class FefoResult(
        val reservedQty: Int,
        val shortageQty: Int,
        val newAllocations: List<StockReservation>
    )

    fun reserveStockFefo(
        groupKey: String,
        itemName: String,
        requestedQty: Int,
        lots: List<StockLot>,
        existingReservations: List<StockReservation>,
        todayIso: String
    ): FefoResult {
        val existingForGroup = existingReservations.filter { it.groupKey == groupKey }
        if (existingForGroup.isNotEmpty()) {
            val total = existingForGroup.sumOf { it.reservedQty }
            return FefoResult(total, (requestedQty - total).coerceAtLeast(0), emptyList())
        }
        val heldByLot = existingReservations.groupBy { it.inventoryId }
            .mapValues { entry -> entry.value.sumOf { it.reservedQty } }
        val sortedLots = lots.filter {
            it.itemName.contains(itemName, ignoreCase = true) &&
                (it.expiryDateIso.isBlank() || it.expiryDateIso >= todayIso) &&
                it.quantity > 0
        }.sortedBy { it.expiryDateIso.ifBlank { "9999-12-31" } }

        var remaining = requestedQty.coerceAtLeast(0)
        val allocations = mutableListOf<StockReservation>()
        for (lot in sortedLots) {
            val free = (lot.quantity - (heldByLot[lot.inventoryId] ?: 0)).coerceAtLeast(0)
            if (free <= 0) continue
            val take = minOf(remaining, free)
            if (take > 0) {
                allocations.add(StockReservation(groupKey, lot.inventoryId, take, lot.expiryDateIso))
                remaining -= take
            }
            if (remaining <= 0) break
        }
        return FefoResult(requestedQty.coerceAtLeast(0) - remaining, remaining, allocations)
    }

    // 135. Withdrawal period safety check (null = unknown, NEVER treated as 0)
    enum class WithdrawalStatus { SAFE, BLOCKED_ACTIVE, REVIEW_UNKNOWN }

    data class WithdrawalEntry(
        val productName: String,
        val lastAdministeredIso: String,
        val withdrawalDays: Int? // null means unknown -> REVIEW_UNKNOWN
    )

    fun evaluateWithdrawalSafety(entries: List<WithdrawalEntry>, refDateIso: String): WithdrawalStatus {
        val ref = LocalDate.parse(refDateIso)
        var hasUnknown = false
        for (e in entries) {
            val w = e.withdrawalDays
            if (w == null) {
                hasUnknown = true
                continue
            }
            if (w > 0) {
                val safeAfter = LocalDate.parse(e.lastAdministeredIso).plusDays(w.toLong())
                if (safeAfter.isAfter(ref)) {
                    return WithdrawalStatus.BLOCKED_ACTIVE
                }
            }
        }
        return if (hasUnknown) WithdrawalStatus.REVIEW_UNKNOWN else WithdrawalStatus.SAFE
    }

    // 136. Read-only QR task verification (never mutates task state)
    enum class QrVerifyStatus { OK, WRONG_ANIMAL, ALREADY_COMPLETED, NOT_FOUND }

    fun verifyQrTaskReadOnly(
        scannedId: String,
        knownAnimalIds: Set<String>,
        expectedAnimalId: String?,
        taskAlreadyCompleted: Boolean
    ): Pair<QrVerifyStatus, Boolean> {
        val normalized = scannedId.trim().uppercase()
        if (normalized !in knownAnimalIds.map { it.uppercase() }) {
            return QrVerifyStatus.NOT_FOUND to false
        }
        if (expectedAnimalId != null && !expectedAnimalId.equals(normalized, ignoreCase = true)) {
            return QrVerifyStatus.WRONG_ANIMAL to false
        }
        if (taskAlreadyCompleted) {
            return QrVerifyStatus.ALREADY_COMPLETED to false
        }
        return QrVerifyStatus.OK to false
    }

    // 137. Prediction accuracy (MAPE gate blocks auto-plan on repeated large errors)
    data class AccuracyResult(
        val sampleCount: Int,
        val mapePct: Double,
        val reliability: String,
        val autoPlanAllowed: Boolean
    )

    fun evaluatePredictionAccuracy(pairs: List<Pair<Double, Double>>): AccuracyResult {
        val valid = pairs.filter { it.second > 0.0 }
        if (valid.size < 3) {
            return AccuracyResult(valid.size, 0.0, "insufficient_data", false)
        }
        val mape = valid.map { (pred, act) -> (abs(pred - act) / act) * 100.0 }.average()
        val rounded = Math.round(mape * 10.0) / 10.0
        return when {
            rounded <= 10.0 -> AccuracyResult(valid.size, rounded, "high", true)
            rounded <= 22.0 -> AccuracyResult(valid.size, rounded, "medium", false)
            else -> AccuracyResult(valid.size, rounded, "low", false)
        }
    }
}
