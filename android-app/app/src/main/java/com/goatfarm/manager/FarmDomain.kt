package com.goatfarm.manager

import java.util.UUID

enum class AppLanguage { BN, EN }
enum class ThemeMode { SYSTEM, LIGHT, DARK }
enum class UserRole { ADMIN, MANAGER, WORKER }
enum class SpeciesCategory { LIVESTOCK, POULTRY }

enum class NavSection(val bn: String, val en: String) {
    DASHBOARD("ড্যাশবোর্ড", "Dashboard"),
    ANIMALS("পশু ব্যবস্থাপনা", "Animals"),
    POULTRY("পোলট্রি ও পাখি", "Poultry"),
    HEALTH("স্বাস্থ্য ও চিকিৎসা", "Health & Vet"),
    BREEDING("প্রজনন ও বংশগতি", "Breeding"),
    GROWTH("ওজন ও বৃদ্ধি", "Growth & ADG"),
    FEED("খাদ্য ব্যবস্থাপনা", "Feed"),
    FODDER("ঘাস চাষ ও সাইলেজ", "Fodder Farm"),
    FINANCE("হিসাব ও অর্থ", "Finance"),
    SALES("বিক্রি ও বাজারদর", "Sales & Market"),
    INVENTORY("স্টক ও যন্ত্রপাতি", "Inventory"),
    WORKERS("কর্মচারী ও কাজ", "Workers"),
    DAIRY("দুধ উৎপাদন", "Dairy"),
    EGG_HATCHERY("ডিম ও হ্যাচারি", "Egg & Hatchery"),
    AI_ADVISOR("AI খামার ও স্বাস্থ্য", "AI Farm & Health"),
    SIMULATOR("সম্প্রসারণ সিমুলেটর", "Expansion Simulator"),
    REPORTS("রিপোর্ট ও ডকুমেন্ট", "Reports"),
    NOTIFICATIONS("রিমাইন্ডার ও নোটিফিকেশন", "Reminders & Alerts"),
    AUTOMATION("অটোমেশন ও জ্ঞানভাণ্ডার", "Automation & KB"),
    SHARING("শেয়ারিং ও ফার্ম কপি", "Sharing & Copy"),
    SECURITY("নিরাপত্তা ও ব্যাকআপ", "Security & Backup"),
    SETTINGS("সেটিংস ও API", "Settings")
}

data class SpeciesDefinition(
    val id: String,
    val nameBn: String,
    val nameEn: String,
    val category: SpeciesCategory,
    val gestationOrIncubationDays: Int,
    val dailyFeedKgPerAnimal: Double,
    val dailyFodderKgPerAnimal: Double,
    val sqFtPerAnimal: Double,
    val breeds: List<String>,
    val isCustom: Boolean = false
)

