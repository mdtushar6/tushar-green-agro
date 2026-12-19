package com.goatfarm.manager

import java.text.NumberFormat
import java.time.LocalDate
import java.time.Period
import java.time.YearMonth
import java.time.ZoneId
import java.time.ZonedDateTime
import java.time.format.DateTimeFormatter
import java.time.temporal.ChronoUnit
import java.util.Locale
import kotlin.math.ceil
import kotlin.math.roundToInt

data class AnimalFinancialBreakdown(
    val purchaseCost: Double,
    val directExpenses: Double,
    val feedCosts: Double,
    val healthCosts: Double,
    val totalExpense: Double,
    val totalIncome: Double,
    val netProfit: Double,
    val estimatedValue: Double
)

object FarmCalculators {
    private val dhakaZone: ZoneId = ZoneId.of("Asia/Dhaka")

    fun todayDhaka(): String = LocalDate.now(dhakaZone).toString()

    fun nowDhakaIso(): String =
        ZonedDateTime.now(dhakaZone).format(DateTimeFormatter.ISO_OFFSET_DATE_TIME)

    private val bengaliDigits = charArrayOf('০', '১', '২', '৩', '৪', '৫', '৬', '৭', '৮', '৯')

    fun toBengaliDigits(input: String): String = buildString(input.length) {
        for (ch in input) {
            if (ch in '0'..'9') append(bengaliDigits[ch - '0']) else append(ch)
        }
    }

    private fun formatLakhAmount(amount: Double): String {
        val safe = if (amount.isFinite()) amount else 0.0
        val neg = safe < 0.0
        val absVal = kotlin.math.abs(safe)
        val roundedCents = kotlin.math.round(absVal * 100.0).toLong()
        val intPart = roundedCents / 100L
        val decPart = (roundedCents % 100L).toInt()
        val digits = intPart.toString()
        val groupedInt = if (digits.length <= 3) {
            digits
        } else {
            val last3 = digits.takeLast(3)
            val rest = digits.dropLast(3)
            val sb = StringBuilder()
            var i = rest.length
            var first = true
            while (i > 0) {
                val start = maxOf(0, i - 2)
                if (!first) sb.insert(0, ',')
                sb.insert(0, rest.substring(start, i))
                first = false
                i = start
            }
            sb.append(',').append(last3).toString()
        }
        val decStr = when {
            decPart == 0 -> ""
            decPart % 10 == 0 -> ".${decPart / 10}"
            else -> ".${decPart.toString().padStart(2, '0')}"
        }
        return "${if (neg) "-" else ""}$groupedInt$decStr"
    }

    fun formatBDT(amount: Double): String = "৳${formatLakhAmount(amount)}"

    fun formatBDTLocalized(amount: Double, bn: Boolean): String {
        val formatted = formatLakhAmount(amount)
        return if (bn) "৳ ${toBengaliDigits(formatted)}" else "৳$formatted"
    }

    fun addDays(isoDate: String, days: Int): String {
        return try {
            LocalDate.parse(isoDate).plusDays(days.toLong()).toString()
        } catch (_: Exception) {
            ""
        }
    }

    fun calcExpectedDelivery(
        breedingDate: String,
        speciesId: String,
        catalog: List<SpeciesDefinition>
    ): String {
        val sp = catalog.firstOrNull { it.id == speciesId }
        val days = sp?.gestationOrIncubationDays ?: 150
        return addDays(breedingDate, days)
    }

    fun calcAgeDays(dob: String): Long? {
        if (dob.isBlank()) return null
        return try {
            ChronoUnit.DAYS.between(LocalDate.parse(dob), LocalDate.now(dhakaZone))
        } catch (_: Exception) {
            null
        }
    }

    fun calcAgeLabel(dob: String, bn: Boolean): String {
        if (dob.isBlank()) return if (bn) "অজানা" else "Unknown"
        return try {
            val start = LocalDate.parse(dob)
            val now = LocalDate.now(dhakaZone)
            if (now.isBefore(start)) return if (bn) "০ দিন" else "0d"
            val p = Period.between(start, now)
            when {
                p.years > 0 && p.months > 0 ->
                    if (bn) "${p.years} বছর ${p.months} মাস" else "${p.years}y ${p.months}m"
                p.years > 0 ->
                    if (bn) "${p.years} বছর" else "${p.years}y"
                p.months > 0 ->
                    if (bn) "${p.months} মাস ${p.days} দিন" else "${p.months}m ${p.days}d"
                else ->
                    if (bn) "${p.days} দিন" else "${p.days}d"
            }
        } catch (_: Exception) {
            if (bn) "অজানা" else "Unknown"
        }
    }

