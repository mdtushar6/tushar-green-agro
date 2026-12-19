package com.goatfarm.manager

import java.time.LocalDate
import java.time.ZoneId
import java.time.format.DateTimeFormatter
import java.time.temporal.ChronoUnit
import java.util.UUID

enum class ReminderCategory(val bn: String, val en: String) {
    VACCINATION("টিকা", "Vaccination"),
    DEWORMING("কৃমিনাশক", "Deworming"),
    MEDICINE("ওষুধ", "Medicine"),
    HEALTH_CHECKUP("স্বাস্থ্য পরীক্ষা", "Health Checkup"),
    BREEDING("প্রজনন", "Breeding"),
    PREGNANCY_DELIVERY("গর্ভধারণ ও প্রসব", "Pregnancy & Delivery"),
    FEEDING("খাদ্য", "Feeding"),
    FARM_TASKS("খামারের কাজ", "Farm Tasks"),
    QUARANTINE("কোয়ারেন্টাইন", "Quarantine"),
    CUSTOM("কাস্টম রিমাইন্ডার", "Custom Reminder")
}

enum class ReminderStatus(val bn: String, val en: String) {
    SCHEDULED("নির্ধারিত", "Scheduled"),
    DUE_TODAY("আজ নির্ধারিত", "Due Today"),
    VIEWED("দেখা হয়েছে", "Viewed"),
    PENDING("অপেক্ষমাণ", "Pending"),
    COMPLETED("সম্পন্ন", "Completed"),
    OVERDUE("সময় উত্তীর্ণ", "Overdue"),
    SNOOZED("স্নুজড", "Snoozed"),
    CANCELLED("বাতিল", "Cancelled")
}

data class VeterinaryVaccineSchedule(
    val vaccineId: String,
    val speciesId: String,
    val vaccineNameBn: String,
    val vaccineNameEn: String,
    val diseaseNameBn: String,
    val diseaseNameEn: String,
    val eligibleAgeDays: Int,
    val maternalVaccinatedDelayDays: Int,
    val doseCount: Int,
    val boosterIntervalDays: Int,
    val revaccinationIntervalDays: Int,
    val contraindicationsBn: String,
    val precautionsBn: String,
    val source: String,
    val approvalDate: String,
    val scheduleVersion: Int = 1,
    val reasonBn: String = "",
    val reasonEn: String = "",
    val seasonalMonths: List<Int> = emptyList(),
    val seasonalGroupCode: String = "",
    val postPurchaseDelayDays: Int = 14
)

data class GroupedReminderCluster(
    val groupKey: String,
    val category: ReminderCategory,
    val titleBn: String,
    val titleEn: String,
    val vaccineId: String,
    val originalDueDate: String,
    val activeDueDate: String,
    val scheduleVersion: Int,
    val items: List<ReminderItemEntity>,
    val activeItems: List<ReminderItemEntity>,
    val completedItems: List<ReminderItemEntity>,
    val daysRemaining: Long,
    val isOverdue: Boolean,
    val requiresVetVerification: Boolean,
    val speciesAnimalIds: Map<String, List<String>>
) {
    val remainingCount: Int get() = activeItems.size
    val totalCount: Int get() = items.size
}

data class DailyInboxSummary(
    val todayDateIso: String,
    val todayCount: Int,
    val completedTodayCount: Int,
    val pendingTodayCount: Int,
    val overdueCount: Int,
    val tomorrowCount: Int,
    val next7DaysCount: Int,
    val next30DaysCount: Int,
    val totalActiveCount: Int,
    val completedAllCount: Int,
    val awaitingVaccinationAnimalsCount: Int,
    val awaitingVetVerificationCount: Int
)

data class VaccinePurchaseNeed(
    val vaccineId: String,
    val vaccineNameBn: String,
    val vaccineNameEn: String,
    val earliestDueDate: String,
    val dosesNeeded: Int,
    val animalIds: List<String>
)