object DefaultSpeciesCatalog {
    val items: List<SpeciesDefinition> = listOf(
        SpeciesDefinition("goat", "ছাগল", "Goat", SpeciesCategory.LIVESTOCK, 150, 0.5, 3.0, 15.0, listOf("ব্ল্যাক বেঙ্গল", "যমুনাপারি", "বোয়ার", "সঙ্কর")),
        SpeciesDefinition("cattle", "গরু", "Cattle", SpeciesCategory.LIVESTOCK, 283, 3.5, 20.0, 45.0, listOf("দেশি", "শাহীওয়াল", "ফ্রিজিয়ান", "ব্রাহমা", "সঙ্কর")),
        SpeciesDefinition("buffalo", "মহিষ", "Buffalo", SpeciesCategory.LIVESTOCK, 310, 4.5, 25.0, 55.0, listOf("দেশি মহিষ", "মুররাহ", "নিলি-রাভি")),
        SpeciesDefinition("sheep", "ভেড়া", "Sheep", SpeciesCategory.LIVESTOCK, 150, 0.45, 2.5, 14.0, listOf("দেশি ভেড়া", "গাড়ল", "ডরপার")),
        SpeciesDefinition("chicken", "মুরগি", "Chicken", SpeciesCategory.POULTRY, 21, 0.11, 0.02, 1.5, listOf("ব্রয়লার", "লেয়ার", "সোনালি", "দেশি")),
        SpeciesDefinition("duck", "হাঁস", "Duck", SpeciesCategory.POULTRY, 28, 0.14, 0.04, 2.5, listOf("খাকি ক্যাম্পবেল", "বেইজিং", "দেশি হাঁস")),
        SpeciesDefinition("pigeon", "কবুতর", "Pigeon", SpeciesCategory.POULTRY, 18, 0.045, 0.0, 1.0, listOf("গিরিবাজ", "কিং", "লাহোরি")),
        SpeciesDefinition("quail", "কোয়েল", "Quail", SpeciesCategory.POULTRY, 17, 0.025, 0.0, 0.4, listOf("জাপানিজ কোয়েল", "ববহোয়াইট")),
        SpeciesDefinition("rabbit", "খরগোশ", "Rabbit", SpeciesCategory.LIVESTOCK, 31, 0.15, 0.35, 3.0, listOf("নিউজিল্যান্ড হোয়াইট", "দেশি")),
        SpeciesDefinition("horse", "ঘোড়া", "Horse", SpeciesCategory.LIVESTOCK, 340, 4.0, 12.0, 60.0, listOf("দেশি", "আরবীয়", "থরোব্রেড")),
        SpeciesDefinition("turkey", "টার্কি", "Turkey", SpeciesCategory.POULTRY, 28, 0.25, 0.05, 4.0, listOf("ব্রোঞ্জ", "হোয়াইট হল্যান্ড")),
        SpeciesDefinition("goose", "রাজহাঁস", "Goose", SpeciesCategory.POULTRY, 30, 0.22, 0.15, 4.0, listOf("চায়না", "তুলুজ", "দেশি রাজহাঁস")),
        SpeciesDefinition("other", "অন্যান্য", "Other", SpeciesCategory.LIVESTOCK, 150, 0.5, 2.0, 10.0, listOf("সাধারণ"))
    )

    fun speciesCode(speciesId: String): String = when (speciesId.lowercase()) {
        "goat" -> "GT"
        "cattle" -> "CT"
        "buffalo" -> "BF"
        "sheep" -> "SH"
        "chicken" -> "CK"
        "duck" -> "DK"
        "pigeon" -> "PG"
        "quail" -> "QL"
        "rabbit" -> "RB"
        "horse" -> "HR"
        "turkey" -> "TK"
        "goose" -> "GS"
        "other" -> "OT"
        else -> {
            val clean = speciesId.uppercase().replace(Regex("[^A-Z]"), "")
            if (clean.length >= 2) clean.take(2) else "AN"
        }
    }
}

data class FarmProfile(
    val id: String,
    val name: String,
    val address: String,
    val ownerName: String,
    val createdAt: String,
    val phone: String = "",
    val farmType: String = "Mixed Farm",
    val landArea: Double = 33.0,
    val landUnit: String = "শতক"
)

data class WeatherDailyForecast(
    val date: String,
    val maxC: Double,
    val minC: Double,
    val rainProbPct: Int
)

data class WeatherSnapshot(
    val provider: String,
    val locationName: String,
    val tempC: Double,
    val humidityPct: Int,
    val rainProbPct: Int,
    val windKmh: Double,
    val daily: List<WeatherDailyForecast> = emptyList(),
    val fetchedAt: String = ""
)

data class AnimalRecord(
    val id: String,
    val farmId: String,
    val speciesId: String,
    val breed: String,
    val name: String,
    val gender: String,
    val color: String,
    val dob: String,
    val birthWeightKg: Double,
    val currentWeightKg: Double,
    val purchaseDate: String,
    val purchasePrice: Double,
    val estimatedMarketValue: Double,
    val motherId: String,
    val fatherId: String,
    val owner: String,
    val location: String,
    val status: String, // active, sick, quarantine, pregnant, sold, deceased
    val notes: String,
    val uuid: String = UUID.randomUUID().toString(),
    val archived: Boolean = false,
    val heightCm: Double = 0.0,
    val sellerInfo: String = "",
    val acquisitionSource: String = "birth" // birth, purchase, transfer
)

data class ProductionEntry(
    val id: String,
    val farmId: String,
    val animalId: String,
    val date: String,
    val type: String, // milk, eggs, manure
    val morningQty: Double,
    val eveningQty: Double,
    val unit: String,
    val soldAmountBdt: Double = 0.0,
    val notes: String = ""
)