    fun calcAnimalFinancialBreakdown(
        animal: AnimalRecord,
        finance: List<FinanceTx>,
        health: List<HealthRecord>,
        vaccinations: List<VaccinationRecord>,
        feedLogs: List<FeedEntry>
    ): AnimalFinancialBreakdown {
        val animalFinance = finance.filter {
            it.farmId == animal.farmId &&
                (it.animalId == animal.id || it.refId == animal.id || it.description.contains(animal.id))
        }
        val purchaseFromFinance = animalFinance
            .filter {
                it.kind == "expense" &&
                    (it.category == "animals" || it.category.contains("পশু ক্রয়", ignoreCase = true) ||
                        it.category.contains("Purchase", ignoreCase = true))
            }
            .sumOf { it.amount }
        val purchaseCost = if (purchaseFromFinance > 0.0) purchaseFromFinance else animal.purchasePrice

        val directExpenses = animalFinance
            .filter {
                it.kind == "expense" &&
                    !(it.category == "animals" || it.category.contains("পশু ক্রয়", ignoreCase = true) ||
                        it.category.contains("Purchase", ignoreCase = true)) &&
                    it.refId.isBlank()
            }
            .sumOf { it.amount }

        val healthCosts = health.filter { it.farmId == animal.farmId && it.animalId == animal.id }.sumOf { it.cost } +
            vaccinations.filter { it.farmId == animal.farmId && it.animalId == animal.id }.sumOf { it.cost }
        val feedCosts = feedLogs.filter { it.farmId == animal.farmId && it.animalId == animal.id }.sumOf { it.cost }
        val totalExpense = purchaseCost + directExpenses + healthCosts + feedCosts
        val totalIncome = animalFinance.filter { it.kind == "income" }.sumOf { it.amount }

        return AnimalFinancialBreakdown(
            purchaseCost = purchaseCost,
            directExpenses = directExpenses,
            feedCosts = feedCosts,
            healthCosts = healthCosts,
            totalExpense = totalExpense,
            totalIncome = totalIncome,
            netProfit = totalIncome - totalExpense,
            estimatedValue = animal.estimatedMarketValue
        )
    }

    fun calcFarmFinanceDeduplicated(
        animals: List<AnimalRecord>,
        finance: List<FinanceTx>,
        farmId: String
    ): Pair<Double, Double> {
        val farmTx = finance.filter { it.farmId == farmId }
        val income = farmTx.filter { it.kind == "income" }.sumOf { it.amount }
        val recordedPurchaseAnimalIds = farmTx
            .filter {
                it.kind == "expense" &&
                    (it.category == "animals" || it.category.contains("পশু ক্রয়", ignoreCase = true))
            }
            .mapNotNull { it.animalId.ifBlank { it.refId }.ifBlank { null } }
            .toSet()
        val unrecordedPurchaseSum = animals
            .filter { it.farmId == farmId && it.id !in recordedPurchaseAnimalIds }
            .sumOf { it.purchasePrice }
        val expense = farmTx.filter { it.kind == "expense" }.sumOf { it.amount } + unrecordedPurchaseSum
        return income to expense
    }

    fun detectInbreedingRisk(
        damId: String,
        sireId: String,
        animals: List<AnimalRecord>
    ): String? {
        if (damId.isBlank() || sireId.isBlank()) return null
        if (damId == sireId) return "Same animal selected as Dam & Sire"
        val map = animals.associateBy { it.id }
        val dam = map[damId] ?: return null
        val sire = map[sireId] ?: return null
        if (dam.fatherId == sire.id || sire.motherId == dam.id) {
            return "High Risk: Parent-offspring breeding detected"
        }
        val damParents = listOf(dam.motherId, dam.fatherId).filter { it.isNotBlank() }
        val sireParents = listOf(sire.motherId, sire.fatherId).filter { it.isNotBlank() }
        val shared = damParents.firstOrNull { it in sireParents }
        return if (shared != null) "Inbreeding Risk: Shared parent ($shared)" else null
    }

    fun calcFodderLandDecimal(dailyFodderKg: Double, yieldPerDec: Double = 120.0, rotationDays: Int = 55): Double {
        if (dailyFodderKg <= 0.0) return 0.0
        val total = dailyFodderKg * rotationDays
        return ceil((total / yieldPerDec.coerceAtLeast(1.0)) * 10.0) / 10.0
    }

    fun calcFcr(totalFeedKg: Double, aliveCount: Int, avgWeightKg: Double): Double {
        val meat = aliveCount * avgWeightKg
        return if (meat > 0.0) totalFeedKg / meat else 0.0
    }