object DefaultVaccinationCatalog {
    /**
     * Veterinarian-approved baseline immunization schedules (DLS Bangladesh / Veterinary Reference).
     * Never altered silently; versioned for safe auditing and tracking.
     */
    val schedules: List<VeterinaryVaccineSchedule> = listOf(
        // GOAT
        VeterinaryVaccineSchedule(
            vaccineId = "VAC-GT-PPR",
            speciesId = "goat",
            vaccineNameBn = "PPR টিকা",
            vaccineNameEn = "PPR Vaccine",
            diseaseNameBn = "পিপিআর (ছাগলের মহামারি)",
            diseaseNameEn = "Peste des Petits Ruminants",
            eligibleAgeDays = 90,
            maternalVaccinatedDelayDays = 120,
            doseCount = 1,
            boosterIntervalDays = 0,
            revaccinationIntervalDays = 365,
            contraindicationsBn = "অসুস্থ বা অতি দুর্বল ছাগলকে দেবেন না।",
            precautionsBn = "কোল্ড-চেইন (২–৮° সে.) বজায় রেখে ভেটেরিনারি পরামর্শে দিন।",
            source = "DLS Bangladesh Standard Protocol",
            approvalDate = "2025-01-01",
            scheduleVersion = 1,
            reasonBn = "পিপিআর বা ছাগলের মারাত্মক মহামারি (জ্বর, পাতলা পায়খানা, মুখের ঘা ও উচ্চ মৃত্যুহার) থেকে সুরক্ষা দেয়।",
            reasonEn = "Protects against deadly PPR viral plague causing fever, diarrhea, and high mortality.",
            postPurchaseDelayDays = 7
        ),
        VeterinaryVaccineSchedule(
            vaccineId = "VAC-GT-POX",
            speciesId = "goat",
            vaccineNameBn = "গোট পক্স টিকা",
            vaccineNameEn = "Goat Pox Vaccine",
            diseaseNameBn = "ছাগলের বসন্ত",
            diseaseNameEn = "Goat Pox",
            eligibleAgeDays = 90,
            maternalVaccinatedDelayDays = 120,
            doseCount = 1,
            boosterIntervalDays = 0,
            revaccinationIntervalDays = 365,
            contraindicationsBn = "জ্বর বা গর্ভাবস্থার শেষ পর্যায়ে সতর্ক থাকুন।",
            precautionsBn = "ভ্যাকসিন দেওয়ার পূর্বে ভেটেরিনারি পরীক্ষা করুন।",
            source = "DLS Bangladesh Standard Protocol",
            approvalDate = "2025-01-01",
            scheduleVersion = 1,
            reasonBn = "ছাগলের বসন্ত রোগে চামড়ার গুটি, জ্বর, শ্বাসকষ্ট ও ওজন হ্রাস প্রতিরোধ করে।",
            reasonEn = "Prevents goat pox skin lesions, fever, respiratory distress, and weight loss.",
            postPurchaseDelayDays = 14
        ),
        VeterinaryVaccineSchedule(
            vaccineId = "VAC-GT-FMD",
            speciesId = "goat",
            vaccineNameBn = "FMD (ক্ষুরারোগ) টিকা",
            vaccineNameEn = "FMD Vaccine",
            diseaseNameBn = "ক্ষুরারোগ",
            diseaseNameEn = "Foot and Mouth Disease",
            eligibleAgeDays = 120,
            maternalVaccinatedDelayDays = 120,
            doseCount = 2,
            boosterIntervalDays = 30,
            revaccinationIntervalDays = 180,
            contraindicationsBn = "অ্যাক্টিভ ক্ষুরারোগ আক্রান্ত পশুকে দেবেন না।",
            precautionsBn = "প্রথম ডোজের পর ৩০ দিনে বুস্টার এবং প্রতি ৬ মাসে পুনরাবৃত্তি (ভেট অনুমোদিত)।",
            source = "DLS Bangladesh Standard Protocol",
            approvalDate = "2025-01-01",
            scheduleVersion = 1,
            reasonBn = "মুখ ও খুরার ঘা, খোঁড়া হওয়া, খাওয়া কমে যাওয়া এবং ক্ষুরারোগের সংক্রমণ প্রতিরোধ করে।",
            reasonEn = "Prevents mouth and hoof blisters, lameness, appetite loss, and FMD outbreaks.",
            seasonalMonths = listOf(3, 9),
            seasonalGroupCode = "SEASONAL-FMD",
            postPurchaseDelayDays = 21
        ),
        // CATTLE
        VeterinaryVaccineSchedule(
            vaccineId = "VAC-CT-FMD",
            speciesId = "cattle",
            vaccineNameBn = "FMD (ক্ষুরারোগ) টিকা",
            vaccineNameEn = "FMD Vaccine",
            diseaseNameBn = "ক্ষুরারোগ",
            diseaseNameEn = "Foot and Mouth Disease",
            eligibleAgeDays = 120,
            maternalVaccinatedDelayDays = 120,
            doseCount = 2,
            boosterIntervalDays = 30,
            revaccinationIntervalDays = 180,
            contraindicationsBn = "তীব্র জ্বর বা অসুস্থ অবস্থায় দেবেন না।",
            precautionsBn = "কোল্ড-চেইন ২–৮° সে. বজায় রাখুন।",
            source = "DLS Bangladesh Standard Protocol",
            approvalDate = "2025-01-01",
            scheduleVersion = 1,
            reasonBn = "গরুর ক্ষুরারোগ, দুধ কমে যাওয়া, মুখ-খুরার ক্ষত ও বাছুরের মৃত্যুঝুঁকি কমায়।",
            reasonEn = "Protects cattle against FMD, sudden milk drop, oral/hoof lesions, and calf mortality.",
            seasonalMonths = listOf(3, 9),
            seasonalGroupCode = "SEASONAL-FMD",
            postPurchaseDelayDays = 21
        ),
        VeterinaryVaccineSchedule(
            vaccineId = "VAC-CT-ANTHRAX",
            speciesId = "cattle",
            vaccineNameBn = "তড়কা (Anthrax) টিকা",
            vaccineNameEn = "Anthrax Spore Vaccine",
            diseaseNameBn = "তড়কা রোগ",
            diseaseNameEn = "Anthrax",
            eligibleAgeDays = 180,
            maternalVaccinatedDelayDays = 180,
            doseCount = 1,
            boosterIntervalDays = 0,
            revaccinationIntervalDays = 365,
            contraindicationsBn = "গর্ভাবস্থার শেষ মাসে পরিহার করুন; অ্যান্টিবায়োটিকের সাথে নয়।",
            precautionsBn = "শুধুমাত্র লাইসেন্সপ্রাপ্ত ভেটেরিনারি তত্ত্বাবধানে প্রয়োগ করুন।",
            source = "DLS Bangladesh Standard Protocol",
            approvalDate = "2025-01-01",
            scheduleVersion = 1,
            reasonBn = "হঠাৎ প্রাণঘাতী তড়কা রোগ থেকে গরু ও খামারের মানুষদের সুরক্ষা দেয়।",
            reasonEn = "Prevents sudden fatal anthrax outbreaks and protects both herd and handlers.",
            seasonalMonths = listOf(5),
            seasonalGroupCode = "SEASONAL-ANTHRAX",
            postPurchaseDelayDays = 28
        ),
        VeterinaryVaccineSchedule(
            vaccineId = "VAC-CT-BQ",
            speciesId = "cattle",
            vaccineNameBn = "বাদলা (Black Quarter) টিকা",
            vaccineNameEn = "Black Quarter Vaccine",
            diseaseNameBn = "বাদলা রোগ",
            diseaseNameEn = "Black Quarter",
            eligibleAgeDays = 180,
            maternalVaccinatedDelayDays = 180,
            doseCount = 1,
            boosterIntervalDays = 0,
            revaccinationIntervalDays = 365,
            contraindicationsBn = "অসুস্থ পশুকে দেবেন না।",
            precautionsBn = "বর্ষার আগে ভেটেরিনারি পরামর্শে সম্পন্ন করুন।",
            source = "DLS Bangladesh Standard Protocol",
            approvalDate = "2025-01-01",
            scheduleVersion = 1,
            reasonBn = "বর্ষাকালে মাংসপেশি ফুলে ওঠা ও তীব্র বাদলা রোগ থেকে দ্রুত মৃত্যু রোধ করে।",
            reasonEn = "Prevents acute fatal black quarter muscle swelling common before/during monsoon.",
            seasonalMonths = listOf(4),
            seasonalGroupCode = "SEASONAL-BQ",
            postPurchaseDelayDays = 14
        ),
        VeterinaryVaccineSchedule(
            vaccineId = "VAC-CT-HS",
            speciesId = "cattle",
            vaccineNameBn = "গলাফুলা (HS) টিকা",
            vaccineNameEn = "Haemorrhagic Septicaemia Vaccine",
            diseaseNameBn = "গলাফুলা",
            diseaseNameEn = "Haemorrhagic Septicaemia",
            eligibleAgeDays = 180,
            maternalVaccinatedDelayDays = 180,
            doseCount = 1,
            boosterIntervalDays = 0,
            revaccinationIntervalDays = 365,
            contraindicationsBn = "জ্বর বা দুর্বল অবস্থায় দেবেন না।",
            precautionsBn = "ভেটেরিনারি অনুমোদিত ডোজ মেনে চলুন।",
            source = "DLS Bangladesh Standard Protocol",
            approvalDate = "2025-01-01",
            scheduleVersion = 1,
            reasonBn = "গলা ফুলে শ্বাসকষ্ট ও হঠাৎ মৃত্যুর মারাত্মক গলাফুলা রোগ প্রতিরোধ করে।",
            reasonEn = "Prevents haemorrhagic septicaemia causing throat swelling and rapid death.",
            seasonalMonths = listOf(4),
            seasonalGroupCode = "SEASONAL-HS",
            postPurchaseDelayDays = 7
        ),
        // BUFFALO
        VeterinaryVaccineSchedule(
            vaccineId = "VAC-BF-FMD",
            speciesId = "buffalo",
            vaccineNameBn = "FMD (ক্ষুরারোগ) টিকা",
            vaccineNameEn = "FMD Vaccine",
            diseaseNameBn = "ক্ষুরারোগ",
            diseaseNameEn = "Foot and Mouth Disease",
            eligibleAgeDays = 120,
            maternalVaccinatedDelayDays = 120,
            doseCount = 2,
            boosterIntervalDays = 30,
            revaccinationIntervalDays = 180,
            contraindicationsBn = "অসুস্থ অবস্থায় দেবেন না।",
            precautionsBn = "ভেটেরিনারি তত্ত্বাবধানে দিন।",
            source = "DLS Bangladesh Standard Protocol",
            approvalDate = "2025-01-01",
            scheduleVersion = 1,
            reasonBn = "মহিষের ক্ষুরারোগ, দুধ ও কর্মক্ষমতা হ্রাস প্রতিরোধ করে।",
            reasonEn = "Protects buffalo from FMD, milk reduction, and hoof/mouth sores.",
            seasonalMonths = listOf(3, 9),
            seasonalGroupCode = "SEASONAL-FMD",
            postPurchaseDelayDays = 21
        ),
        VeterinaryVaccineSchedule(
            vaccineId = "VAC-BF-HS",
            speciesId = "buffalo",
            vaccineNameBn = "গলাফুলা (HS) টিকা",
            vaccineNameEn = "HS Vaccine",
            diseaseNameBn = "গলাফুলা",
            diseaseNameEn = "Haemorrhagic Septicaemia",
            eligibleAgeDays = 180,
            maternalVaccinatedDelayDays = 180,
            doseCount = 1,
            boosterIntervalDays = 0,
            revaccinationIntervalDays = 365,
            contraindicationsBn = "অসুস্থ মহিষকে দেবেন না।",
            precautionsBn = "বর্ষার পূর্বে টিকা নিশ্চিত করুন।",
            source = "DLS Bangladesh Standard Protocol",
            approvalDate = "2025-01-01",
            scheduleVersion = 1,
            reasonBn = "মহিষে অত্যন্ত ঝুঁকিপূর্ণ বর্ষাকালীন গলাফুলা রোগ প্রতিরোধ করে।",
            reasonEn = "Protects buffalo against high-risk haemorrhagic septicaemia.",
            seasonalMonths = listOf(4),
            seasonalGroupCode = "SEASONAL-HS",
            postPurchaseDelayDays = 7
        ),
        // SHEEP
        VeterinaryVaccineSchedule(
            vaccineId = "VAC-SH-PPR",
            speciesId = "sheep",
            vaccineNameBn = "PPR টিকা",
            vaccineNameEn = "PPR Vaccine",
            diseaseNameBn = "পিপিআর",
            diseaseNameEn = "Peste des Petits Ruminants",
            eligibleAgeDays = 90,
            maternalVaccinatedDelayDays = 120,
            doseCount = 1,
            boosterIntervalDays = 0,
            revaccinationIntervalDays = 365,
            contraindicationsBn = "অসুস্থ ভেড়াকে দেবেন না।",
            precautionsBn = "ভেট তত্ত্বাবধানে কোল্ড-চেইন রক্ষা করুন।",
            source = "DLS Bangladesh Standard Protocol",
            approvalDate = "2025-01-01",
            scheduleVersion = 1,
            reasonBn = "ভেড়ার প্রাণঘাতী পিপিআর ভাইরাসজনিত মহামারি প্রতিরোধ করে।",
            reasonEn = "Protects sheep from fatal PPR viral infection.",
            postPurchaseDelayDays = 7
        ),
        VeterinaryVaccineSchedule(
            vaccineId = "VAC-SH-FMD",
            speciesId = "sheep",
            vaccineNameBn = "FMD (ক্ষুরারোগ) টিকা",
            vaccineNameEn = "FMD Vaccine",
            diseaseNameBn = "ক্ষুরারোগ",
            diseaseNameEn = "Foot and Mouth Disease",
            eligibleAgeDays = 120,
            maternalVaccinatedDelayDays = 120,
            doseCount = 2,
            boosterIntervalDays = 30,
            revaccinationIntervalDays = 180,
            contraindicationsBn = "অসুস্থ ভেড়াকে দেবেন না।",
            precautionsBn = "ভেট অনুমোদিত ডোজে প্রতি ৬ মাসে দিন।",
            source = "DLS Bangladesh Standard Protocol",
            approvalDate = "2025-01-01",
            scheduleVersion = 1,
            reasonBn = "ভেড়ার মুখ ও খুরার ঘা এবং ক্ষুরারোগের সংক্রমণ রোধ করে।",
            reasonEn = "Prevents foot and mouth disease lesions and spread in sheep.",
            seasonalMonths = listOf(3, 9),
            seasonalGroupCode = "SEASONAL-FMD",
            postPurchaseDelayDays = 21
        ),
        // POULTRY / CHICKEN
        VeterinaryVaccineSchedule(
            vaccineId = "VAC-CK-BCRDV",
            speciesId = "chicken",
            vaccineNameBn = "রানীক্ষেত (BCRDV) টিকা",
            vaccineNameEn = "Newcastle Disease (BCRDV)",
            diseaseNameBn = "রানীক্ষেত",
            diseaseNameEn = "Newcastle Disease",
            eligibleAgeDays = 5,
            maternalVaccinatedDelayDays = 7,
            doseCount = 2,
            boosterIntervalDays = 16,
            revaccinationIntervalDays = 90,
            contraindicationsBn = "অত্যন্ত অসুস্থ পাখিকে দেবেন না।",
            precautionsBn = "চোখে ফোঁটা ও কোল্ড-চেইন অনুসরণ করুন।",
            source = "DLS Bangladesh Poultry Schedule",
            approvalDate = "2025-01-01",
            scheduleVersion = 1,
            reasonBn = "বাচ্চা ও বড় মুরগির মারাত্মক রানীক্ষেত রোগ ও আকস্মিক মৃত্যু প্রতিরোধ করে।",
            reasonEn = "Protects chicks and birds from deadly Newcastle disease.",
            postPurchaseDelayDays = 5
        ),
        VeterinaryVaccineSchedule(
            vaccineId = "VAC-CK-GUMBORO",
            speciesId = "chicken",
            vaccineNameBn = "গামবোরো (IBD) টিকা",
            vaccineNameEn = "Gumboro (IBD) Vaccine",
            diseaseNameBn = "গামবোরো",
            diseaseNameEn = "Infectious Bursal Disease",
            eligibleAgeDays = 14,
            maternalVaccinatedDelayDays = 14,
            doseCount = 2,
            boosterIntervalDays = 10,
            revaccinationIntervalDays = 0,
            contraindicationsBn = "রোগাক্রান্ত ঝাঁকে ভেটেরিনারি পরামর্শ ছাড়া দেবেন না।",
            precautionsBn = "পরিষ্কার ও ক্লোরিনমুক্ত পানিতে প্রয়োগ করুন।",
            source = "DLS Bangladesh Poultry Schedule",
            approvalDate = "2025-01-01",
            scheduleVersion = 1,
            reasonBn = "মুরগির রোগপ্রতিরোধ ক্ষমতা ধ্বংসকারী গামবোরো রোগ প্রতিরোধ করে।",
            reasonEn = "Prevents Gumboro disease that damages immunity in young poultry.",
            postPurchaseDelayDays = 10
        ),
        // DUCK
        VeterinaryVaccineSchedule(
            vaccineId = "VAC-DK-PLAGUE",
            speciesId = "duck",
            vaccineNameBn = "ডাক প্লেগ টিকা",
            vaccineNameEn = "Duck Plague Vaccine",
            diseaseNameBn = "ডাক প্লেগ",
            diseaseNameEn = "Duck Virus Enteritis",
            eligibleAgeDays = 21,
            maternalVaccinatedDelayDays = 21,
            doseCount = 2,
            boosterIntervalDays = 14,
            revaccinationIntervalDays = 180,
            contraindicationsBn = "অসুস্থ হাঁসকে দেবেন না।",
            precautionsBn = "পোলট্রি ভেটেরিনারি নির্দেশনা মেনে চলুন।",
            source = "DLS Bangladesh Poultry Schedule",
            approvalDate = "2025-01-01",
            scheduleVersion = 1,
            reasonBn = "হাঁসের মারাত্মক ডাক প্লেগ মহামারি ও উচ্চ মৃত্যুহার প্রতিরোধ করে।",
            reasonEn = "Protects ducks against deadly duck plague outbreaks.",
            postPurchaseDelayDays = 7
        ),
        // PIGEON
        VeterinaryVaccineSchedule(
            vaccineId = "VAC-PG-PMV1",
            speciesId = "pigeon",
            vaccineNameBn = "কবুতর PMV-1 (টাল রোগ) টিকা",
            vaccineNameEn = "Pigeon PMV-1 Vaccine",
            diseaseNameBn = "প্যারামিক্সো / টাল রোগ",
            diseaseNameEn = "Paramyxovirus",
            eligibleAgeDays = 35,
            maternalVaccinatedDelayDays = 35,
            doseCount = 1,
            boosterIntervalDays = 0,
            revaccinationIntervalDays = 180,
            contraindicationsBn = "দুর্বল বা ছানাকে দেবেন না।",
            precautionsBn = "পাখি চিকিৎসকের অনুমোদিত ডোজ ব্যবহার করুন।",
            source = "Avian Veterinary Reference",
            approvalDate = "2025-01-01",
            scheduleVersion = 1,
            reasonBn = "কবুতরের ঘাড় বাঁকা (টাল রোগ), সবুজ পায়খানা ও প্যারালাইসিস প্রতিরোধ করে।",
            reasonEn = "Prevents pigeon paramyxovirus (twisted neck, watery droppings, paralysis).",
            postPurchaseDelayDays = 7
        )
    )