data class AnimalIdentityResult(
    val permanentId: String,
    val uuid: String,
    val updatedCounters: Map<String, Int>
)

object AnimalIdentityGenerator {
    private val patternCache = HashMap<String, Regex>()

    fun generateNext(
        speciesId: String,
        existingAnimals: List<AnimalRecord>,
        counters: Map<String, Int>
    ): AnimalIdentityResult {
        val code = DefaultSpeciesCatalog.speciesCode(speciesId)
        val regex = patternCache.getOrPut(code) { Regex("^TAF-$code-(\\d{6,})$") }
        var maxSeq = counters[code] ?: 0
        for (a in existingAnimals) {
            val m = regex.matchEntire(a.id)
            if (m != null) {
                val seq = m.groupValues[1].toIntOrNull() ?: 0
                if (seq > maxSeq) maxSeq = seq
            }
        }
        val nextSeq = maxSeq + 1
        val permId = "TAF-$code-${nextSeq.toString().padStart(6, '0')}"
        val updated = counters.toMutableMap().apply { put(code, nextSeq) }
        return AnimalIdentityResult(
            permanentId = permId,
            uuid = UUID.randomUUID().toString(),
            updatedCounters = updated
        )
    }

    fun peekNextId(
        speciesId: String,
        existingAnimals: List<AnimalRecord>,
        counters: Map<String, Int>
    ): String = generateNext(speciesId, existingAnimals, counters).permanentId
}

data class BreedingRecord(
    val id: String,
    val farmId: String,
    val speciesId: String,
    val damId: String,
    val sireId: String,
    val heatDate: String,
    val breedingDate: String,
    val expectedDeliveryDate: String,
    val isPregnant: Boolean,
    val outcome: String,
    val offspringCount: Int,
    val notes: String
)

data class HealthRecord(
    val id: String,
    val farmId: String,
    val animalId: String,
    val diseaseName: String,
    val symptoms: String,
    val startDate: String,
    val medicineName: String,
    val dose: String,
    val vetName: String,
    val cost: Double,
    val recoveryDate: String,
    val quarantine: Boolean,
    val followUpDate: String,
    val isEmergency: Boolean,
    val recordType: String = "treatment", // checkup, treatment, medicine, deworming
    val temperatureC: Double? = null,
    val notes: String = ""
)

data class VaccinationRecord(
    val id: String,
    val farmId: String,
    val animalId: String,
    val vaccineName: String,
    val dateGiven: String,
    val nextDueDate: String,
    val dose: String,
    val vetName: String,
    val cost: Double,
    val notes: String = ""
)

data class WeightEntry(
    val id: String,
    val farmId: String,
    val animalId: String,
    val date: String,
    val weightKg: Double,
    val note: String = ""
)

data class FeedEntry(
    val id: String,
    val farmId: String,
    val animalId: String,
    val date: String,
    val feedName: String,
    val quantityKg: Double,
    val cost: Double,
    val note: String = ""
)

data class AnimalDocument(
    val id: String,
    val farmId: String,
    val animalId: String,
    val title: String,
    val docType: String, // invoice, certificate, prescription, lab, pedigree, photo, note
    val date: String,
    val fileName: String,
    val notes: String = ""
)

data class AnimalReminder(
    val id: String,
    val farmId: String,
    val animalId: String,
    val title: String,
    val dueDate: String,
    val priority: String = "medium",
    val done: Boolean = false
)

data class PoultryBatch(
    val id: String,
    val farmId: String,
    val batchCode: String,
    val birdType: String,
    val startDate: String,
    val initialCount: Int,
    val purchaseCost: Double,
    val totalMortality: Int,
    val totalFeedKg: Double,
    val avgWeightKg: Double,
    val saleRevenue: Double
)

data class FinanceTx(
    val id: String,
    val farmId: String,
    val kind: String, // income, expense, loan, receivable
    val category: String,
    val description: String,
    val amount: Double,
    val paidAmount: Double,
    val date: String,
    val party: String,
    val animalId: String = "",
    val refId: String = ""
)

data class InventoryItem(
    val id: String,
    val farmId: String,
    val category: String,
    val name: String,
    val barcode: String,
    val quantity: Double,
    val unit: String,
    val minAlertQty: Double,
    val unitCost: Double,
    val expiryDate: String
)