    data class LandConversion(
        val decimal: Double,
        val bigha: Double,
        val acre: Double,
        val hectare: Double
    )

    fun convertLand(value: Double, fromUnit: String): LandConversion {
        val dec = when (fromUnit.lowercase()) {
            "bigha", "বিঘা" -> value * 33.0
            "acre", "একর" -> value * 100.0
            "hectare", "হেক্টর" -> value * 247.105
            else -> value
        }
        return LandConversion(
            decimal = dec,
            bigha = dec / 33.0,
            acre = dec / 100.0,
            hectare = dec / 247.105
        )
    }

    data class WeightConversion(
        val gram: Double,
        val kg: Double,
        val ton: Double
    )

    fun convertWeight(value: Double, fromUnit: String): WeightConversion {
        val kg = when (fromUnit.lowercase()) {
            "gram", "g", "গ্রাম" -> value / 1000.0
            "ton", "টন" -> value * 1000.0
            else -> value
        }
        return WeightConversion(
            gram = kg * 1000.0,
            kg = kg,
            ton = kg / 1000.0
        )
    }

    data class DailyFeedRequirement(
        val dryFeedKg: Double,
        val greenFodderKg: Double
    )

    fun calcDailyFeedRequirement(
        animals: List<AnimalRecord>,
        catalog: List<SpeciesDefinition>
    ): DailyFeedRequirement {
        val byId = catalog.associateBy { it.id }
        var dry = 0.0
        var green = 0.0
        for (a in animals) {
            if (a.archived || a.status == "sold" || a.status == "deceased") continue
            val sp = byId[a.speciesId] ?: continue
            dry += sp.dailyFeedKgPerAnimal
            green += sp.dailyFodderKgPerAnimal
        }
        return DailyFeedRequirement(dryFeedKg = dry, greenFodderKg = green)
    }

    data class FarmScoreCategory(
        val key: String,
        val labelBn: String,
        val labelEn: String,
        val score: Int,
        val maxScore: Int
    )

    data class FarmManagementScore(
        val totalScore: Int,
        val breakdown: List<FarmScoreCategory>,
        val recommendationsBn: List<String>,
        val recommendationsEn: List<String>
    )

    fun calcFarmManagementScore(
        animals: List<AnimalRecord>,
        farmId: String,
        vaccinatedAnimalIds: Set<String>,
        inventory: List<InventoryItem>,
        tasks: List<FarmTask>,
        finance: List<FinanceTx>,
        pinConfigured: Boolean,
        hasBackupOrAudit: Boolean
    ): FarmManagementScore {
        val activeAnimals = animals.filter {
            it.farmId == farmId && !it.archived && it.status != "sold" && it.status != "deceased"
        }
        val farmInv = inventory.filter { it.farmId == farmId }
        val farmTasks = tasks.filter { it.farmId == farmId }
        val farmFin = finance.filter { it.farmId == farmId }

        val profileScore = if (activeAnimals.isEmpty()) {
            10
        } else {
            val complete = activeAnimals.count { it.breed.isNotBlank() && it.currentWeightKg > 0.0 && it.location.isNotBlank() }
            ((complete.toDouble() / activeAnimals.size) * 20.0).roundToInt().coerceIn(0, 20)
        }

        val vaccineScore = if (activeAnimals.isEmpty()) {
            10
        } else {
            val covered = activeAnimals.count { it.id in vaccinatedAnimalIds }
            val base = ((covered.toDouble() / activeAnimals.size) * 20.0).roundToInt()
            (base + if (vaccinatedAnimalIds.isNotEmpty()) 4 else 0).coerceIn(0, 20)
        }

        val stockScore = if (farmInv.isEmpty()) {
            8
        } else {
            val lowCount = farmInv.count { it.quantity <= it.minAlertQty }
            (15 - lowCount * 3).coerceIn(0, 15)
        }

        val opsScore = if (farmTasks.isEmpty()) {
            8
        } else {
            val done = farmTasks.count { it.done }
            ((done.toDouble() / farmTasks.size) * 20.0).roundToInt().coerceIn(0, 20)
        }

        var finSafetyScore = 5 // Local offline Room storage active baseline (matches web auto-backup baseline)
        if (farmFin.isNotEmpty()) finSafetyScore += 10
        if (hasBackupOrAudit) finSafetyScore += 5
        if (pinConfigured) finSafetyScore += 5

        val breakdown = listOf(
            FarmScoreCategory("profile", "পশুর প্রোফাইল", "Profiles", profileScore, 20),
            FarmScoreCategory("vaccine", "টিকা ও স্বাস্থ্য", "Vaccination", vaccineScore, 20),
            FarmScoreCategory("stock", "স্টক অবস্থা", "Inventory", stockScore, 15),
            FarmScoreCategory("ops", "কাজ ও বায়োসিকিউরিটি", "Tasks & Bio", opsScore, 20),
            FarmScoreCategory("fin", "হিসাব ও নিরাপত্তা", "Finance & Safety", finSafetyScore, 25)
        )
        val total = breakdown.sumOf { it.score }.coerceIn(0, 100)

        val recBn = mutableListOf<String>()
        val recEn = mutableListOf<String>()
        if (profileScore < 16) {
            recBn += "সকল পশুর জাত, ওজন ও শেডের তথ্য সম্পূর্ণ করুন।"
            recEn += "Complete breed, weight, and shed details on all animal profiles."
        }
        if (vaccineScore < 15) {
            recBn += "পশু ও পোলট্রির নিয়মিত টিকার রেকর্ড হালনাগাদ রাখুন।"
            recEn += "Update vaccination schedules across livestock and poultry."
        }
        if (stockScore < 12) {
            recBn += "কম স্টক থাকা খাদ্য ও ওষুধ দ্রুত রিস্টক করুন।"
            recEn += "Restock low feed and medicine inventory items."
        }
        if (!pinConfigured) {
            recBn += "ডেটা সুরক্ষার জন্য Master Security PIN সেট করুন।"
            recEn += "Set a Master Security PIN to protect edit and delete actions."
        }
        if (recBn.isEmpty()) {
            recBn += "খামার ব্যবস্থাপনা চমৎকার অবস্থায় আছে! নিয়মিত ব্যাকআপ বজায় রাখুন।"
            recEn += "Farm management score is strong! Keep regular backups active."
        }
        return FarmManagementScore(total, breakdown, recBn, recEn)
    }