    fun forSpecies(speciesId: String): List<VeterinaryVaccineSchedule> =
        schedules.filter { it.speciesId.equals(speciesId, ignoreCase = true) }

    fun findByVaccineId(vaccineId: String): VeterinaryVaccineSchedule? =
        schedules.firstOrNull { it.vaccineId == vaccineId }
}

object SmartReminderEngine {
    private val displayFormatter = DateTimeFormatter.ofPattern("dd-MM-yyyy")

    fun todayIso(timezoneId: String = "Asia/Dhaka"): String {
        val zone = runCatching { ZoneId.of(timezoneId) }.getOrElse { ZoneId.of("Asia/Dhaka") }
        return LocalDate.now(zone).toString()
    }

    fun formatDisplayDate(isoDate: String): String {
        if (isoDate.isBlank()) return "-"
        return runCatching { LocalDate.parse(isoDate).format(displayFormatter) }.getOrElse { isoDate }
    }

    fun addDays(isoDate: String, days: Int): String =
        runCatching { LocalDate.parse(isoDate).plusDays(days.toLong()).toString() }.getOrElse { "" }

    fun daysBetween(fromIso: String, toIso: String): Long? =
        runCatching { ChronoUnit.DAYS.between(LocalDate.parse(fromIso), LocalDate.parse(toIso)) }.getOrNull()

    fun buildGroupKey(
        category: ReminderCategory,
        vaccineId: String,
        originalDueDate: String,
        scheduleVersion: Int
    ): String {
        val vacPart = vaccineId.ifBlank { "GENERAL" }
        return "${category.name}|$vacPart|$originalDueDate|v$scheduleVersion"
    }