data class FarmTask(
    val id: String,
    val farmId: String,
    val title: String,
    val dueDate: String,
    val priority: String,
    val done: Boolean
)

data class AuditLogEntry(
    val id: String,
    val timestamp: String,
    val role: UserRole,
    val action: String,
    val targetCollection: String,
    val targetId: String,
    val summary: String,
    val animalId: String = "",
    val animalName: String = "",
    val oldValue: String = "",
    val newValue: String = "",
    val pinVerified: Boolean = true
)

enum class FarmHubTab(val bn: String, val en: String) {
    FINANCE("আয়-ব্যয়", "Finance"),
    QUARANTINE("কোয়ারেন্টাইন", "Quarantine"),
    HEALTH("স্বাস্থ্য ও চিকিৎসা", "Health"),
    BREEDING("প্রজনন", "Breeding"),
    GROWTH("ওজন ও বৃদ্ধি", "Growth"),
    INVENTORY("স্টক", "Inventory"),
    PRODUCTION("উৎপাদন", "Production"),
    FEED_FODDER("খাদ্য ও ঘাস", "Feed & Fodder"),
    TASKS("খামারের কাজ", "Tasks")
}

data class FarmDestination(
    val bottomTab: Int,
    val hubTab: FarmHubTab? = null,
    val productionType: String? = null,
    val speciesCategory: SpeciesCategory? = null,
    val speciesId: String? = null,
    val openAddAnimal: Boolean = false,
    val settingsJumpIndex: Int? = null,
    val financeKind: String? = null
)

data class QuickAddAction(
    val id: String,
    val section: NavSection,
    val subAction: String? = null,
    val bn: String,
    val en: String,
    val descBn: String,
    val descEn: String
)

object QuickAddCatalog {
    val actions: List<QuickAddAction> = listOf(
        QuickAddAction("animal_new", NavSection.ANIMALS, "create", "নতুন পশু", "New Animal", "গরু/ছাগল/ভেড়া/মহিষ", "Add livestock profile"),
        QuickAddAction("new_birth", NavSection.BREEDING, "birth", "নতুন বাচ্চা / প্রসব", "New Birth / Baby", "বাচ্চা ও প্রসব প্রোফাইল", "Log birth & auto-ID baby"),
        QuickAddAction("health_tx", NavSection.HEALTH, "treatment", "ওষুধ / চিকিৎসা", "Medicine / Treatment", "রোগ, তাপমাত্রা ও ডোজ", "Symptoms & treatment"),
        QuickAddAction("vaccine", NavSection.HEALTH, "vaccine", "টিকা (Vaccine)", "Vaccine", "টিকার তারিখ ও পরবর্তী ডোজ", "Vaccination schedule"),
        QuickAddAction("deworm", NavSection.HEALTH, "deworm", "কৃমিনাশক", "Deworming", "কৃমি ওষুধ ও পরবর্তী ডোজ", "Deworming dose"),
        QuickAddAction("feed_log", NavSection.FEED, null, "দৈনিক খাবার", "Feed Log", "খাদ্য ও পুষ্টি লগ", "Log daily feed"),
        QuickAddAction("fodder_cut", NavSection.FODDER, null, "ঘাস সংগ্রহ ও সাইলেজ", "Fodder Harvest", "প্লট কাটা, সেচ ও সার", "Harvest & silage"),
        QuickAddAction("dairy_log", NavSection.DAIRY, null, "দুধ সংগ্রহ", "Milk Collection", "সকাল/বিকেল দুধ ও বিক্রি", "Daily milk collection"),
        QuickAddAction("egg_hatch", NavSection.EGG_HATCHERY, null, "ডিম ও হ্যাচারি", "Eggs & Hatchery", "ডিম সংগ্রহ ও হ্যাচারি", "Egg & hatchery log"),
        QuickAddAction("weight_log", NavSection.GROWTH, null, "ওজন মাপা", "Weight Log", "ADG ও বৃদ্ধি হিসাব", "Record animal weight"),
        QuickAddAction("breeding_heat", NavSection.BREEDING, "heat", "প্রজনন / হিট", "Breeding / Heat", "প্রজনন ও সম্ভাব্য প্রসব", "Breeding & pregnancy"),
        QuickAddAction("fin_income", NavSection.FINANCE, "income", "নতুন আয় (Income)", "Income", "বিক্রি বা খামার আয়", "Record farm income"),
        QuickAddAction("fin_expense", NavSection.FINANCE, "expense", "নতুন ব্যয় (Expense)", "Expense", "খাদ্য, ওষুধ বা বিল খরচ", "Record farm expense"),
        QuickAddAction("worker_task", NavSection.WORKERS, null, "কাজ ও হাজিরা", "Task & Attendance", "কর্মচারীর কাজ যোগ", "Assign farm task"),
        QuickAddAction("reminder", NavSection.NOTIFICATIONS, null, "রিমাইন্ডার", "Reminder", "নিজস্ব সতর্কতা সেট", "Create custom alert"),
        QuickAddAction("inv_stock", NavSection.INVENTORY, null, "স্টক যোগ / খরচ", "Inventory Stock", "খাদ্য, ওষুধ ও যন্ত্রপাতি", "Manage store stock"),
        QuickAddAction("sale_inv", NavSection.SALES, "income", "বিক্রি ও ইনভয়েস", "Sale & Invoice", "বিক্রি রেকর্ড ও হিসাব", "Record sale & income")
    )
}