    data class MonthlyFinancePoint(
        val yearMonth: String,
        val labelEn: String,
        val labelBn: String,
        val income: Double,
        val expense: Double
    )

    private val shortMonthsEn = arrayOf("Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec")
    private val shortMonthsBn = arrayOf("জানু", "ফেব্রু", "মার্চ", "এপ্রি", "মে", "জুন", "জুলা", "আগ", "সেপ্টে", "অক্টো", "নভে", "ডিসে")

    fun calcMonthlyFinanceSeries(
        finance: List<FinanceTx>,
        farmId: String,
        todayIso: String,
        months: Int = 6
    ): List<MonthlyFinancePoint> {
        val anchor = try {
            YearMonth.from(LocalDate.parse(todayIso.take(10)))
        } catch (_: Exception) {
            YearMonth.now(dhakaZone)
        }
        val farmTx = finance.filter { it.farmId == farmId }
        val count = months.coerceIn(1, 12)
        return (count - 1 downTo 0).map { offset ->
            val ym = anchor.minusMonths(offset.toLong())
            val key = ym.toString()
            val inc = farmTx.filter { it.kind == "income" && it.date.startsWith(key) }.sumOf { it.amount }
            val exp = farmTx.filter { it.kind == "expense" && it.date.startsWith(key) }.sumOf { it.amount }
            val idx = ym.monthValue - 1
            MonthlyFinancePoint(key, shortMonthsEn[idx], shortMonthsBn[idx], inc, exp)
        }
    }

    data class ExpenseSlice(
        val category: String,
        val amount: Double,
        val share: Float
    )

    fun calcExpenseCategorySeries(
        finance: List<FinanceTx>,
        farmId: String,
        minDateIso: String? = null
    ): List<ExpenseSlice> {
        val grouped = LinkedHashMap<String, Double>()
        for (tx in finance) {
            if (tx.farmId != farmId || tx.kind != "expense" || tx.amount <= 0.0) continue
            if (minDateIso != null && tx.date < minDateIso) continue
            val cat = tx.category.ifBlank { "অন্যান্য" }
            grouped[cat] = (grouped[cat] ?: 0.0) + tx.amount
        }
        val total = grouped.values.sum()
        if (total <= 0.0) return emptyList()
        val sorted = grouped.entries.sortedByDescending { it.value }
        val top = if (sorted.size <= 5) {
            sorted.map { it.key to it.value }
        } else {
            val head = sorted.take(4).map { it.key to it.value }
            val other = sorted.drop(4).sumOf { it.value }
            head + ("অন্যান্য" to other)
        }
        return top.map { (cat, amt) -> ExpenseSlice(cat, amt, (amt / total).toFloat().coerceIn(0f, 1f)) }
    }