    fun computeStartNotifyDate(dueDateIso: String, leadDays: Int): String {
        return addDays(dueDateIso, -leadDays.coerceAtLeast(0))
    }

    fun computeDobFromAge(referenceDateIso: String, amount: Int, unit: String): String {
        if (amount < 0) return ""
        return runCatching {
            val ref = LocalDate.parse(referenceDateIso)
            when (unit.trim().uppercase(java.util.Locale.US)) {
                "DAYS", "DAY" -> ref.minusDays(amount.toLong()).toString()
                "YEARS", "YEAR" -> ref.minusYears(amount.toLong()).toString()
                else -> ref.minusMonths(amount.toLong()).toString()
            }
        }.getOrElse { "" }
    }

    fun formatAgeSummary(dobIso: String, todayIso: String = todayIso(), bn: Boolean = true): String {
        val days = daysBetween(dobIso, todayIso) ?: return if (bn) "অজানা" else "Unknown"
        if (days < 0) return if (bn) "অজানা" else "Unknown"
        val years = days / 365
        val months = (days % 365) / 30
        val remDays = days % 30
        return if (bn) {
            when {
                years > 0 -> "$years বছর $months মাস"
                months > 0 -> "$months মাস $remDays দিন"
                else -> "$days দিন"
            }
        } else {
            when {
                years > 0 -> "${years}y ${months}m"
                months > 0 -> "${months}m ${remDays}d"
                else -> "${days}d"
            }
        }
    }

    fun monthName(month: Int, bn: Boolean): String = if (bn) {
        when (month) {
            1 -> "জানুয়ারি"; 2 -> "ফেব্রুয়ারি"; 3 -> "মার্চ"; 4 -> "এপ্রিল"
            5 -> "মে"; 6 -> "জুন"; 7 -> "জুলাই"; 8 -> "আগস্ট"
            9 -> "সেপ্টেম্বর"; 10 -> "অক্টোবর"; 11 -> "নভেম্বর"; 12 -> "ডিসেম্বর"
            else -> ""
        }
    } else {
        when (month) {
            1 -> "January"; 2 -> "February"; 3 -> "March"; 4 -> "April"
            5 -> "May"; 6 -> "June"; 7 -> "July"; 8 -> "August"
            9 -> "September"; 10 -> "October"; 11 -> "November"; 12 -> "December"
            else -> ""
        }
    }

    fun nextSeasonalCampaignDate(todayIso: String, months: List<Int>): String? {
        if (months.isEmpty()) return null
        val today = runCatching { LocalDate.parse(todayIso) }.getOrNull() ?: return null
        val sorted = months.filter { it in 1..12 }.distinct().sorted()
        if (sorted.isEmpty()) return null
        val candidates = sorted.map { LocalDate.of(today.year, it, 1) } +
            sorted.map { LocalDate.of(today.year + 1, it, 1) }
        return candidates.firstOrNull { !it.isBefore(today) }?.toString()
    }

    private fun buildVaccineNote(sch: VeterinaryVaccineSchedule, extra: String = ""): String {
        val parts = mutableListOf<String>()
        if (sch.reasonBn.isNotBlank()) parts.add("কেন দিতে হবে: ${sch.reasonBn}")
        if (sch.precautionsBn.isNotBlank()) parts.add(sch.precautionsBn)
        if (extra.isNotBlank()) parts.add(extra)
        return parts.joinToString(" · ")
    }

    private fun initialStatusForDue(dueIso: String, startNotify: String, todayIso: String): String = when {
        dueIso < todayIso -> ReminderStatus.OVERDUE.name
        dueIso == todayIso -> ReminderStatus.DUE_TODAY.name
        startNotify <= todayIso -> ReminderStatus.PENDING.name
        else -> ReminderStatus.SCHEDULED.name
    }

    fun isTerminalStatus(status: String): Boolean =
        status == ReminderStatus.COMPLETED.name || status == ReminderStatus.CANCELLED.name

    /**
     * Batch-optimized schedule generator across all animals in O(A + R + V) instead of O(A * (R + V)).
     */
    fun generateBatchAnimalScheduleReminders(
        animals: List<AnimalRecord>,
        existingVaccinations: List<VaccinationRecordEntity>,
        existingReminders: List<ReminderItemEntity>,
        leadDays: Int = 30,
        todayIso: String = todayIso()
    ): List<ReminderItemEntity> {
        if (animals.isEmpty()) return emptyList()
        val existingKeys = HashSet<String>(existingReminders.size + animals.size * 4)
        val nearbyDatesByAnimalVac = HashMap<String, MutableList<String>>(existingReminders.size)
        for (it in existingReminders) {
            existingKeys.add("${it.farmId}|${it.category}|${it.vaccineId}|${it.animalId}|${it.originalDueDate}")
            if (it.category == ReminderCategory.VACCINATION.name &&
                it.status != ReminderStatus.CANCELLED.name &&
                it.vaccineId.isNotBlank() &&
                it.animalId.isNotBlank()
            ) {
                nearbyDatesByAnimalVac
                    .getOrPut("${it.farmId}|${it.animalId}|${it.vaccineId}") { mutableListOf() }
                    .add(it.originalDueDate)
            }
        }
        val vacsByAnimal = HashMap<String, MutableList<VaccinationRecordEntity>>()
        for (v in existingVaccinations) {
            if (v.animalId.isNotBlank()) {
                vacsByAnimal.getOrPut(v.animalId) { mutableListOf() }.add(v)
            }
        }
        val seasonalCache = HashMap<List<Int>, String?>()
        val allCreated = mutableListOf<ReminderItemEntity>()
        for (a in animals) {
            val batch = generateAnimalScheduleRemindersInternal(
                farmId = a.farmId,
                animal = a,
                vacsByAnimal = vacsByAnimal,
                existingKeys = existingKeys,
                nearbyDatesByAnimalVac = nearbyDatesByAnimalVac,
                seasonalCache = seasonalCache,
                leadDays = leadDays,
                todayIso = todayIso
            )
            allCreated.addAll(batch)
        }
        return allCreated
    }

    /**
     * Generates initial veterinarian-approved reminders for a newly registered or existing animal.
     * Enforces zero duplicate generation and flags missing history for veterinary verification.
     */
    fun generateAnimalScheduleReminders(
        farmId: String,
        animal: AnimalRecord,
        allAnimals: List<AnimalRecord>,
        existingVaccinations: List<VaccinationRecordEntity>,
        existingReminders: List<ReminderItemEntity>,
        leadDays: Int = 30,
        todayIso: String = todayIso()
    ): List<ReminderItemEntity> {
        val vacsByAnimal = existingVaccinations.groupBy { it.animalId }
        val existingKeys = existingReminders.map {
            "${it.farmId}|${it.category}|${it.vaccineId}|${it.animalId}|${it.originalDueDate}"
        }.toMutableSet()
        val nearbyDatesByAnimalVac = HashMap<String, MutableList<String>>()
        for (r in existingReminders) {
            if (r.category == ReminderCategory.VACCINATION.name &&
                r.status != ReminderStatus.CANCELLED.name &&
                r.vaccineId.isNotBlank() &&
                r.animalId.isNotBlank()
            ) {
                nearbyDatesByAnimalVac
                    .getOrPut("${r.farmId}|${r.animalId}|${r.vaccineId}") { mutableListOf() }
                    .add(r.originalDueDate)
            }
        }
        return generateAnimalScheduleRemindersInternal(
            farmId = farmId,
            animal = animal,
            vacsByAnimal = vacsByAnimal,
            existingKeys = existingKeys,
            nearbyDatesByAnimalVac = nearbyDatesByAnimalVac,
            seasonalCache = HashMap(),
            leadDays = leadDays,
            todayIso = todayIso
        )
    }