object FarmRouter {
    fun resolveSection(
        section: NavSection,
        openAddAnimal: Boolean = false,
        subAction: String? = null
    ): FarmDestination = when (section) {
        NavSection.DASHBOARD -> FarmDestination(bottomTab = 0)
        NavSection.ANIMALS -> FarmDestination(bottomTab = 1, openAddAnimal = openAddAnimal || subAction == "create")
        NavSection.POULTRY -> FarmDestination(bottomTab = 1, speciesCategory = SpeciesCategory.POULTRY, openAddAnimal = openAddAnimal)
        NavSection.HEALTH -> FarmDestination(bottomTab = 3, hubTab = FarmHubTab.HEALTH)
        NavSection.BREEDING -> FarmDestination(bottomTab = 3, hubTab = FarmHubTab.BREEDING)
        NavSection.GROWTH -> FarmDestination(bottomTab = 3, hubTab = FarmHubTab.GROWTH)
        NavSection.FEED -> FarmDestination(bottomTab = 3, hubTab = FarmHubTab.FEED_FODDER)
        NavSection.FODDER -> FarmDestination(bottomTab = 3, hubTab = FarmHubTab.FEED_FODDER)
        NavSection.FINANCE -> FarmDestination(bottomTab = 3, hubTab = FarmHubTab.FINANCE, financeKind = subAction)
        NavSection.SALES -> FarmDestination(bottomTab = 3, hubTab = FarmHubTab.FINANCE, financeKind = "income")
        NavSection.INVENTORY -> FarmDestination(bottomTab = 3, hubTab = FarmHubTab.INVENTORY)
        NavSection.WORKERS -> FarmDestination(bottomTab = 3, hubTab = FarmHubTab.TASKS)
        NavSection.DAIRY -> FarmDestination(bottomTab = 3, hubTab = FarmHubTab.PRODUCTION, productionType = "milk")
        NavSection.EGG_HATCHERY -> FarmDestination(bottomTab = 3, hubTab = FarmHubTab.PRODUCTION, productionType = "eggs")
        NavSection.AI_ADVISOR -> FarmDestination(bottomTab = 4, settingsJumpIndex = 1)
        NavSection.SIMULATOR -> FarmDestination(bottomTab = 4, settingsJumpIndex = 3)
        NavSection.REPORTS -> FarmDestination(bottomTab = 4, settingsJumpIndex = 4)
        NavSection.NOTIFICATIONS -> FarmDestination(bottomTab = 2)
        NavSection.AUTOMATION -> FarmDestination(bottomTab = 5)
        NavSection.SHARING -> FarmDestination(bottomTab = 4, settingsJumpIndex = 4)
        NavSection.SECURITY -> FarmDestination(bottomTab = 4, settingsJumpIndex = 6)
        NavSection.SETTINGS -> FarmDestination(bottomTab = 4, settingsJumpIndex = 5)
    }
}