    data class FeedFormulaIngredientRef(
        val nameBn: String,
        val nameEn: String,
        val kgForBatch: Double,
        val proteinPct: Double,
        val energyKcalPerKg: Double,
        val costPerKg: Double
    )

    data class ReferenceFeedFormula(
        val id: String,
        val nameBn: String,
        val nameEn: String,
        val verificationStatus: String,
        val claimedTotalKg: Double,
        val actualTotalKg: Double,
        val discrepancyKg: Double,
        val ingredients: List<FeedFormulaIngredientRef>
    )

    data class FeedFormulaValidation(
        val sum: Double,
        val expectedTotal: Double,
        val discrepancy: Double,
        val isValid: Boolean
    )

    data class ScaledFeedIngredient(
        val name: String,
        val scaledKg: Double,
        val ratioPct: Double,
        val estimatedCost: Double
    )

    // Goat Fattening Concentrate Reference (97 kg listed sum vs 100 kg header -> 3 kg discrepancy preserved explicitly)
    val goatFatteningReferenceFormula = ReferenceFeedFormula(
        id = "REF-GOAT-FATTENING-97KG",
        nameBn = "ছাগল দ্রুত মোটাতাজাকরণ দানাদার খাদ্য (আপলোডকৃত রেফারেন্স রেসিপি)",
        nameEn = "Goat Fattening Concentrate (Uploaded Reference Recipe)",
        verificationStatus = "unverified_reference",
        claimedTotalKg = 100.0,
        actualTotalKg = 97.0,
        discrepancyKg = 3.0,
        ingredients = listOf(
            FeedFormulaIngredientRef("ভুট্টা ভাঙা / গম ভাঙা", "Crushed Maize / Wheat", 35.0, 9.5, 3300.0, 38.0),
            FeedFormulaIngredientRef("গম বা চালের ভুসি", "Wheat / Rice Bran", 25.0, 14.5, 2350.0, 34.0),
            FeedFormulaIngredientRef("সরিষার খৈল / তিল খৈল", "Mustard / Sesame Oil Cake", 15.0, 35.0, 2550.0, 58.0),
            FeedFormulaIngredientRef("সয়াবিন মিল / ডালের খোসা", "Soybean Meal / Pulse Husk", 15.0, 38.0, 2700.0, 66.0),
            FeedFormulaIngredientRef("ডিএসিপি (DCP) বা ঝিনুক গুঁড়া", "DCP / Oyster Shell Powder", 2.0, 0.0, 0.0, 75.0),
            FeedFormulaIngredientRef("মিনারেল প্রিমিক্স", "Mineral Premix", 1.5, 0.0, 0.0, 240.0),
            FeedFormulaIngredientRef("সাধারণ লবণ", "Common Salt", 1.5, 0.0, 0.0, 25.0),
            FeedFormulaIngredientRef("গুড় বা চিটাগুড় (Molasses)", "Jaggery / Molasses", 2.0, 3.0, 2400.0, 48.0)
        )
    )

    fun validateFeedFormulaTotals(
        quantities: List<Double>,
        expectedTotal: Double = 100.0
    ): FeedFormulaValidation {
        val sum = kotlin.math.round(quantities.sumOf { maxOf(0.0, it) } * 100.0) / 100.0
        val discrepancy = kotlin.math.round((expectedTotal - sum) * 100.0) / 100.0
        return FeedFormulaValidation(
            sum = sum,
            expectedTotal = expectedTotal,
            discrepancy = discrepancy,
            isValid = kotlin.math.abs(discrepancy) < 0.01
        )
    }

    fun scaleFeedFormulaBatch(
        ingredients: List<FeedFormulaIngredientRef>,
        targetBatchKg: Double
    ): List<ScaledFeedIngredient> {
        val rawTotal = ingredients.sumOf { maxOf(0.0, it.kgForBatch) }
        val divisor = if (rawTotal > 0.0) rawTotal else 100.0
        return ingredients.map { ing ->
            val qty = maxOf(0.0, ing.kgForBatch)
            val scaledKg = kotlin.math.round(((qty / divisor) * targetBatchKg) * 100.0) / 100.0
            val ratioPct = kotlin.math.round(((qty / divisor) * 100.0) * 10.0) / 10.0
            ScaledFeedIngredient(
                name = ing.nameBn,
                scaledKg = scaledKg,
                ratioPct = ratioPct,
                estimatedCost = kotlin.math.round(scaledKg * ing.costPerKg * 100.0) / 100.0
            )
        }
    }
}