    private fun generateAnimalScheduleRemindersInternal(
        farmId: String,
        animal: AnimalRecord,
        vacsByAnimal: Map<String, List<VaccinationRecordEntity>>,
        existingKeys: MutableSet<String>,
        nearbyDatesByAnimalVac: MutableMap<String, MutableList<String>>,
        seasonalCache: MutableMap<List<Int>, String?>,
        leadDays: Int,
        todayIso: String
    ): List<ReminderItemEntity> {
        if (animal.archived || animal.status == "sold" || animal.status == "deceased") return emptyList()

        val created = mutableListOf<ReminderItemEntity>()
        val schedules = DefaultVaccinationCatalog.forSpecies(animal.speciesId)
        val animalVacs = vacsByAnimal[animal.id].orEmpty()

        // Check maternal vaccination history if motherId is present
        val motherVaccinated = animal.motherId.isNotBlank() &&
            !vacsByAnimal[animal.motherId].isNullOrEmpty()

        val isPurchased = animal.acquisitionSource.equals("purchase", ignoreCase = true) ||
            animal.acquisitionSource.equals("purchased", ignoreCase = true)
        val anchorPurchase = animal.purchaseDate.ifBlank { todayIso }

        fun getSeasonalIso(months: List<Int>): String? {
            if (months.isEmpty()) return null
            return seasonalCache.getOrPut(months) { nextSeasonalCampaignDate(todayIso, months) }
        }

        fun addSeasonalIfApplicable(sch: VeterinaryVaccineSchedule, alreadyGiven: List<VaccinationRecordEntity>, forceVetVerify: Boolean) {
            val seasonalIso = getSeasonalIso(sch.seasonalMonths) ?: return
            // Skip if DOB is known and animal will not yet reach eligible age by campaign date
            if (animal.dob.isNotBlank()) {
                val eligibleDays = if (motherVaccinated) sch.maternalVaccinatedDelayDays else sch.eligibleAgeDays
                val ageAtCampaign = daysBetween(animal.dob, seasonalIso) ?: 0L
                if (ageAtCampaign < eligibleDays.toLong()) return
            }
            // Skip if already vaccinated within 120 days prior to the campaign
            val recentGiven = alreadyGiven.any { v ->
                val diff = daysBetween(v.administeredDate, seasonalIso) ?: Long.MAX_VALUE
                diff in 0L..120L
            }
            if (recentGiven) return
            // Skip if a reminder for the same vaccine already exists (active or completed) within ±150 days
            val nearbyKey = "$farmId|${animal.id}|${sch.vaccineId}"
            val nearby = nearbyDatesByAnimalVac[nearbyKey]?.any { d ->
                kotlin.math.abs(daysBetween(d, seasonalIso) ?: 9999L) <= 150L
            } == true
            if (nearby) return

            val uniqueKey = "$farmId|${ReminderCategory.VACCINATION.name}|${sch.vaccineId}|${animal.id}|$seasonalIso"
            if (uniqueKey in existingKeys) return
            existingKeys.add(uniqueKey)
            nearbyDatesByAnimalVac.getOrPut(nearbyKey) { mutableListOf() }.add(seasonalIso)

            val month = runCatching { LocalDate.parse(seasonalIso).monthValue }.getOrDefault(3)
            val groupToken = sch.seasonalGroupCode.ifBlank { "SEASONAL-${sch.vaccineId}" }
            val startNotify = computeStartNotifyDate(seasonalIso, leadDays)
            val extra = if (forceVetVerify) {
                "মৌসুমি টিকা ক্যাম্পেইন (${monthName(month, true)}) · নতুন কেনা পশু হলে পূর্বের টিকার তথ্য নিশ্চিত করে ভেটেরিনারি পরামর্শে দিন।"
            } else {
                "মৌসুমি টিকা ক্যাম্পেইন (${monthName(month, true)}) · ${leadDays} দিন আগে থেকে প্রতিদিন রিমাইন্ডার আসবে; টিকা সম্পন্ন হলে পশুর নামের পাশে টিক দিন।"
            }
            created.add(
                ReminderItemEntity(
                    id = "REM-${UUID.randomUUID().toString().take(8).uppercase()}",
                    farmId = farmId,
                    groupKey = buildGroupKey(ReminderCategory.VACCINATION, groupToken, seasonalIso, sch.scheduleVersion),
                    category = ReminderCategory.VACCINATION.name,
                    titleBn = "${monthName(month, true)} ${sch.vaccineNameBn}",
                    titleEn = "${monthName(month, false)} ${sch.vaccineNameEn}",
                    vaccineId = sch.vaccineId,
                    doseNumber = sch.doseCount.coerceAtLeast(1),
                    animalId = animal.id,
                    speciesId = animal.speciesId,
                    originalDueDate = seasonalIso,
                    activeDueDate = seasonalIso,
                    startNotifyDate = startNotify,
                    status = initialStatusForDue(seasonalIso, startNotify, todayIso),
                    snoozedUntilDate = "",
                    priority = if (seasonalIso <= todayIso) "high" else "medium",
                    scheduleVersion = sch.scheduleVersion,
                    requiresVetVerification = forceVetVerify,
                    completedAt = "",
                    lastNotifiedDate = "",
                    notes = buildVaccineNote(sch, extra)
                )
            )
        }

        if (animal.dob.isBlank()) {
            // History missing: always add vet verification reminder first
            val due = if (animal.purchaseDate.isNotBlank()) addDays(animal.purchaseDate, 3).ifBlank { todayIso } else todayIso
            val key = "$farmId|${ReminderCategory.HEALTH_CHECKUP.name}|VET_VERIFY|${animal.id}|$due"
            if (key !in existingKeys) {
                existingKeys.add(key)
                val startNotify = computeStartNotifyDate(due, leadDays)
                created.add(
                    ReminderItemEntity(
                        id = "REM-${UUID.randomUUID().toString().take(8).uppercase()}",
                        farmId = farmId,
                        groupKey = buildGroupKey(ReminderCategory.HEALTH_CHECKUP, "VET_VERIFY", due, 1),
                        category = ReminderCategory.HEALTH_CHECKUP.name,
                        titleBn = "টিকার ইতিহাস ও ভেটেরিনারি যাচাই",
                        titleEn = "Veterinary Vaccination History Verification",
                        vaccineId = "VET_VERIFY",
                        doseNumber = 1,
                        animalId = animal.id,
                        speciesId = animal.speciesId,
                        originalDueDate = due,
                        activeDueDate = due,
                        startNotifyDate = startNotify,
                        status = initialStatusForDue(due, startNotify, todayIso),
                        snoozedUntilDate = "",
                        priority = "high",
                        scheduleVersion = 1,
                        requiresVetVerification = true,
                        completedAt = "",
                        lastNotifiedDate = "",
                        notes = "জন্মতারিখ বা পূর্ববর্তী টিকার তথ্য অনুপস্থিত; ভেটেরিনারি চিকিৎসকের মাধ্যমে যাচাই করুন।"
                    )
                )
            }
            // For newly purchased animals without DOB, also generate advisory post-arrival vaccine reminders
            // flagged requiresVetVerification = true so the farmer never misses needed vaccines and never auto-administers.
            if (isPurchased && schedules.isNotEmpty()) {
                for (sch in schedules) {
                    val alreadyGiven = animalVacs.filter {
                        it.vaccineId == sch.vaccineId || it.vaccineName.equals(sch.vaccineNameEn, ignoreCase = true) ||
                            it.vaccineName.equals(sch.vaccineNameBn, ignoreCase = true)
                    }
                    if (alreadyGiven.isNotEmpty()) {
                        addSeasonalIfApplicable(sch, alreadyGiven, forceVetVerify = true)
                        continue
                    }
                    val seasonalIso = if (sch.seasonalMonths.isNotEmpty()) nextSeasonalCampaignDate(todayIso, sch.seasonalMonths) else null
                    val seasonalDelta = seasonalIso?.let { daysBetween(anchorPurchase, it) }
                    if (seasonalIso != null && seasonalDelta != null && seasonalDelta in 5L..45L) {
                        addSeasonalIfApplicable(sch, alreadyGiven, forceVetVerify = true)
                        continue
                    }
                    val postDue = addDays(anchorPurchase, sch.postPurchaseDelayDays.coerceAtLeast(3))
                    if (postDue.isBlank()) continue
                    val uKey = "$farmId|${ReminderCategory.VACCINATION.name}|${sch.vaccineId}|${animal.id}|$postDue"
                    if (uKey in existingKeys) continue
                    existingKeys.add(uKey)
                    val startNotify = computeStartNotifyDate(postDue, leadDays)
                    created.add(
                        ReminderItemEntity(
                            id = "REM-${UUID.randomUUID().toString().take(8).uppercase()}",
                            farmId = farmId,
                            groupKey = buildGroupKey(ReminderCategory.VACCINATION, sch.vaccineId, postDue, sch.scheduleVersion),
                            category = ReminderCategory.VACCINATION.name,
                            titleBn = "${sch.vaccineNameBn} (কেনা পশু · ভেট যাচাই)",
                            titleEn = "${sch.vaccineNameEn} (Purchased · Vet Verify)",
                            vaccineId = sch.vaccineId,
                            doseNumber = 1,
                            animalId = animal.id,
                            speciesId = animal.speciesId,
                            originalDueDate = postDue,
                            activeDueDate = postDue,
                            startNotifyDate = startNotify,
                            status = initialStatusForDue(postDue, startNotify, todayIso),
                            snoozedUntilDate = "",
                            priority = if ((daysBetween(todayIso, postDue) ?: 99L) <= 7L) "high" else "medium",
                            scheduleVersion = sch.scheduleVersion,
                            requiresVetVerification = true,
                            completedAt = "",
                            lastNotifiedDate = "",
                            notes = buildVaccineNote(sch, "নতুন কেনা পশু (ক্রয়ের ${sch.postPurchaseDelayDays} দিন পর সম্ভাব্য) · পূর্বের টিকা দেওয়া না থাকলে ভেটেরিনারি চিকিৎসকের পরামর্শে দিন।")
                        )
                    )
                    addSeasonalIfApplicable(sch, alreadyGiven, forceVetVerify = true)
                }
            }
            return created
        }

        if (schedules.isEmpty()) {
            // Custom or non-catalog species -> request veterinarian schedule setup
            val due = addDays(animal.dob, 60).ifBlank { todayIso }
            val key = "$farmId|${ReminderCategory.VACCINATION.name}|VET_CUSTOM_PLAN|${animal.id}|$due"
            if (key !in existingKeys) {
                existingKeys.add(key)
                val startNotify = computeStartNotifyDate(due, leadDays)
                created.add(
                    ReminderItemEntity(
                        id = "REM-${UUID.randomUUID().toString().take(8).uppercase()}",
                        farmId = farmId,
                        groupKey = buildGroupKey(ReminderCategory.VACCINATION, "VET_CUSTOM_PLAN", due, 1),
                        category = ReminderCategory.VACCINATION.name,
                        titleBn = "ভেটেরিনারি টিকা সময়সূচি নির্ধারণ",
                        titleEn = "Veterinary Vaccine Schedule Verification",
                        vaccineId = "VET_CUSTOM_PLAN",
                        doseNumber = 1,
                        animalId = animal.id,
                        speciesId = animal.speciesId,
                        originalDueDate = due,
                        activeDueDate = due,
                        startNotifyDate = startNotify,
                        status = initialStatusForDue(due, startNotify, todayIso),
                        snoozedUntilDate = "",
                        priority = "medium",
                        scheduleVersion = 1,
                        requiresVetVerification = true,
                        completedAt = "",
                        lastNotifiedDate = "",
                        notes = "এই প্রজাতির জন্য যাচাইকৃত সময়সূচি ভেটেরিনারি চিকিৎসকের সাথে নিশ্চিত করুন।"
                    )
                )
            }
            return created
        }

        for (sch in schedules) {
            val alreadyGiven = animalVacs.filter {
                it.vaccineId == sch.vaccineId || it.vaccineName.equals(sch.vaccineNameEn, ignoreCase = true) ||
                    it.vaccineName.equals(sch.vaccineNameBn, ignoreCase = true)
            }
            val dueIso: String
            val nextDose: Int
            var vetVerify = false
            var extraNote = ""

            if (alreadyGiven.isNotEmpty()) {
                val latest = alreadyGiven.maxByOrNull { it.administeredDate }!!
                if (latest.nextDueDate.isNotBlank()) {
                    dueIso = latest.nextDueDate
                    nextDose = latest.doseNumber + 1
                } else if (latest.doseNumber < sch.doseCount && sch.boosterIntervalDays > 0) {
                    dueIso = addDays(latest.administeredDate, sch.boosterIntervalDays)
                    nextDose = latest.doseNumber + 1
                } else if (sch.revaccinationIntervalDays > 0) {
                    dueIso = addDays(latest.administeredDate, sch.revaccinationIntervalDays)
                    nextDose = latest.doseNumber + 1
                } else {
                    addSeasonalIfApplicable(sch, alreadyGiven, forceVetVerify = false)
                    continue
                }
            } else {
                val eligibleDays = if (motherVaccinated) sch.maternalVaccinatedDelayDays else sch.eligibleAgeDays
                val ageDue = addDays(animal.dob, eligibleDays)
                val daysPastAgeDue = daysBetween(ageDue, todayIso) ?: 0L

                if (isPurchased && ageDue.isNotBlank() && ageDue < anchorPurchase) {
                    // Purchased animal is already past primary eligible age: schedule post-arrival with vet verification
                    // (or join imminent seasonal campaign within 5..45 days of purchase).
                    val seasonalIso = if (sch.seasonalMonths.isNotEmpty()) nextSeasonalCampaignDate(todayIso, sch.seasonalMonths) else null
                    val seasonalDelta = seasonalIso?.let { daysBetween(anchorPurchase, it) }
                    if (seasonalIso != null && seasonalDelta != null && seasonalDelta in 5L..45L) {
                        addSeasonalIfApplicable(sch, alreadyGiven, forceVetVerify = true)
                        continue
                    }
                    dueIso = addDays(anchorPurchase, sch.postPurchaseDelayDays.coerceAtLeast(3))
                    nextDose = 1
                    vetVerify = true
                    extraNote = "নতুন কেনা পশু (ক্রয়ের ${sch.postPurchaseDelayDays} দিন পর সম্ভাব্য) · পূর্বের টিকার প্রমাণ না থাকলে ভেট পরামর্শে দিন।"
                } else if (sch.seasonalMonths.isNotEmpty() && daysPastAgeDue > 30L) {
                    // Adult farm-born animal with no prior record for a seasonal vaccine: schedule the next seasonal drive directly.
                    addSeasonalIfApplicable(sch, alreadyGiven, forceVetVerify = false)
                    continue
                } else {
                    dueIso = ageDue
                    nextDose = 1
                    if (eligibleDays <= 30) {
                        extraNote = "বয়স $eligibleDays দিনে প্রযোজ্য · ${leadDays} দিনের কম বাকি থাকায় আজ থেকেই প্রতিদিন রিমাইন্ডার আসবে।"
                    }
                }
            }

            if (dueIso.isNotBlank()) {
                val uniqueKey = "$farmId|${ReminderCategory.VACCINATION.name}|${sch.vaccineId}|${animal.id}|$dueIso"
                if (uniqueKey !in existingKeys) {
                    existingKeys.add(uniqueKey)
                    nearbyDatesByAnimalVac
                        .getOrPut("$farmId|${animal.id}|${sch.vaccineId}") { mutableListOf() }
                        .add(dueIso)
                    val startNotify = computeStartNotifyDate(dueIso, leadDays)
                    created.add(
                        ReminderItemEntity(
                            id = "REM-${UUID.randomUUID().toString().take(8).uppercase()}",
                            farmId = farmId,
                            groupKey = buildGroupKey(ReminderCategory.VACCINATION, sch.vaccineId, dueIso, sch.scheduleVersion),
                            category = ReminderCategory.VACCINATION.name,
                            titleBn = when {
                                vetVerify -> "${sch.vaccineNameBn} (কেনা পশু · ভেট যাচাই)"
                                nextDose > 1 -> "${sch.vaccineNameBn} (ডোজ #$nextDose)"
                                else -> sch.vaccineNameBn
                            },
                            titleEn = when {
                                vetVerify -> "${sch.vaccineNameEn} (Purchased · Vet Verify)"
                                nextDose > 1 -> "${sch.vaccineNameEn} (Dose #$nextDose)"
                                else -> sch.vaccineNameEn
                            },
                            vaccineId = sch.vaccineId,
                            doseNumber = nextDose,
                            animalId = animal.id,
                            speciesId = animal.speciesId,
                            originalDueDate = dueIso,
                            activeDueDate = dueIso,
                            startNotifyDate = startNotify,
                            status = initialStatusForDue(dueIso, startNotify, todayIso),
                            snoozedUntilDate = "",
                            priority = if (dueIso <= todayIso) "high" else "medium",
                            scheduleVersion = sch.scheduleVersion,
                            requiresVetVerification = vetVerify,
                            completedAt = "",
                            lastNotifiedDate = "",
                            notes = buildVaccineNote(sch, extraNote)
                        )
                    )
                }
            }

            // Also ensure upcoming seasonal campaign (e.g., March/Sept FMD) is scheduled when eligible and not overlapping
            addSeasonalIfApplicable(sch, alreadyGiven, forceVetVerify = vetVerify)
        }
        return created
    }

    /**
     * Automatically schedules booster or next annual revaccination when a dose is recorded.
     */
    fun createNextBoosterOrRevaccinationReminder(
        farmId: String,
        animal: AnimalRecord,
        vaccineId: String,
        vaccineName: String,
        doseNumber: Int,
        administeredDate: String,
        explicitNextDueDate: String,
        existingReminders: List<ReminderItemEntity>,
        leadDays: Int = 30,
        todayIso: String = todayIso()
    ): ReminderItemEntity? {
        val schedule = DefaultVaccinationCatalog.findByVaccineId(vaccineId)
        val nextDue = when {
            explicitNextDueDate.isNotBlank() -> explicitNextDueDate
            schedule != null && doseNumber < schedule.doseCount && schedule.boosterIntervalDays > 0 ->
                addDays(administeredDate, schedule.boosterIntervalDays)
            schedule != null && schedule.revaccinationIntervalDays > 0 ->
                addDays(administeredDate, schedule.revaccinationIntervalDays)
            else -> ""
        }
        if (nextDue.isBlank()) return null

        val keyMatch = existingReminders.any {
            it.farmId == farmId &&
                it.category == ReminderCategory.VACCINATION.name &&
                it.vaccineId == vaccineId &&
                it.animalId == animal.id &&
                it.originalDueDate == nextDue
        }
        if (keyMatch) return null

        val nextDose = doseNumber + 1
        val version = schedule?.scheduleVersion ?: 1
        val isBooster = schedule != null && doseNumber < schedule.doseCount && schedule.boosterIntervalDays > 0
        val titleBn = if (isBooster) "${schedule?.vaccineNameBn ?: vaccineName} (বুস্টার ডোজ #$nextDose)"
        else "${schedule?.vaccineNameBn ?: vaccineName} (পুনঃটিকা #$nextDose)"
        val titleEn = if (isBooster) "${schedule?.vaccineNameEn ?: vaccineName} (Booster #$nextDose)"
        else "${schedule?.vaccineNameEn ?: vaccineName} (Revaccination #$nextDose)"

        val boosterStart = computeStartNotifyDate(nextDue, leadDays)
        return ReminderItemEntity(
            id = "REM-${UUID.randomUUID().toString().take(8).uppercase()}",
            farmId = farmId,
            groupKey = buildGroupKey(ReminderCategory.VACCINATION, vaccineId, nextDue, version),
            category = ReminderCategory.VACCINATION.name,
            titleBn = titleBn,
            titleEn = titleEn,
            vaccineId = vaccineId,
            doseNumber = nextDose,
            animalId = animal.id,
            speciesId = animal.speciesId,
            originalDueDate = nextDue,
            activeDueDate = nextDue,
            startNotifyDate = boosterStart,
            status = initialStatusForDue(nextDue, boosterStart, todayIso),
            snoozedUntilDate = "",
            priority = "medium",
            scheduleVersion = version,
            requiresVetVerification = schedule == null,
            completedAt = "",
            lastNotifiedDate = "",
            notes = schedule?.precautionsBn ?: "পূর্ববর্তী ডোজ ($administeredDate) অনুযায়ী নির্ধারিত।"
        )
    }

    /**
     * Automatic daily midnight date transition & overdue carry-forward:
     * - Preserves originalDueDate strictly.
     * - Never resurrects COMPLETED or CANCELLED reminders.
     */
    fun reconcileDailyReminders(
        reminders: List<ReminderItemEntity>,
        todayIso: String
    ): List<ReminderItemEntity> {
        return reminders.map { item ->
            if (isTerminalStatus(item.status)) {
                item
            } else {
                val effectiveSnoozed = item.status == ReminderStatus.SNOOZED.name &&
                    item.snoozedUntilDate.isNotBlank() &&
                    item.snoozedUntilDate > todayIso
                if (effectiveSnoozed) {
                    item
                } else {
                    val newStatus = when {
                        item.activeDueDate < todayIso -> ReminderStatus.OVERDUE.name
                        item.activeDueDate == todayIso ->
                            if (item.status == ReminderStatus.VIEWED.name) ReminderStatus.VIEWED.name
                            else ReminderStatus.DUE_TODAY.name
                        item.startNotifyDate <= todayIso ->
                            if (item.status == ReminderStatus.VIEWED.name) ReminderStatus.VIEWED.name
                            else ReminderStatus.PENDING.name
                        else -> ReminderStatus.SCHEDULED.name
                    }
                    if (newStatus != item.status) item.copy(status = newStatus) else item
                }
            }
        }
    }

    /**
     * Groups reminders using group_key = category | vaccine_id | due_date | schedule_version.
     * Active/overdue items stay in activeItems; completed items stay in completedItems.
     * Partial completion keeps the group active for remaining animals.
     */
    fun groupReminders(
        reminders: List<ReminderItemEntity>,
        todayIso: String,
        groupIdentical: Boolean = true
    ): List<GroupedReminderCluster> {
        val groupsMap = if (groupIdentical) {
            reminders.groupBy { it.groupKey }
        } else {
            reminders.groupBy { "${it.groupKey}|${it.id}" }
        }

        return groupsMap.map { (gKey, list) ->
            val first = list.first()
            val cat = runCatching { ReminderCategory.valueOf(first.category) }.getOrDefault(ReminderCategory.CUSTOM)
            val active = list.filter { !isTerminalStatus(it.status) }
            val completed = list.filter { it.status == ReminderStatus.COMPLETED.name }
            val daysRem = daysBetween(todayIso, first.activeDueDate) ?: 0L
            val speciesMap = (if (active.isNotEmpty()) active else list)
                .groupBy { it.speciesId.ifBlank { "other" } }
                .mapValues { (_, items) -> items.map { it.animalId }.filter { it.isNotBlank() }.distinct().sorted() }

            GroupedReminderCluster(
                groupKey = gKey,
                category = cat,
                titleBn = first.titleBn,
                titleEn = first.titleEn,
                vaccineId = first.vaccineId,
                originalDueDate = first.originalDueDate,
                activeDueDate = first.activeDueDate,
                scheduleVersion = first.scheduleVersion,
                items = list,
                activeItems = active,
                completedItems = completed,
                daysRemaining = daysRem,
                isOverdue = active.any { it.status == ReminderStatus.OVERDUE.name || it.activeDueDate < todayIso },
                requiresVetVerification = list.any { it.requiresVetVerification },
                speciesAnimalIds = speciesMap
            )
        }.sortedWith(
            compareBy<GroupedReminderCluster>(
                { it.activeItems.isEmpty() },
                { it.activeDueDate },
                { it.titleBn }
            )
        )
    }

    fun buildDailyInboxSummary(
        reminders: List<ReminderItemEntity>,
        animals: List<AnimalRecord>,
        todayIso: String
    ): DailyInboxSummary {
        val tomorrowIso = addDays(todayIso, 1)
        val plus7Iso = addDays(todayIso, 7)
        val plus30Iso = addDays(todayIso, 30)

        val active = reminders.filter { !isTerminalStatus(it.status) }
        val completed = reminders.filter { it.status == ReminderStatus.COMPLETED.name }
        val todayAll = reminders.filter { it.activeDueDate == todayIso && it.status != ReminderStatus.CANCELLED.name }
        val completedToday = completed.filter { it.completedAt.startsWith(todayIso) }
        val pendingToday = active.filter { it.activeDueDate == todayIso }
        val overdue = active.filter { it.activeDueDate < todayIso || it.status == ReminderStatus.OVERDUE.name }
        val tomorrow = active.filter { it.activeDueDate == tomorrowIso }
        val next7 = active.filter { it.activeDueDate in todayIso..plus7Iso }
        val next30 = active.filter { it.activeDueDate in todayIso..plus30Iso }

        val awaitingAnimalIds = active.filter { it.category == ReminderCategory.VACCINATION.name }.map { it.animalId }.distinct()
        val awaitingVetIds = active.filter { it.requiresVetVerification }.map { it.animalId }.distinct()

        return DailyInboxSummary(
            todayDateIso = todayIso,
            todayCount = todayAll.size,
            completedTodayCount = completedToday.size,
            pendingTodayCount = pendingToday.size,
            overdueCount = overdue.size,
            tomorrowCount = tomorrow.size,
            next7DaysCount = next7.size,
            next30DaysCount = next30.size,
            totalActiveCount = active.size,
            completedAllCount = completed.size,
            awaitingVaccinationAnimalsCount = awaitingAnimalIds.size,
            awaitingVetVerificationCount = awaitingVetIds.size
        )
    }

    fun buildVaccinePurchasePlan(
        reminders: List<ReminderItemEntity>,
        todayIso: String,
        horizonDays: Int = 30
    ): List<VaccinePurchaseNeed> {
        val endIso = addDays(todayIso, horizonDays)
        return reminders
            .filter {
                !isTerminalStatus(it.status) &&
                    it.category == ReminderCategory.VACCINATION.name &&
                    it.vaccineId.isNotBlank() &&
                    !it.requiresVetVerification &&
                    it.activeDueDate <= endIso
            }
            .groupBy { it.vaccineId }
            .map { (vacId, list) ->
                val sch = DefaultVaccinationCatalog.findByVaccineId(vacId)
                VaccinePurchaseNeed(
                    vaccineId = vacId,
                    vaccineNameBn = sch?.vaccineNameBn ?: list.first().titleBn,
                    vaccineNameEn = sch?.vaccineNameEn ?: list.first().titleEn,
                    earliestDueDate = list.minOf { it.activeDueDate },
                    dosesNeeded = list.size,
                    animalIds = list.map { it.animalId }.distinct().sorted()
                )
            }
            .sortedBy { it.earliestDueDate }
    }

    fun buildQuarantinePlanSummary(speciesId: String, prevVaccinationSummary: String, days: Int): String {
        val catalog = DefaultVaccinationCatalog.forSpecies(speciesId)
        val vacNames = if (catalog.isNotEmpty()) catalog.joinToString(", ") { it.vaccineNameBn } else "ভেটেরিনারি নির্ধারিত টিকা"
        val prevNote = if (prevVaccinationSummary.isBlank()) "পূর্ববর্তী টিকার তথ্য পাওয়া যায়নি (ভেট যাচাই জরুরি)" else "পূর্বের টিকা: $prevVaccinationSummary"
        return "$days দিনের পর্যবেক্ষণ · $prevNote · সম্ভাব্য টিকা পরিকল্পনা (ভেট অনুমোদন সাপেক্ষে): $vacNames। স্বয়ংক্রিয়ভাবে কোনো টিকা প্রয়োগ করা হবে না।"
    }

    fun formatSpeciesIdList(speciesAnimalIds: Map<String, List<String>>, bn: Boolean): String {
        if (speciesAnimalIds.isEmpty()) return ""
        return speciesAnimalIds.entries.joinToString(" | ") { (spId, ids) ->
            val spDef = DefaultSpeciesCatalog.items.firstOrNull { it.id.equals(spId, ignoreCase = true) }
            val label = if (bn) (spDef?.nameBn ?: spId) else (spDef?.nameEn ?: spId)
            "$label: ${ids.joinToString(", ")}"
        }
    }

    fun displayAnimalName(animalId: String, animalNamesById: Map<String, String>, bn: Boolean = true): String {
        if (animalId == "FARM-ALL") return if (bn) "পুরো খামার" else "Whole Farm"
        val raw = animalNamesById[animalId]?.trim().orEmpty()
        return if (raw.isNotBlank() && !raw.equals(animalId, ignoreCase = true)) raw else animalId
    }

    fun formatAnimalNamesOnly(
        items: List<ReminderItemEntity>,
        animalNamesById: Map<String, String>,
        bn: Boolean = true,
        maxNames: Int = 8
    ): String {
        val names = items.map { it.animalId }.distinct().map { displayAnimalName(it, animalNamesById, bn) }
        if (names.isEmpty()) return ""
        return if (names.size <= maxNames) {
            names.joinToString(", ")
        } else {
            val extra = names.size - maxNames
            names.take(maxNames).joinToString(", ") + (if (bn) " এবং আরও ${extra}টি" else " and $extra more")
        }
    }

    fun formatSpeciesAnimalNames(
        speciesAnimalIds: Map<String, List<String>>,
        animalNamesById: Map<String, String>,
        bn: Boolean = true,
        includeIds: Boolean = false
    ): String {
        if (speciesAnimalIds.isEmpty()) return ""
        return speciesAnimalIds.entries.joinToString(" | ") { (spId, ids) ->
            val spDef = DefaultSpeciesCatalog.items.firstOrNull { it.id.equals(spId, ignoreCase = true) }
            val label = if (bn) (spDef?.nameBn ?: spId) else (spDef?.nameEn ?: spId)
            val rendered = ids.joinToString(", ") { id ->
                val name = displayAnimalName(id, animalNamesById, bn)
                if (includeIds && name != id) "$name ($id)" else name
            }
            "$label: $rendered"
        }
    }

    fun alertPhaseLabel(daysRemaining: Long, bn: Boolean): String = when {
        daysRemaining < 0 -> if (bn) "${-daysRemaining} দিন অতিবাহিত (Overdue)" else "${-daysRemaining}d Overdue"
        daysRemaining == 0L -> if (bn) "আজই নির্ধারিত" else "Due Today"
        daysRemaining == 1L -> if (bn) "১ দিন বাকি" else "1 Day Left"
        daysRemaining <= 3L -> if (bn) "$daysRemaining দিন বাকি (জরুরি)" else "${daysRemaining}d Left (Urgent)"
        daysRemaining <= 7L -> if (bn) "$daysRemaining দিন বাকি" else "${daysRemaining}d Left"
        else -> if (bn) "$daysRemaining দিন বাকি" else "${daysRemaining}d Left"
    }

    fun recalculateLeadWindow(
        reminders: List<ReminderItemEntity>,
        leadDays: Int
    ): List<ReminderItemEntity> {
        val clamped = leadDays.coerceIn(1, 90)
        return reminders.map { item ->
            if (isTerminalStatus(item.status) || item.category == ReminderCategory.QUARANTINE.name) {
                item
            } else {
                val updatedStart = computeStartNotifyDate(item.activeDueDate, clamped)
                if (updatedStart != item.startNotifyDate) item.copy(startNotifyDate = updatedStart) else item
            }
        }
    }

    fun isPastOrAtScheduledTime(
        nowHour: Int,
        nowMinute: Int,
        scheduledHour: Int,
        scheduledMinute: Int,
        graceMinutes: Int = 10
    ): Boolean {
        val nowTotal = nowHour.coerceIn(0, 23) * 60 + nowMinute.coerceIn(0, 59)
        val targetTotal = (scheduledHour.coerceIn(0, 23) * 60 + scheduledMinute.coerceIn(0, 59) - graceMinutes)
            .coerceAtLeast(0)
        return nowTotal >= targetTotal
    }

    fun isNowPastOrAtScheduledTime(
        timezoneId: String,
        scheduledHour: Int,
        scheduledMinute: Int,
        graceMinutes: Int = 10
    ): Boolean {
        val zone = runCatching { ZoneId.of(timezoneId) }.getOrElse { ZoneId.of("Asia/Dhaka") }
        val now = java.time.ZonedDateTime.now(zone)
        return isPastOrAtScheduledTime(now.hour, now.minute, scheduledHour, scheduledMinute, graceMinutes)
    }

    fun isNotificationEligibleToday(
        item: ReminderItemEntity,
        todayIso: String,
        leadDays: Int,
        duplicateNotificationsEnabled: Boolean,
        repeatFrequency: String = "DAILY"
    ): Boolean {
        if (isTerminalStatus(item.status)) return false
        val effectiveStart = item.startNotifyDate.ifBlank { computeStartNotifyDate(item.activeDueDate, leadDays) }
        if (effectiveStart > todayIso) return false
        if (item.status == ReminderStatus.SNOOZED.name && item.snoozedUntilDate > todayIso) return false
        if (!duplicateNotificationsEnabled && item.lastNotifiedDate == todayIso) return false

        val daysRem = daysBetween(todayIso, item.activeDueDate) ?: return false
        if (daysRem <= 0L) return true
        if (item.lastNotifiedDate.isBlank()) return true

        return when (repeatFrequency.trim().uppercase(java.util.Locale.US)) {
            "MILESTONES", "MILESTONE" -> daysRem in setOf(1L, 3L, 7L, 14L, leadDays.toLong())
            "EVERY_2_DAYS" -> daysRem % 2L == 0L || daysRem <= 3L || daysRem == leadDays.toLong()
            else -> true // DAILY: notify once every day from startNotifyDate (default 30 days before) through due date
        }
    }
}
