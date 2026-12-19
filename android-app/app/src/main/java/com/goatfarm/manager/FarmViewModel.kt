package com.goatfarm.manager

import android.app.Application
import androidx.lifecycle.AndroidViewModel
import androidx.lifecycle.viewModelScope
import androidx.room.withTransaction
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.delay
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch
import org.json.JSONArray
import org.json.JSONObject
import java.util.UUID

enum class PinModalMode {
    NONE,
    CREATE,
    RECOVERY_SAVED,
    VERIFY,
    RECOVER
}

data class PendingPinRequest(
    val kind: ProtectedMutationKind,
    val label: String,
    val isDestructive: Boolean = false,
    val onAuthorized: (ProtectedMutationToken) -> Unit
)

data class AndroidFarmUiState(
    val language: AppLanguage = AppLanguage.BN,
    val theme: ThemeMode = ThemeMode.SYSTEM,
    val activeFarmId: String = "FARM-MAIN",
    val farms: List<FarmProfile> = listOf(
        FarmProfile("FARM-MAIN", "Tushar Green Agro", "Bangladesh", "Tushar", FarmCalculators.todayDhaka())
    ),
    val speciesCatalog: List<SpeciesDefinition> = DefaultSpeciesCatalog.items,
    val animals: List<AnimalRecord> = emptyList(),
    val animalIdCounters: Map<String, Int> = emptyMap(),
    val poultryBatches: List<PoultryBatch> = emptyList(),
    val health: List<HealthRecord> = emptyList(),
    val breeding: List<BreedingRecord> = emptyList(),
    val finance: List<FinanceTx> = emptyList(),
    val weights: List<WeightEntry> = emptyList(),
    val feedLogs: List<FeedEntry> = emptyList(),
    val vaccinations: List<VaccinationRecord> = emptyList(),
    val documents: List<AnimalDocument> = emptyList(),
    val reminders: List<AnimalReminder> = emptyList(),
    val auditLogs: List<AuditLogEntry> = emptyList(),
    val inventory: List<InventoryItem> = emptyList(),
    val tasks: List<FarmTask> = emptyList(),
    val activeRole: UserRole = UserRole.ADMIN,
    val aiProvider: String = "gemini",
    val aiModel: String = "gemini-2.5-flash",
    val aiAnswer: String = "",
    val aiLoading: Boolean = false,
    val animalAiAnswer: String = "",
    val animalAiLoading: Boolean = false,
    val setupCompleted: Boolean = false,
    val weather: WeatherSnapshot? = null,
    val weatherLoading: Boolean = false,
    val geminiConfigured: Boolean = false,
    val grokConfigured: Boolean = false,
    val openWeatherConfigured: Boolean = false,
    val customAiConfigured: Boolean = false,
    val apiTestingProvider: String? = null,
    val apiTestStatus: String = "",
    // Security & Profile navigation
    val selectedProfileAnimalId: String? = null,
    val pinConfigured: Boolean = false,
    val pinLength: Int = 4,
    val hasRecoveryQuestion: Boolean = false,
    val recoveryQuestion: String = "",
    val appLockEnabled: Boolean = false,
    val appUnlocked: Boolean = true,
    val pinModalMode: PinModalMode = PinModalMode.NONE,
    val pinModalActionLabel: String = "",
    val pinModalDestructive: Boolean = false,
    val pinErrorMsg: String = "",
    val pinLockoutRemainingSec: Long = 0L,
    val generatedBackupCode: String = "",
    val toastMessage: String = "",
    // Smart Reminder Center, Quarantine & Expanded Farm Hub
    val reminderSettings: ReminderSettingsConfig = ReminderSettingsConfig(),
    val reminderItems: List<ReminderItemEntity> = emptyList(),
    val vaccinationRecords: List<VaccinationRecordEntity> = emptyList(),
    val quarantineRecords: List<QuarantineRecordEntity> = emptyList(),
    val notificationLogs: List<NotificationLogEntity> = emptyList(),
    val productionLogs: List<ProductionEntry> = emptyList(),
    val selectedReminderGroupKey: String? = null,
    val currentInboxDateIso: String = SmartReminderEngine.todayIso(),
    val scannedInventoryBarcode: String = "",
    val customRules: List<CustomAutomationRule> = emptyList()
)

class FarmViewModel(application: Application) : AndroidViewModel(application) {
    private val settingsRepo = FarmSettingsRepository(application)
    private val db = FarmRoomDatabase.getInstance(application)

    private val _uiState = MutableStateFlow(AndroidFarmUiState())
    val uiState: StateFlow<AndroidFarmUiState> = _uiState.asStateFlow()

    private var pendingRequest: PendingPinRequest? = null
    private var initialAppLockEvaluated = false

    init {
        refreshSecretFlags()
        refreshPinState(initialLaunch = true)
        refreshWeather()
        viewModelScope.launch {
            settingsRepo.language.collect { lang ->
                _uiState.update { it.copy(language = lang) }
            }
        }
        viewModelScope.launch {
            settingsRepo.theme.collect { mode ->
                _uiState.update { it.copy(theme = mode) }
            }
        }
        viewModelScope.launch {
            settingsRepo.setupCompleted.collect { done ->
                _uiState.update { it.copy(setupCompleted = done) }
            }
        }
        viewModelScope.launch {
            settingsRepo.aiProvider.collect { prov ->
                _uiState.update { it.copy(aiProvider = prov) }
            }
        }
        viewModelScope.launch {
            settingsRepo.aiModel.collect { model ->
                _uiState.update { it.copy(aiModel = model) }
            }
        }
        viewModelScope.launch {
            settingsRepo.reminderSettings.collect { cfg ->
                _uiState.update {
                    it.copy(
                        reminderSettings = cfg,
                        currentInboxDateIso = SmartReminderEngine.todayIso(cfg.timezoneId)
                    )
                }
            }
        }
        viewModelScope.launch {
            settingsRepo.appLockEnabled.collect { enabled ->
                val pinState = FarmSecurity.getPinState(getApplication())
                val isFirstEmission = !initialAppLockEvaluated
                initialAppLockEvaluated = true
                _uiState.update { st ->
                    val lockOnStartup = isFirstEmission && enabled && pinState.configured
                    st.copy(
                        appLockEnabled = enabled,
                        pinConfigured = pinState.configured,
                        appUnlocked = when {
                            !enabled -> true
                            lockOnStartup -> false
                            else -> st.appUnlocked
                        }
                    )
                }
            }
        }
        viewModelScope.launch(Dispatchers.IO) {
            loadPersistedRecords()
        }
        viewModelScope.launch {
            while (true) {
                val rem = FarmSecurity.getLockoutRemainingSeconds(getApplication())
                if (_uiState.value.pinLockoutRemainingSec != rem) {
                    _uiState.update { it.copy(pinLockoutRemainingSec = rem) }
                }
                delay(1000L)
            }
        }
    }

    private fun refreshSecretFlags() {
        val ctx = getApplication<Application>()
        _uiState.update {
            it.copy(
                geminiConfigured = !FarmSecurity.readSecret(ctx, "gemini_api_key").isNullOrBlank(),
                grokConfigured = !FarmSecurity.readSecret(ctx, "xai_api_key").isNullOrBlank(),
                openWeatherConfigured = !FarmSecurity.readSecret(ctx, "openweather_api_key").isNullOrBlank(),
                customAiConfigured = !FarmSecurity.readSecret(ctx, "custom_ai_key").isNullOrBlank()
            )
        }
    }

    fun refreshPinState(initialLaunch: Boolean = false) {
        val ctx = getApplication<Application>()
        val st = FarmSecurity.getPinState(ctx)
        val rem = FarmSecurity.getLockoutRemainingSeconds(ctx)
        _uiState.update { cur ->
            val lockedAtLaunch = initialLaunch && st.configured && cur.appLockEnabled
            cur.copy(
                pinConfigured = st.configured,
                pinLength = st.pinLength,
                hasRecoveryQuestion = st.hasRecoveryQuestion,
                recoveryQuestion = st.recoveryQuestion,
                pinLockoutRemainingSec = rem,
                appUnlocked = if (lockedAtLaunch) false else cur.appUnlocked
            )
        }
    }

    private suspend fun loadPersistedRecords() {
        val docs = db.documentDao().getAll()
        val animals = mutableListOf<AnimalRecord>()
        val finance = mutableListOf<FinanceTx>()
        val health = mutableListOf<HealthRecord>()
        val breeding = mutableListOf<BreedingRecord>()
        val weights = mutableListOf<WeightEntry>()
        val feedLogs = mutableListOf<FeedEntry>()
        val vaccinations = mutableListOf<VaccinationRecord>()
        val documents = mutableListOf<AnimalDocument>()
        val reminders = mutableListOf<AnimalReminder>()
        val auditLogs = mutableListOf<AuditLogEntry>()
        val loadedFarms = mutableListOf<FarmProfile>()
        val loadedProduction = mutableListOf<ProductionEntry>()
        val loadedInventory = mutableListOf<InventoryItem>()
        val loadedTasks = mutableListOf<FarmTask>()
        val customSpecies = mutableListOf<SpeciesDefinition>()
        val loadedCustomRules = mutableListOf<CustomAutomationRule>()
        val counters = mutableMapOf<String, Int>()

        for (d in docs) {
            runCatching {
                val obj = JSONObject(d.payloadJson)
                when (d.collection) {
                    "animals" -> animals.add(
                        AnimalRecord(
                            id = obj.getString("id"),
                            farmId = d.farmId,
                            speciesId = obj.optString("speciesId", "goat"),
                            breed = obj.optString("breed", ""),
                            name = obj.optString("name", ""),
                            gender = obj.optString("gender", "female"),
                            color = obj.optString("color", ""),
                            dob = obj.optString("dob", ""),
                            birthWeightKg = obj.optDouble("birthWeightKg", 0.0),
                            currentWeightKg = obj.optDouble("currentWeightKg", 0.0),
                            heightCm = obj.optDouble("heightCm", 0.0),
                            purchaseDate = obj.optString("purchaseDate", ""),
                            purchasePrice = obj.optDouble("purchasePrice", 0.0),
                            estimatedMarketValue = obj.optDouble("estimatedMarketValue", 0.0),
                            sellerInfo = obj.optString("sellerInfo", ""),
                            motherId = obj.optString("motherId", ""),
                            fatherId = obj.optString("fatherId", ""),
                            owner = obj.optString("owner", "Tushar"),
                            location = obj.optString("location", ""),
                            status = obj.optString("status", "active"),
                            notes = obj.optString("notes", ""),
                            uuid = obj.optString("uuid", UUID.randomUUID().toString()),
                            archived = obj.optBoolean("archived", false),
                            acquisitionSource = obj.optString("acquisitionSource", "birth")
                        )
                    )
                    "finance" -> finance.add(
                        FinanceTx(
                            id = obj.getString("id"),
                            farmId = d.farmId,
                            kind = obj.optString("kind", "expense"),
                            category = obj.optString("category", ""),
                            description = obj.optString("description", ""),
                            amount = obj.optDouble("amount", 0.0),
                            paidAmount = obj.optDouble("paidAmount", 0.0),
                            date = obj.optString("date", FarmCalculators.todayDhaka()),
                            party = obj.optString("party", ""),
                            animalId = obj.optString("animalId", ""),
                            refId = obj.optString("refId", "")
                        )
                    )
                    "health" -> health.add(
                        HealthRecord(
                            id = obj.getString("id"),
                            farmId = d.farmId,
                            animalId = obj.optString("animalId", ""),
                            diseaseName = obj.optString("diseaseName", ""),
                            symptoms = obj.optString("symptoms", ""),
                            startDate = obj.optString("startDate", ""),
                            medicineName = obj.optString("medicineName", ""),
                            dose = obj.optString("dose", ""),
                            vetName = obj.optString("vetName", ""),
                            cost = obj.optDouble("cost", 0.0),
                            recoveryDate = obj.optString("recoveryDate", ""),
                            quarantine = obj.optBoolean("quarantine", false),
                            followUpDate = obj.optString("followUpDate", ""),
                            isEmergency = obj.optBoolean("isEmergency", false),
                            recordType = obj.optString("recordType", "treatment"),
                            temperatureC = if (obj.has("temperatureC")) obj.optDouble("temperatureC") else null,
                            notes = obj.optString("notes", "")
                        )
                    )
                    "breeding" -> breeding.add(
                        BreedingRecord(
                            id = obj.getString("id"),
                            farmId = d.farmId,
                            speciesId = obj.optString("speciesId", "goat"),
                            damId = obj.optString("damId", ""),
                            sireId = obj.optString("sireId", ""),
                            heatDate = obj.optString("heatDate", ""),
                            breedingDate = obj.optString("breedingDate", ""),
                            expectedDeliveryDate = obj.optString("expectedDeliveryDate", ""),
                            isPregnant = obj.optBoolean("isPregnant", false),
                            outcome = obj.optString("outcome", ""),
                            offspringCount = obj.optInt("offspringCount", 0),
                            notes = obj.optString("notes", "")
                        )
                    )
                    "weights" -> weights.add(
                        WeightEntry(
                            id = obj.getString("id"),
                            farmId = d.farmId,
                            animalId = obj.optString("animalId", ""),
                            date = obj.optString("date", ""),
                            weightKg = obj.optDouble("weightKg", 0.0),
                            note = obj.optString("note", "")
                        )
                    )
                    "feedLogs" -> feedLogs.add(
                        FeedEntry(
                            id = obj.getString("id"),
                            farmId = d.farmId,
                            animalId = obj.optString("animalId", ""),
                            date = obj.optString("date", ""),
                            feedName = obj.optString("feedName", ""),
                            quantityKg = obj.optDouble("quantityKg", 0.0),
                            cost = obj.optDouble("cost", 0.0),
                            note = obj.optString("note", "")
                        )
                    )
                    "vaccinations" -> vaccinations.add(
                        VaccinationRecord(
                            id = obj.getString("id"),
                            farmId = d.farmId,
                            animalId = obj.optString("animalId", ""),
                            vaccineName = obj.optString("vaccineName", ""),
                            dateGiven = obj.optString("dateGiven", ""),
                            nextDueDate = obj.optString("nextDueDate", ""),
                            dose = obj.optString("dose", ""),
                            vetName = obj.optString("vetName", ""),
                            cost = obj.optDouble("cost", 0.0),
                            notes = obj.optString("notes", "")
                        )
                    )
                    "documents" -> documents.add(
                        AnimalDocument(
                            id = obj.getString("id"),
                            farmId = d.farmId,
                            animalId = obj.optString("animalId", ""),
                            title = obj.optString("title", ""),
                            docType = obj.optString("docType", "note"),
                            date = obj.optString("date", ""),
                            fileName = obj.optString("fileName", ""),
                            notes = obj.optString("notes", "")
                        )
                    )
                    "reminders" -> reminders.add(
                        AnimalReminder(
                            id = obj.getString("id"),
                            farmId = d.farmId,
                            animalId = obj.optString("animalId", ""),
                            title = obj.optString("title", ""),
                            dueDate = obj.optString("dueDate", ""),
                            priority = obj.optString("priority", "medium"),
                            done = obj.optBoolean("done", false)
                        )
                    )
                    "auditLogs" -> auditLogs.add(
                        AuditLogEntry(
                            id = obj.getString("id"),
                            timestamp = obj.optString("timestamp", ""),
                            role = runCatching { UserRole.valueOf(obj.optString("role", "ADMIN")) }.getOrDefault(UserRole.ADMIN),
                            action = obj.optString("action", ""),
                            targetCollection = obj.optString("targetCollection", ""),
                            targetId = obj.optString("targetId", ""),
                            summary = obj.optString("summary", ""),
                            animalId = obj.optString("animalId", ""),
                            animalName = obj.optString("animalName", ""),
                            oldValue = obj.optString("oldValue", ""),
                            newValue = obj.optString("newValue", ""),
                            pinVerified = obj.optBoolean("pinVerified", true)
                        )
                    )
                    "farms" -> loadedFarms.add(
                        FarmProfile(
                            id = obj.getString("id"),
                            name = obj.optString("name", "Tushar Green Agro").let {
                                if (it == "Tushar Agro Farm") "Tushar Green Agro" else it
                            },
                            address = obj.optString("address", "Bangladesh"),
                            ownerName = obj.optString("ownerName", "Tushar"),
                            createdAt = obj.optString("createdAt", FarmCalculators.todayDhaka()),
                            phone = obj.optString("phone", "")
                        )
                    )
                    "counters" -> {
                        val keys = obj.keys()
                        while (keys.hasNext()) {
                            val k = keys.next()
                            counters[k] = maxOf(counters[k] ?: 0, obj.optInt(k, 0))
                        }
                    }
                    "custom_rules" -> loadedCustomRules.add(
                        CustomAutomationRule(
                            id = obj.getString("id"),
                            farmId = d.farmId,
                            name = obj.optString("name", "Rule"),
                            metric = obj.optString("metric", "low_stock_qty"),
                            threshold = obj.optDouble("threshold", 1.0),
                            alertBn = obj.optString("alertBn", ""),
                            alertEn = obj.optString("alertEn", ""),
                            enabled = obj.optBoolean("enabled", true),
                            safetyLocked = true
                        )
                    )
                    "production" -> loadedProduction.add(
                        ProductionEntry(
                            id = obj.getString("id"),
                            farmId = d.farmId,
                            animalId = obj.optString("animalId", ""),
                            date = obj.optString("date", ""),
                            type = obj.optString("type", "milk"),
                            morningQty = obj.optDouble("morningQty", 0.0),
                            eveningQty = obj.optDouble("eveningQty", 0.0),
                            unit = obj.optString("unit", "L"),
                            soldAmountBdt = obj.optDouble("soldAmountBdt", 0.0),
                            notes = obj.optString("notes", "")
                        )
                    )
                    "inventory" -> loadedInventory.add(
                        InventoryItem(
                            id = obj.getString("id"),
                            farmId = d.farmId,
                            category = obj.optString("category", "Feed"),
                            name = obj.optString("name", ""),
                            barcode = obj.optString("barcode", ""),
                            quantity = obj.optDouble("quantity", 0.0),
                            unit = obj.optString("unit", "kg"),
                            minAlertQty = obj.optDouble("minAlertQty", 5.0),
                            unitCost = obj.optDouble("unitCost", 0.0),
                            expiryDate = obj.optString("expiryDate", "")
                        )
                    )
                    "tasks" -> loadedTasks.add(
                        FarmTask(
                            id = obj.getString("id"),
                            farmId = d.farmId,
                            title = obj.optString("title", ""),
                            dueDate = obj.optString("dueDate", ""),
                            priority = obj.optString("priority", "medium"),
                            done = obj.optBoolean("done", false)
                        )
                    )
                    "custom_species" -> {
                        val breedsArr = obj.optJSONArray("breeds")
                        val breedsList = if (breedsArr != null) {
                            (0 until breedsArr.length()).map { breedsArr.optString(it) }.filter { it.isNotBlank() }
                        } else emptyList()
                        customSpecies.add(
                            SpeciesDefinition(
                                id = obj.getString("id"),
                                nameBn = obj.optString("nameBn", obj.getString("id")),
                                nameEn = obj.optString("nameEn", obj.getString("id")),
                                category = runCatching { SpeciesCategory.valueOf(obj.optString("category", "LIVESTOCK")) }.getOrDefault(SpeciesCategory.LIVESTOCK),
                                gestationOrIncubationDays = obj.optInt("gestationOrIncubationDays", 150),
                                dailyFeedKgPerAnimal = obj.optDouble("dailyFeedKgPerAnimal", 0.5),
                                dailyFodderKgPerAnimal = obj.optDouble("dailyFodderKgPerAnimal", 2.0),
                                sqFtPerAnimal = obj.optDouble("sqFtPerAnimal", 10.0),
                                breeds = breedsList.ifEmpty { listOf("সাধারণ") },
                                isCustom = true
                            )
                        )
                    }
                }
            }
        }

        // Load Smart Reminder Center normalized Room tables & reconcile today's midnight date transition
        val dao = db.smartReminderDao()
        val todayIso = SmartReminderEngine.todayIso(_uiState.value.reminderSettings.timezoneId)
        val leadDays = _uiState.value.reminderSettings.leadDays
        val rawReminders = dao.getAllReminders().toMutableList()
        val vacRecords = dao.getAllVaccinations()
        val quarRecords = dao.getAllQuarantines()
        val notifLogs = dao.getNotificationLogs()

        // Ensure every active animal has automated schedules verified/generated in O(A + R + V)
        val generatedMissing = SmartReminderEngine.generateBatchAnimalScheduleReminders(
            animals = animals,
            existingVaccinations = vacRecords,
            existingReminders = rawReminders,
            leadDays = leadDays,
            todayIso = todayIso
        )
        if (generatedMissing.isNotEmpty()) {
            generatedMissing.forEach { dao.insertIgnore(it) }
            rawReminders.addAll(generatedMissing)
        }
        // Part T (§113–130): Reconcile linked -15d pre-vaccine & kid(1m)/adult(2m) deworming review cards
        val linkedDeworm = mutableListOf<ReminderItemEntity>()
        for (fid in animals.map { it.farmId }.distinct()) {
            linkedDeworm.addAll(
                LinkedHealthAndBrainEngines.generateLinkedDewormReviewReminders(
                    farmId = fid,
                    animals = animals,
                    existingReminders = rawReminders + linkedDeworm,
                    todayIso = todayIso
                )
            )
        }
        if (linkedDeworm.isNotEmpty()) {
            linkedDeworm.forEach { dao.insertIgnore(it) }
            rawReminders.addAll(linkedDeworm)
        }
        val reconciledReminders = SmartReminderEngine.reconcileDailyReminders(rawReminders, todayIso)
        if (reconciledReminders != rawReminders) {
            dao.upsertAll(reconciledReminders)
        }

        _uiState.update { st ->
            val mergedFarms = if (loadedFarms.isNotEmpty()) {
                val byId = loadedFarms.associateBy { f -> f.id }
                st.farms.map { base -> byId[base.id] ?: base } + loadedFarms.filter { lf -> st.farms.none { it.id == lf.id } }
            } else {
                st.farms
            }
            val mergedSpecies = DefaultSpeciesCatalog.items + customSpecies.filter { cs ->
                DefaultSpeciesCatalog.items.none { it.id.equals(cs.id, ignoreCase = true) }
            }
            st.copy(
                farms = mergedFarms,
                speciesCatalog = mergedSpecies,
                animals = animals,
                finance = finance,
                health = health,
                breeding = breeding,
                weights = weights,
                feedLogs = feedLogs,
                vaccinations = vaccinations,
                documents = documents,
                reminders = reminders,
                auditLogs = auditLogs.sortedByDescending { a -> a.timestamp },
                animalIdCounters = counters,
                reminderItems = reconciledReminders,
                vaccinationRecords = vacRecords,
                quarantineRecords = quarRecords,
                notificationLogs = notifLogs,
                productionLogs = loadedProduction.sortedByDescending { p -> p.date },
                inventory = loadedInventory,
                tasks = loadedTasks,
                customRules = loadedCustomRules,
                currentInboxDateIso = todayIso
            )
        }
    }

    fun refreshOnAppResume() {
        viewModelScope.launch(Dispatchers.IO) {
            val cfg = _uiState.value.reminderSettings
            val todayIso = SmartReminderEngine.todayIso(cfg.timezoneId)
            val dao = db.smartReminderDao()
            val cur = dao.getAllReminders().toMutableList()
            val animals = _uiState.value.animals
            val vacRecords = dao.getAllVaccinations()
            val generatedMissing = SmartReminderEngine.generateBatchAnimalScheduleReminders(
                animals = animals,
                existingVaccinations = vacRecords,
                existingReminders = cur,
                leadDays = cfg.leadDays,
                todayIso = todayIso
            )
            if (generatedMissing.isNotEmpty()) {
                generatedMissing.forEach { dao.insertIgnore(it) }
                cur.addAll(generatedMissing)
            }
            val reconciled = SmartReminderEngine.reconcileDailyReminders(cur, todayIso)
            if (reconciled != cur) {
                dao.upsertAll(reconciled)
            }
            if (cfg.offlineRemindersEnabled) {
                val hasPendingAlertToday = SmartReminderEngine.isNowPastOrAtScheduledTime(
                    cfg.timezoneId,
                    cfg.notificationHour,
                    cfg.notificationMinute
                ) && reconciled.any { item ->
                    item.category in cfg.enabledCategories &&
                        SmartReminderEngine.isNotificationEligibleToday(
                            item = item,
                            todayIso = todayIso,
                            leadDays = cfg.leadDays,
                            duplicateNotificationsEnabled = cfg.duplicateNotificationsEnabled,
                            repeatFrequency = cfg.repeatFrequency
                        )
                }
                if (reconciled != cur || generatedMissing.isNotEmpty() || hasPendingAlertToday) {
                    ReminderWorkScheduler.triggerImmediateCheck(getApplication())
                }
            }
            val logs = dao.getNotificationLogs()
            _uiState.update {
                it.copy(
                    currentInboxDateIso = todayIso,
                    reminderItems = reconciled,
                    notificationLogs = logs
                )
            }
        }
    }

    fun selectReminderGroup(groupKey: String?) {
        if (groupKey != null) {
            markReminderGroupViewed(groupKey)
        }
        _uiState.update { it.copy(selectedReminderGroupKey = groupKey) }
    }

    fun setLanguage(lang: AppLanguage) = viewModelScope.launch { settingsRepo.setLanguage(lang) }
    fun setTheme(mode: ThemeMode) = viewModelScope.launch { settingsRepo.setTheme(mode) }
    fun switchFarm(farmId: String) {
        if (_uiState.value.farms.any { it.id == farmId }) {
            _uiState.update { it.copy(activeFarmId = farmId, selectedProfileAnimalId = null) }
        }
    }

    fun setAppLockEnabled(enabled: Boolean) {
        requestProtectedAction(
            kind = ProtectedMutationKind.SETTINGS_CHANGE,
            label = if (enabled) "Enable App Lock" else "Disable App Lock"
        ) { token ->
            if (!FarmSecurity.consumeProtectedToken(token.id, ProtectedMutationKind.SETTINGS_CHANGE)) return@requestProtectedAction
            viewModelScope.launch { settingsRepo.setAppLockEnabled(enabled) }
            recordAudit("SETTINGS_CHANGE", "security", "app_lock", "App Lock -> $enabled", pinVerified = true)
        }
    }

    fun unlockAppWithPin(pin: String): Boolean {
        val res = FarmSecurity.verifyMasterPin(getApplication(), pin, ProtectedMutationKind.EDIT)
        return when (res) {
            is PinVerifyResult.Success -> {
                FarmSecurity.consumeProtectedToken(res.token.id, ProtectedMutationKind.EDIT)
                _uiState.update { it.copy(appUnlocked = true, pinErrorMsg = "", pinLockoutRemainingSec = 0L) }
                recordAudit("APP_UNLOCK", "security", "app", "App unlocked via Master PIN", pinVerified = true)
                true
            }
            is PinVerifyResult.LockedOut -> {
                _uiState.update {
                    it.copy(
                        pinLockoutRemainingSec = res.remainingSeconds,
                        pinErrorMsg = "Locked out for ${res.remainingSeconds}s"
                    )
                }
                false
            }
            is PinVerifyResult.Invalid -> {
                _uiState.update { it.copy(pinErrorMsg = "Wrong PIN (${res.remainingBeforeLock} left)") }
                false
            }
            PinVerifyResult.NotConfigured -> true
        }
    }

    fun lockAppNow() {
        val st = _uiState.value
        if (st.pinConfigured && st.appLockEnabled) {
            _uiState.update { it.copy(appUnlocked = false, pinErrorMsg = "") }
        }
    }

    fun completeSetupWizard(farmName: String, ownerName: String, address: String, phone: String) {
        val activeId = _uiState.value.activeFarmId
        var savedProfile: FarmProfile? = null
        _uiState.update { state ->
            val updated = state.farms.map {
                if (it.id == activeId) {
                    it.copy(
                        name = farmName.ifBlank { it.name },
                        ownerName = ownerName.ifBlank { it.ownerName },
                        address = address.ifBlank { it.address },
                        phone = phone.trim()
                    ).also { fp -> savedProfile = fp }
                } else it
            }
            state.copy(farms = updated, setupCompleted = true)
        }
        viewModelScope.launch(Dispatchers.IO) {
            settingsRepo.setSetupCompleted(true)
            savedProfile?.let { fp ->
                val json = JSONObject()
                    .put("id", fp.id)
                    .put("name", fp.name)
                    .put("address", fp.address)
                    .put("ownerName", fp.ownerName)
                    .put("createdAt", fp.createdAt)
                    .put("phone", fp.phone)
                db.documentDao().upsert(FarmDocumentEntity("FARM_${fp.id}", fp.id, "farms", json.toString(), FarmCalculators.todayDhaka()))
            }
        }
    }

    fun skipSetupWizard() {
        _uiState.update { it.copy(setupCompleted = true) }
        viewModelScope.launch { settingsRepo.setSetupCompleted(true) }
    }

    fun openAnimalProfile(animalId: String?) {
        _uiState.update { it.copy(selectedProfileAnimalId = animalId, animalAiAnswer = "") }
    }

    fun clearToast() { _uiState.update { it.copy(toastMessage = "") } }

    fun showToast(message: String) {
        _uiState.update { it.copy(toastMessage = message) }
    }

    fun setScannedInventoryBarcode(code: String) {
        _uiState.update { it.copy(scannedInventoryBarcode = code.trim()) }
    }

    fun refreshWeather() {
        _uiState.update { it.copy(weatherLoading = true) }
        viewModelScope.launch {
            val res = AiAssistant.fetchLiveWeather(getApplication())
            _uiState.update { state ->
                state.copy(weatherLoading = false, weather = res.getOrNull() ?: state.weather)
            }
        }
    }

    // ============ MANDATORY MASTER PIN GATE ============
    fun requestProtectedAction(
        kind: ProtectedMutationKind,
        label: String,
        isDestructive: Boolean = false,
        onAuthorized: (ProtectedMutationToken) -> Unit
    ) {
        refreshPinState()
        pendingRequest = PendingPinRequest(kind, label, isDestructive, onAuthorized)
        val configured = _uiState.value.pinConfigured
        _uiState.update {
            it.copy(
                pinModalMode = if (configured) PinModalMode.VERIFY else PinModalMode.CREATE,
                pinModalActionLabel = label,
                pinModalDestructive = isDestructive,
                pinErrorMsg = ""
            )
        }
    }

    fun openCreateOrRecoverPinModal(mode: PinModalMode, label: String = "") {
        refreshPinState()
        pendingRequest = null
        _uiState.update {
            it.copy(
                pinModalMode = mode,
                pinModalActionLabel = label,
                pinModalDestructive = false,
                pinErrorMsg = ""
            )
        }
    }

    fun dismissPinModal() {
        pendingRequest = null
        _uiState.update {
            it.copy(pinModalMode = PinModalMode.NONE, pinErrorMsg = "", generatedBackupCode = "")
        }
    }

    fun submitCreateMasterPin(pin: String, question: String, answer: String) {
        val res = FarmSecurity.createMasterPin(getApplication(), pin, question, answer)
        res.onSuccess { backupCode ->
            refreshPinState()
            recordAudit("PIN_CREATED", "security", "pin_vault", "Master Security PIN created (${pin.length} digits)", pinVerified = true)
            _uiState.update {
                it.copy(
                    pinModalMode = PinModalMode.RECOVERY_SAVED,
                    generatedBackupCode = backupCode,
                    pinErrorMsg = ""
                )
            }
        }.onFailure { err ->
            _uiState.update { it.copy(pinErrorMsg = err.message ?: "Failed to create PIN") }
        }
    }

    fun acknowledgeRecoveryCodeSaved() {
        val pending = pendingRequest
        _uiState.update {
            it.copy(
                generatedBackupCode = "",
                pinModalMode = if (pending != null) PinModalMode.VERIFY else PinModalMode.NONE,
                pinErrorMsg = ""
            )
        }
    }

    fun submitVerifyMasterPin(pin: String) {
        val pending = pendingRequest
        val kind = pending?.kind ?: ProtectedMutationKind.EDIT
        when (val res = FarmSecurity.verifyMasterPin(getApplication(), pin, kind)) {
            is PinVerifyResult.Success -> {
                pendingRequest = null
                _uiState.update {
                    it.copy(pinModalMode = PinModalMode.NONE, pinErrorMsg = "", pinLockoutRemainingSec = 0L)
                }
                pending?.onAuthorized?.invoke(res.token)
            }
            is PinVerifyResult.Invalid -> {
                _uiState.update {
                    it.copy(pinErrorMsg = "Wrong PIN (${res.remainingBeforeLock} attempts left)")
                }
            }
            is PinVerifyResult.LockedOut -> {
                _uiState.update {
                    it.copy(
                        pinLockoutRemainingSec = res.remainingSeconds,
                        pinErrorMsg = "Too many attempts. Wait ${res.remainingSeconds}s"
                    )
                }
            }
            PinVerifyResult.NotConfigured -> {
                _uiState.update { it.copy(pinModalMode = PinModalMode.CREATE) }
            }
        }
    }

    fun submitRecoverMasterPin(credential: String, newPin: String) {
        val res = FarmSecurity.recoverAndResetPin(getApplication(), credential, newPin)
        res.onSuccess { freshBackup ->
            refreshPinState()
            recordAudit("PIN_RECOVERED", "security", "pin_vault", "Master PIN reset using recovery credential", pinVerified = true)
            _uiState.update {
                it.copy(
                    pinModalMode = PinModalMode.RECOVERY_SAVED,
                    generatedBackupCode = freshBackup,
                    pinErrorMsg = "",
                    pinLockoutRemainingSec = 0L
                )
            }
        }.onFailure { err ->
            _uiState.update { it.copy(pinErrorMsg = err.message ?: "Recovery failed") }
        }
    }

    fun changeMasterPinDirect(currentPin: String, newPin: String): Result<Unit> {
        val res = FarmSecurity.changeMasterPin(getApplication(), currentPin, newPin)
        res.onSuccess {
            refreshPinState()
            recordAudit("PIN_CHANGED", "security", "pin_vault", "Master Security PIN changed", pinVerified = true)
        }
        return res
    }

    private fun recordAudit(
        action: String,
        targetCollection: String,
        targetId: String,
        summary: String,
        animalId: String = "",
        animalName: String = "",
        oldValue: String = "",
        newValue: String = "",
        pinVerified: Boolean = true
    ) {
        val entry = AuditLogEntry(
            id = "AUD-${UUID.randomUUID().toString().take(8).uppercase()}",
            timestamp = FarmCalculators.nowDhakaIso(),
            role = _uiState.value.activeRole,
            action = action,
            targetCollection = targetCollection,
            targetId = targetId,
            summary = summary,
            animalId = animalId,
            animalName = animalName,
            oldValue = oldValue,
            newValue = newValue,
            pinVerified = pinVerified
        )
        viewModelScope.launch(Dispatchers.IO) {
            val json = JSONObject()
                .put("id", entry.id)
                .put("timestamp", entry.timestamp)
                .put("role", entry.role.name)
                .put("action", entry.action)
                .put("targetCollection", entry.targetCollection)
                .put("targetId", entry.targetId)
                .put("summary", entry.summary)
                .put("animalId", entry.animalId)
                .put("animalName", entry.animalName)
                .put("oldValue", entry.oldValue)
                .put("newValue", entry.newValue)
                .put("pinVerified", entry.pinVerified)
            db.documentDao().upsert(FarmDocumentEntity(entry.id, _uiState.value.activeFarmId, "auditLogs", json.toString(), entry.timestamp))
            _uiState.update { it.copy(auditLogs = (listOf(entry) + it.auditLogs).take(300)) }
        }
    }

    // ============ CREATE / ADD (FREE - NO PIN REQUIRED) ============
    fun peekNextAnimalId(speciesId: String): String =
        AnimalIdentityGenerator.peekNextId(speciesId, _uiState.value.animals, _uiState.value.animalIdCounters)

    fun addAnimal(
        name: String,
        speciesId: String,
        breed: String,
        gender: String = "female",
        color: String = "",
        dob: String = "",
        birthWeightKg: Double = 0.0,
        weightKg: Double,
        price: Double,
        estimatedValue: Double = price,
        location: String = "Main Shed",
        notes: String = "",
        openProfileAfterSave: Boolean = true,
        acquisitionSource: String = "birth",
        purchaseDate: String = "",
        motherId: String = "",
        fatherId: String = "",
        previousVaccinationSummary: String = "",
        startQuarantine: Boolean = false
    ) {
        val farmId = _uiState.value.activeFarmId
        val settings = _uiState.value.reminderSettings
        val today = SmartReminderEngine.todayIso(settings.timezoneId)
        val effPurchaseDate = if (acquisitionSource == "purchase") purchaseDate.ifBlank { today } else purchaseDate
        val shouldQuarantine = startQuarantine || acquisitionSource == "purchase"
        val identity = AnimalIdentityGenerator.generateNext(
            speciesId,
            _uiState.value.animals,
            _uiState.value.animalIdCounters
        )
        val rec = AnimalRecord(
            id = identity.permanentId,
            farmId = farmId,
            speciesId = speciesId,
            breed = breed,
            name = name.ifBlank { identity.permanentId },
            gender = gender,
            color = color,
            dob = dob,
            birthWeightKg = birthWeightKg,
            currentWeightKg = weightKg,
            purchaseDate = effPurchaseDate,
            purchasePrice = price,
            estimatedMarketValue = estimatedValue,
            motherId = motherId,
            fatherId = fatherId,
            owner = _uiState.value.farms.firstOrNull { it.id == farmId }?.ownerName ?: "Tushar",
            location = if (shouldQuarantine && location == "Shed A") "Quarantine Shed" else location.ifBlank { "Main Shed" },
            status = if (shouldQuarantine) "quarantine" else "active",
            notes = notes,
            uuid = identity.uuid,
            archived = false,
            acquisitionSource = acquisitionSource
        )
        viewModelScope.launch(Dispatchers.IO) {
            var newWeight: WeightEntry? = null
            var newFinance: FinanceTx? = null
            var newQuarantine: QuarantineRecordEntity? = null
            val generatedReminders = mutableListOf<ReminderItemEntity>()

            db.withTransaction {
                upsertAnimalToRoom(rec)
                upsertCountersToRoom(farmId, identity.updatedCounters)
                if (rec.currentWeightKg > 0.0) {
                    val w = WeightEntry("WT-${UUID.randomUUID().toString().take(8)}", farmId, rec.id, today, rec.currentWeightKg, "Initial")
                    upsertWeightToRoom(w)
                    newWeight = w
                }
                if (rec.purchasePrice > 0.0) {
                    val tx = FinanceTx(
                        id = "FIN-${UUID.randomUUID().toString().take(8)}",
                        farmId = farmId,
                        kind = "expense",
                        category = "animals",
                        description = "Animal Purchase (${rec.id})",
                        amount = rec.purchasePrice,
                        paidAmount = rec.purchasePrice,
                        date = today,
                        party = "",
                        animalId = rec.id,
                        refId = rec.id
                    )
                    upsertFinanceToRoom(tx)
                    newFinance = tx
                }

                val remDao = db.smartReminderDao()
                if (shouldQuarantine) {
                    val qDays = settings.quarantineDefaultDays
                    val arrDate = effPurchaseDate.ifBlank { today }
                    val targetEnd = SmartReminderEngine.addDays(arrDate, qDays).ifBlank { arrDate }
                    val qRec = QuarantineRecordEntity(
                        id = "QRN-${UUID.randomUUID().toString().take(8).uppercase()}",
                        farmId = farmId,
                        animalId = rec.id,
                        arrivalDate = arrDate,
                        quarantineDays = qDays,
                        targetEndDate = targetEnd,
                        status = "ACTIVE",
                        previousVaccinationSummary = previousVaccinationSummary,
                        vetExaminationNotes = "",
                        vetClearedBy = "",
                        clearedDate = "",
                        generatedPlanSummary = SmartReminderEngine.buildQuarantinePlanSummary(rec.speciesId, previousVaccinationSummary, qDays)
                    )
                    remDao.insertQuarantineIgnore(qRec)
                    newQuarantine = qRec

                    val qRem = ReminderItemEntity(
                        id = "REM-${UUID.randomUUID().toString().take(8).uppercase()}",
                        farmId = farmId,
                        groupKey = SmartReminderEngine.buildGroupKey(ReminderCategory.QUARANTINE, "QRN_EXAM", targetEnd, 1),
                        category = ReminderCategory.QUARANTINE.name,
                        titleBn = "কোয়ারেন্টাইন পরীক্ষা ও ভেট ক্লিয়ারেন্স ($qDays দিন)",
                        titleEn = "Quarantine Observation & Vet Clearance (${qDays}d)",
                        vaccineId = "QRN_EXAM",
                        doseNumber = 1,
                        animalId = rec.id,
                        speciesId = rec.speciesId,
                        originalDueDate = targetEnd,
                        activeDueDate = targetEnd,
                        startNotifyDate = arrDate,
                        status = if (targetEnd <= today) ReminderStatus.DUE_TODAY.name else ReminderStatus.PENDING.name,
                        snoozedUntilDate = "",
                        priority = "high",
                        scheduleVersion = 1,
                        requiresVetVerification = true,
                        completedAt = "",
                        lastNotifiedDate = "",
                        notes = qRec.generatedPlanSummary
                    )
                    remDao.insertIgnore(qRem)
                    generatedReminders.add(qRem)
                }

                val autoVaccines = SmartReminderEngine.reconcileDailyReminders(
                    SmartReminderEngine.generateAnimalScheduleReminders(
                        farmId = farmId,
                        animal = rec,
                        allAnimals = _uiState.value.animals + rec,
                        existingVaccinations = _uiState.value.vaccinationRecords,
                        existingReminders = _uiState.value.reminderItems + generatedReminders,
                        leadDays = settings.leadDays,
                        todayIso = today
                    ),
                    today
                )
                autoVaccines.forEach { remDao.insertIgnore(it) }
                generatedReminders.addAll(autoVaccines)
            }

            val vacCount = generatedReminders.count { it.category == ReminderCategory.VACCINATION.name }
            val toastNote = if (vacCount > 0) {
                "${rec.name} (${rec.id}) · ${vacCount}টি টিকার রিমাইন্ডার সেট হয়েছে"
            } else {
                "${rec.name} (${rec.id})"
            }
            _uiState.update { st ->
                st.copy(
                    animals = st.animals + rec,
                    animalIdCounters = identity.updatedCounters,
                    weights = if (newWeight != null) st.weights + newWeight!! else st.weights,
                    finance = if (newFinance != null) st.finance + newFinance!! else st.finance,
                    quarantineRecords = if (newQuarantine != null) listOf(newQuarantine!!) + st.quarantineRecords else st.quarantineRecords,
                    reminderItems = st.reminderItems + generatedReminders,
                    selectedProfileAnimalId = if (openProfileAfterSave) rec.id else st.selectedProfileAnimalId,
                    toastMessage = toastNote
                )
            }
            if (generatedReminders.isNotEmpty() && _uiState.value.reminderSettings.offlineRemindersEnabled) {
                ReminderWorkScheduler.triggerImmediateCheck(getApplication())
            }
        }
    }

    fun addAnimalHealth(
        animalId: String,
        diseaseOrTitle: String,
        symptoms: String,
        medicineName: String,
        dose: String,
        vetName: String,
        cost: Double,
        recordType: String = "treatment",
        temperatureC: Double? = null
    ) {
        val farmId = _uiState.value.activeFarmId
        val today = FarmCalculators.todayDhaka()
        val rec = HealthRecord(
            id = "HLT-${UUID.randomUUID().toString().take(8)}",
            farmId = farmId,
            animalId = animalId,
            diseaseName = diseaseOrTitle,
            symptoms = symptoms,
            startDate = today,
            medicineName = medicineName,
            dose = dose,
            vetName = vetName,
            cost = cost,
            recoveryDate = "",
            quarantine = false,
            followUpDate = "",
            isEmergency = false,
            recordType = recordType,
            temperatureC = temperatureC
        )
        viewModelScope.launch(Dispatchers.IO) {
            val json = JSONObject()
                .put("id", rec.id).put("animalId", rec.animalId).put("diseaseName", rec.diseaseName)
                .put("symptoms", rec.symptoms).put("startDate", rec.startDate).put("medicineName", rec.medicineName)
                .put("dose", rec.dose).put("vetName", rec.vetName).put("cost", rec.cost)
                .put("recordType", rec.recordType)
            if (temperatureC != null) json.put("temperatureC", temperatureC)
            db.documentDao().upsert(FarmDocumentEntity(rec.id, farmId, "health", json.toString(), today))
            _uiState.update { it.copy(health = it.health + rec) }
        }
    }

    fun addAnimalWeight(animalId: String, weightKg: Double, note: String = "") {
        val farmId = _uiState.value.activeFarmId
        val today = FarmCalculators.todayDhaka()
        val entry = WeightEntry("WT-${UUID.randomUUID().toString().take(8)}", farmId, animalId, today, weightKg, note)
        viewModelScope.launch(Dispatchers.IO) {
            upsertWeightToRoom(entry)
            val animal = _uiState.value.animals.firstOrNull { it.id == animalId }
            if (animal != null) {
                val updated = animal.copy(currentWeightKg = weightKg)
                upsertAnimalToRoom(updated)
                _uiState.update { st ->
                    st.copy(
                        weights = st.weights + entry,
                        animals = st.animals.map { if (it.id == animalId) updated else it }
                    )
                }
            } else {
                _uiState.update { it.copy(weights = it.weights + entry) }
            }
        }
    }

    fun addAnimalFeed(animalId: String, feedName: String, quantityKg: Double, cost: Double) {
        val farmId = _uiState.value.activeFarmId
        val today = FarmCalculators.todayDhaka()
        val entry = FeedEntry("FD-${UUID.randomUUID().toString().take(8)}", farmId, animalId, today, feedName, quantityKg, cost)
        viewModelScope.launch(Dispatchers.IO) {
            val json = JSONObject()
                .put("id", entry.id).put("animalId", entry.animalId).put("date", entry.date)
                .put("feedName", entry.feedName).put("quantityKg", entry.quantityKg).put("cost", entry.cost)
            db.documentDao().upsert(FarmDocumentEntity(entry.id, farmId, "feedLogs", json.toString(), today))
            _uiState.update { it.copy(feedLogs = it.feedLogs + entry) }
        }
    }

    fun addAnimalVaccination(
        animalId: String,
        vaccineName: String,
        nextDueDate: String,
        dose: String,
        vetName: String,
        cost: Double,
        vaccineId: String = "",
        brandName: String = "",
        batchNumber: String = "",
        doseNumber: Int = 1,
        administeredDate: String = "",
        notes: String = ""
    ) {
        val farmId = _uiState.value.activeFarmId
        val settings = _uiState.value.reminderSettings
        val today = SmartReminderEngine.todayIso(settings.timezoneId)
        val adminDate = administeredDate.ifBlank { today }
        val animal = _uiState.value.animals.firstOrNull { it.id == animalId }
        val resolvedVacId = vaccineId.ifBlank {
            DefaultVaccinationCatalog.schedules.firstOrNull {
                it.vaccineNameEn.equals(vaccineName, ignoreCase = true) ||
                    it.vaccineNameBn.equals(vaccineName, ignoreCase = true)
            }?.vaccineId ?: vaccineName.uppercase().replace(Regex("[^A-Z0-9]+"), "_").take(16)
        }
        val legacyRec = VaccinationRecord("VAC-${UUID.randomUUID().toString().take(8)}", farmId, animalId, vaccineName, adminDate, nextDueDate, dose, vetName, cost, notes)
        val entityRec = VaccinationRecordEntity(
            id = legacyRec.id,
            farmId = farmId,
            animalId = animalId,
            vaccineId = resolvedVacId,
            vaccineName = vaccineName,
            brandName = brandName,
            batchNumber = batchNumber,
            doseNumber = doseNumber.coerceAtLeast(1),
            administeredDate = adminDate,
            nextDueDate = nextDueDate,
            vetName = vetName,
            cost = cost,
            scheduleVersion = 1,
            vetVerified = true,
            notes = notes
        )

        viewModelScope.launch(Dispatchers.IO) {
            val insertedId = db.smartReminderDao().insertVaccinationIgnore(entityRec)
            if (insertedId == -1L) {
                _uiState.update { it.copy(toastMessage = "Duplicate vaccination skipped ($animalId · $vaccineName)") }
                return@launch
            }
            val json = JSONObject()
                .put("id", legacyRec.id).put("animalId", legacyRec.animalId).put("vaccineName", legacyRec.vaccineName)
                .put("dateGiven", legacyRec.dateGiven).put("nextDueDate", legacyRec.nextDueDate)
                .put("dose", legacyRec.dose).put("vetName", legacyRec.vetName).put("cost", legacyRec.cost)
            db.documentDao().upsert(FarmDocumentEntity(legacyRec.id, farmId, "vaccinations", json.toString(), today))

            // Mark matching active reminders for this animal + vaccine completed
            val remDao = db.smartReminderDao()
            val curReminders = remDao.getAllReminders()
            val completedNowIso = FarmCalculators.nowDhakaIso()
            val updatedList = curReminders.map { r ->
                if (!SmartReminderEngine.isTerminalStatus(r.status) &&
                    r.animalId == animalId &&
                    (r.vaccineId == resolvedVacId || r.titleEn.contains(vaccineName, ignoreCase = true) || r.titleBn.contains(vaccineName, ignoreCase = true))
                ) {
                    r.copy(status = ReminderStatus.COMPLETED.name, completedAt = completedNowIso)
                } else r
            }.toMutableList()

            // Auto-schedule Booster / Revaccination
            if (animal != null) {
                val nextBooster = SmartReminderEngine.createNextBoosterOrRevaccinationReminder(
                    farmId = farmId,
                    animal = animal,
                    vaccineId = resolvedVacId,
                    vaccineName = vaccineName,
                    doseNumber = entityRec.doseNumber,
                    administeredDate = adminDate,
                    explicitNextDueDate = nextDueDate,
                    existingReminders = updatedList,
                    leadDays = settings.leadDays,
                    todayIso = today
                )
                if (nextBooster != null) {
                    remDao.insertIgnore(nextBooster)
                    updatedList.add(nextBooster)
                }
            }
            remDao.upsertAll(updatedList)
            if (cost > 0.0) {
                val tx = FinanceTx(
                    id = "FIN-${UUID.randomUUID().toString().take(8)}",
                    farmId = farmId,
                    kind = "expense",
                    category = "vaccine",
                    description = "Vaccine $vaccineName ($animalId)",
                    amount = cost,
                    paidAmount = cost,
                    date = adminDate,
                    party = vetName,
                    animalId = animalId,
                    refId = legacyRec.id
                )
                upsertFinanceToRoom(tx)
                _uiState.update { it.copy(finance = it.finance + tx) }
            }

            _uiState.update {
                it.copy(
                    vaccinations = it.vaccinations + legacyRec,
                    vaccinationRecords = listOf(entityRec) + it.vaccinationRecords,
                    reminderItems = updatedList,
                    toastMessage = "টিকা সংরক্ষিত ও পরবর্তী রিমাইন্ডার নির্ধারিত ($animalId)"
                )
            }
            if (_uiState.value.reminderSettings.offlineRemindersEnabled) {
                ReminderWorkScheduler.triggerImmediateCheck(getApplication())
            }
        }
    }

    fun addAnimalBreeding(animalId: String, partnerId: String, breedingDate: String, isPregnant: Boolean, notes: String) {
        val farmId = _uiState.value.activeFarmId
        val animal = _uiState.value.animals.firstOrNull { it.id == animalId }
        val sp = animal?.speciesId ?: "goat"
        val expected = FarmCalculators.calcExpectedDelivery(breedingDate, sp, _uiState.value.speciesCatalog)
        val damId = if (animal?.gender == "male") partnerId else animalId
        val sireId = if (animal?.gender == "male") animalId else partnerId
        val rec = BreedingRecord("BRD-${UUID.randomUUID().toString().take(8)}", farmId, sp, damId, sireId, "", breedingDate, expected, isPregnant, "Pending", 0, notes)
        viewModelScope.launch(Dispatchers.IO) {
            val json = JSONObject()
                .put("id", rec.id)
                .put("speciesId", rec.speciesId)
                .put("damId", rec.damId)
                .put("sireId", rec.sireId)
                .put("heatDate", rec.heatDate)
                .put("breedingDate", rec.breedingDate)
                .put("expectedDeliveryDate", rec.expectedDeliveryDate)
                .put("isPregnant", rec.isPregnant)
                .put("outcome", rec.outcome)
                .put("offspringCount", rec.offspringCount)
                .put("notes", rec.notes)
            db.documentDao().upsert(FarmDocumentEntity(rec.id, farmId, "breeding", json.toString(), breedingDate))
            _uiState.update { it.copy(breeding = it.breeding + rec) }
        }
    }

    fun addAnimalDocument(animalId: String, title: String, docType: String, notes: String) {
        val farmId = _uiState.value.activeFarmId
        val today = FarmCalculators.todayDhaka()
        val doc = AnimalDocument("DOC-${UUID.randomUUID().toString().take(8)}", farmId, animalId, title, docType, today, "", notes)
        viewModelScope.launch(Dispatchers.IO) {
            val json = JSONObject()
                .put("id", doc.id).put("animalId", doc.animalId).put("title", doc.title)
                .put("docType", doc.docType).put("date", doc.date).put("notes", doc.notes)
            db.documentDao().upsert(FarmDocumentEntity(doc.id, farmId, "documents", json.toString(), today))
            _uiState.update { it.copy(documents = it.documents + doc) }
        }
    }

    fun addAnimalReminder(animalId: String, title: String, dueDate: String) {
        val farmId = _uiState.value.activeFarmId
        val rem = AnimalReminder("REM-${UUID.randomUUID().toString().take(8)}", farmId, animalId, title, dueDate)
        viewModelScope.launch(Dispatchers.IO) {
            val json = JSONObject()
                .put("id", rem.id).put("animalId", rem.animalId).put("title", rem.title)
                .put("dueDate", rem.dueDate).put("priority", rem.priority).put("done", rem.done)
            db.documentDao().upsert(FarmDocumentEntity(rem.id, farmId, "reminders", json.toString(), dueDate))
            _uiState.update { it.copy(reminders = it.reminders + rem) }
        }
    }

    fun addFinanceTx(kind: String, category: String, amount: Double, note: String, animalId: String = "") {
        val farmId = _uiState.value.activeFarmId
        val tx = FinanceTx(
            id = "FIN-${UUID.randomUUID().toString().take(6).uppercase()}",
            farmId = farmId,
            kind = kind,
            category = category,
            description = note,
            amount = amount,
            paidAmount = amount,
            date = FarmCalculators.todayDhaka(),
            party = "",
            animalId = animalId
        )
        viewModelScope.launch(Dispatchers.IO) {
            upsertFinanceToRoom(tx)
            _uiState.update { it.copy(finance = it.finance + tx) }
        }
    }

    // ============ PIN-PROTECTED EDIT / UPDATE / DELETE ============
    fun requestEditAnimal(animalId: String, newName: String, newWeightKg: Double, newStatus: String, newEstimatedValue: Double, newLocation: String, newNotes: String) {
        val existing = _uiState.value.animals.firstOrNull { it.id == animalId } ?: return
        requestProtectedAction(
            kind = ProtectedMutationKind.EDIT,
            label = "Edit Animal: ${existing.name} (${existing.id})"
        ) { token ->
            if (!FarmSecurity.consumeProtectedToken(token.id, ProtectedMutationKind.EDIT)) return@requestProtectedAction
            val updated = existing.copy(
                name = newName.ifBlank { existing.name },
                currentWeightKg = newWeightKg,
                status = newStatus,
                estimatedMarketValue = newEstimatedValue,
                location = newLocation,
                notes = newNotes
            )
            viewModelScope.launch(Dispatchers.IO) {
                upsertAnimalToRoom(updated)
                _uiState.update { st ->
                    st.copy(animals = st.animals.map { if (it.id == animalId) updated else it })
                }
                recordAudit(
                    action = "EDIT_ANIMAL",
                    targetCollection = "animals",
                    targetId = animalId,
                    summary = "Updated animal ${updated.name}",
                    animalId = existing.id,
                    animalName = existing.name,
                    oldValue = "${existing.name} · ${existing.currentWeightKg}kg · ${existing.status}",
                    newValue = "${updated.name} · ${updated.currentWeightKg}kg · ${updated.status}",
                    pinVerified = true
                )
            }
        }
    }

    fun requestDeleteAnimal(animalId: String) {
        val existing = _uiState.value.animals.firstOrNull { it.id == animalId } ?: return
        requestProtectedAction(
            kind = ProtectedMutationKind.DELETE,
            label = "Delete Animal: ${existing.name} (${existing.id})",
            isDestructive = true
        ) { token ->
            if (!FarmSecurity.consumeProtectedToken(token.id, ProtectedMutationKind.DELETE)) return@requestProtectedAction
            viewModelScope.launch(Dispatchers.IO) {
                db.documentDao().deleteById(animalId)
                _uiState.update { st ->
                    st.copy(
                        animals = st.animals.filterNot { it.id == animalId },
                        selectedProfileAnimalId = if (st.selectedProfileAnimalId == animalId) null else st.selectedProfileAnimalId
                    )
                }
                recordAudit(
                    action = "DELETE_ANIMAL",
                    targetCollection = "animals",
                    targetId = animalId,
                    summary = "Deleted animal ${existing.name} (${existing.id})",
                    animalId = existing.id,
                    animalName = existing.name,
                    oldValue = existing.name,
                    newValue = "DELETED",
                    pinVerified = true
                )
            }
        }
    }

    fun requestDeleteFinanceTx(txId: String) {
        val existing = _uiState.value.finance.firstOrNull { it.id == txId } ?: return
        requestProtectedAction(
            kind = ProtectedMutationKind.DELETE,
            label = "Delete Finance Entry (${FarmCalculators.formatBDT(existing.amount)})",
            isDestructive = true
        ) { token ->
            if (!FarmSecurity.consumeProtectedToken(token.id, ProtectedMutationKind.DELETE)) return@requestProtectedAction
            viewModelScope.launch(Dispatchers.IO) {
                db.documentDao().deleteById(txId)
                _uiState.update { st -> st.copy(finance = st.finance.filterNot { it.id == txId }) }
                recordAudit(
                    action = "DELETE_FINANCE",
                    targetCollection = "finance",
                    targetId = txId,
                    summary = "Deleted ${existing.kind} ${existing.category} (${FarmCalculators.formatBDT(existing.amount)})",
                    animalId = existing.animalId,
                    oldValue = "${existing.category}: ${existing.amount}",
                    newValue = "DELETED",
                    pinVerified = true
                )
            }
        }
    }

    fun requestDeleteHealthRecord(recordId: String) {
        val existing = _uiState.value.health.firstOrNull { it.id == recordId } ?: return
        requestProtectedAction(
            kind = ProtectedMutationKind.DELETE,
            label = "Delete Health Record: ${existing.diseaseName}",
            isDestructive = true
        ) { token ->
            if (!FarmSecurity.consumeProtectedToken(token.id, ProtectedMutationKind.DELETE)) return@requestProtectedAction
            viewModelScope.launch(Dispatchers.IO) {
                db.documentDao().deleteById(recordId)
                _uiState.update { st -> st.copy(health = st.health.filterNot { it.id == recordId }) }
                recordAudit(
                    action = "DELETE_HEALTH",
                    targetCollection = "health",
                    targetId = recordId,
                    summary = "Deleted health entry ${existing.diseaseName}",
                    animalId = existing.animalId,
                    oldValue = existing.diseaseName,
                    newValue = "DELETED",
                    pinVerified = true
                )
            }
        }
    }

    fun requestFactoryReset() {
        requestProtectedAction(
            kind = ProtectedMutationKind.RESET,
            label = "Factory Reset All Farm Records",
            isDestructive = true
        ) { token ->
            if (!FarmSecurity.consumeProtectedToken(token.id, ProtectedMutationKind.RESET)) return@requestProtectedAction
            viewModelScope.launch(Dispatchers.IO) {
                db.documentDao().deleteAllExceptCountersAndFarms()
                db.smartReminderDao().resetAllReminderAndHealthData()
                _uiState.update {
                    it.copy(
                        animals = emptyList(),
                        health = emptyList(),
                        breeding = emptyList(),
                        finance = emptyList(),
                        weights = emptyList(),
                        feedLogs = emptyList(),
                        vaccinations = emptyList(),
                        documents = emptyList(),
                        reminders = emptyList(),
                        reminderItems = emptyList(),
                        vaccinationRecords = emptyList(),
                        quarantineRecords = emptyList(),
                        productionLogs = emptyList(),
                        inventory = emptyList(),
                        tasks = emptyList(),
                        selectedProfileAnimalId = null
                    )
                }
                recordAudit("FACTORY_RESET", "all", "farm", "All farm records wiped (PIN vault preserved)", pinVerified = true)
            }
        }
    }

    // ============ SMART REMINDER CENTER, QUARANTINE & FARM HUB ACTIONS ============
    fun markReminderGroupViewed(groupKey: String) {
        viewModelScope.launch(Dispatchers.IO) {
            val dao = db.smartReminderDao()
            val cur = dao.getAllReminders()
            val updated = cur.map { r ->
                if (r.groupKey == groupKey && (r.status == ReminderStatus.DUE_TODAY.name || r.status == ReminderStatus.PENDING.name)) {
                    r.copy(status = ReminderStatus.VIEWED.name)
                } else r
            }
            if (updated != cur) {
                dao.upsertAll(updated)
                _uiState.update { it.copy(reminderItems = updated) }
            }
        }
    }

    private suspend fun recordVaccinationFromReminder(
        target: ReminderItemEntity,
        today: String,
        nextDueDate: String,
        dao: SmartReminderDao
    ): Pair<VaccinationRecordEntity, VaccinationRecord>? {
        val isRealVaccine = target.category == ReminderCategory.VACCINATION.name &&
            target.animalId.isNotBlank() &&
            target.animalId != "FARM-ALL" &&
            target.vaccineId != "VET_CUSTOM_PLAN" &&
            target.vaccineId != "VET_VERIFY"
        if (!isRealVaccine) return null
        val vacId = target.vaccineId.ifBlank { target.titleEn.uppercase().replace(Regex("[^A-Z0-9]+"), "_").take(16) }
        val sch = DefaultVaccinationCatalog.findByVaccineId(vacId)
        val vacName = sch?.vaccineNameBn ?: target.titleBn
        val recId = "VAC-${UUID.randomUUID().toString().take(8).uppercase()}"
        val entity = VaccinationRecordEntity(
            id = recId,
            farmId = target.farmId,
            animalId = target.animalId,
            vaccineId = vacId,
            vaccineName = vacName,
            brandName = "",
            batchNumber = "",
            doseNumber = target.doseNumber.coerceAtLeast(1),
            administeredDate = today,
            nextDueDate = nextDueDate,
            vetName = "",
            cost = 0.0,
            scheduleVersion = target.scheduleVersion,
            vetVerified = !target.requiresVetVerification,
            notes = "রিমাইন্ডার চেকলিস্ট থেকে টিক দেওয়া হয়েছে (${target.originalDueDate})"
        )
        val inserted = dao.insertVaccinationIgnore(entity)
        if (inserted == -1L) return null
        val legacy = VaccinationRecord(
            id = recId,
            farmId = target.farmId,
            animalId = target.animalId,
            vaccineName = vacName,
            dateGiven = today,
            nextDueDate = nextDueDate,
            dose = "Dose #${entity.doseNumber}",
            vetName = "",
            cost = 0.0,
            notes = entity.notes
        )
        val json = JSONObject()
            .put("id", legacy.id).put("animalId", legacy.animalId).put("vaccineName", legacy.vaccineName)
            .put("dateGiven", legacy.dateGiven).put("nextDueDate", legacy.nextDueDate)
            .put("dose", legacy.dose).put("vetName", legacy.vetName).put("cost", legacy.cost)
        db.documentDao().upsert(FarmDocumentEntity(legacy.id, target.farmId, "vaccinations", json.toString(), today))
        return entity to legacy
    }

    fun completeReminderItem(reminderId: String) {
        val nowIso = FarmCalculators.nowDhakaIso()
        viewModelScope.launch(Dispatchers.IO) {
            val dao = db.smartReminderDao()
            val cur = dao.getAllReminders()
            val target = cur.firstOrNull { it.id == reminderId } ?: return@launch
            if (target.status == ReminderStatus.COMPLETED.name) return@launch
            val updatedItem = target.copy(status = ReminderStatus.COMPLETED.name, completedAt = nowIso)
            dao.upsertReminder(updatedItem)

            val settings = _uiState.value.reminderSettings
            val today = SmartReminderEngine.todayIso(settings.timezoneId)
            val animal = _uiState.value.animals.firstOrNull { it.id == target.animalId }
            val allAfter = cur.map { if (it.id == reminderId) updatedItem else it }.toMutableList()
            var boosterDue = ""

            if (target.category == ReminderCategory.VACCINATION.name &&
                animal != null &&
                target.vaccineId != "VET_CUSTOM_PLAN" &&
                DefaultVaccinationCatalog.findByVaccineId(target.vaccineId) != null
            ) {
                val booster = SmartReminderEngine.createNextBoosterOrRevaccinationReminder(
                    farmId = target.farmId,
                    animal = animal,
                    vaccineId = target.vaccineId,
                    vaccineName = target.titleBn,
                    doseNumber = target.doseNumber,
                    administeredDate = today,
                    explicitNextDueDate = "",
                    existingReminders = allAfter,
                    leadDays = settings.leadDays,
                    todayIso = today
                )
                if (booster != null) {
                    boosterDue = booster.originalDueDate
                    dao.insertIgnore(booster)
                    allAfter.add(booster)
                }
            }

            val loggedVac = recordVaccinationFromReminder(target, today, boosterDue, dao)
            val displayName = animal?.name?.takeIf { it.isNotBlank() } ?: target.animalId
            _uiState.update { st ->
                st.copy(
                    reminderItems = allAfter,
                    vaccinationRecords = if (loggedVac != null) listOf(loggedVac.first) + st.vaccinationRecords else st.vaccinationRecords,
                    vaccinations = if (loggedVac != null) listOf(loggedVac.second) + st.vaccinations else st.vaccinations,
                    toastMessage = "$displayName — সম্পন্ন হয়েছে ✓"
                )
            }
            recordAudit("REMINDER_COMPLETED", "reminders", target.id, "Completed ${target.titleEn} for $displayName (${target.animalId})", animalId = target.animalId, pinVerified = false)
        }
    }

    fun uncompleteReminderItem(reminderId: String) {
        viewModelScope.launch(Dispatchers.IO) {
            val dao = db.smartReminderDao()
            val cur = dao.getAllReminders()
            val target = cur.firstOrNull { it.id == reminderId } ?: return@launch
            if (target.status != ReminderStatus.COMPLETED.name) return@launch
            val today = SmartReminderEngine.todayIso(_uiState.value.reminderSettings.timezoneId)
            val reopened = SmartReminderEngine.reconcileDailyReminders(
                listOf(target.copy(status = ReminderStatus.PENDING.name, completedAt = "", lastNotifiedDate = "")),
                today
            ).first()
            dao.upsertReminder(reopened)
            val allAfter = cur.map { if (it.id == reminderId) reopened else it }
            val animal = _uiState.value.animals.firstOrNull { it.id == target.animalId }
            val displayName = animal?.name?.takeIf { it.isNotBlank() } ?: target.animalId
            _uiState.update { st ->
                st.copy(
                    reminderItems = allAfter,
                    toastMessage = "$displayName — আবার অপেক্ষমাণ করা হয়েছে"
                )
            }
            recordAudit("REMINDER_REOPENED", "reminders", target.id, "Reopened ${target.titleEn} for $displayName (${target.animalId})", animalId = target.animalId, pinVerified = false)
        }
    }

    fun completeReminderGroup(groupKey: String) {
        val nowIso = FarmCalculators.nowDhakaIso()
        viewModelScope.launch(Dispatchers.IO) {
            val dao = db.smartReminderDao()
            val cur = dao.getAllReminders()
            val activeInGroup = cur.filter { it.groupKey == groupKey && !SmartReminderEngine.isTerminalStatus(it.status) }
            if (activeInGroup.isEmpty()) return@launch

            val updatedAll = cur.map { r ->
                if (r.groupKey == groupKey && !SmartReminderEngine.isTerminalStatus(r.status)) {
                    r.copy(status = ReminderStatus.COMPLETED.name, completedAt = nowIso)
                } else r
            }.toMutableList()

            val settings = _uiState.value.reminderSettings
            val today = SmartReminderEngine.todayIso(settings.timezoneId)
            val addedEntities = mutableListOf<VaccinationRecordEntity>()
            val addedLegacy = mutableListOf<VaccinationRecord>()

            for (item in activeInGroup) {
                val animal = _uiState.value.animals.firstOrNull { it.id == item.animalId }
                var nextDue = ""
                if (item.category == ReminderCategory.VACCINATION.name &&
                    animal != null &&
                    item.vaccineId != "VET_CUSTOM_PLAN" &&
                    DefaultVaccinationCatalog.findByVaccineId(item.vaccineId) != null
                ) {
                    val nextRem = SmartReminderEngine.createNextBoosterOrRevaccinationReminder(
                        farmId = item.farmId,
                        animal = animal,
                        vaccineId = item.vaccineId,
                        vaccineName = item.titleBn,
                        doseNumber = item.doseNumber,
                        administeredDate = today,
                        explicitNextDueDate = "",
                        existingReminders = updatedAll,
                        leadDays = settings.leadDays,
                        todayIso = today
                    )
                    if (nextRem != null) {
                        nextDue = nextRem.originalDueDate
                        dao.insertIgnore(nextRem)
                        updatedAll.add(nextRem)
                    }
                }
                recordVaccinationFromReminder(item, today, nextDue, dao)?.let { (ent, leg) ->
                    addedEntities.add(ent)
                    addedLegacy.add(leg)
                }
            }
            dao.upsertAll(updatedAll)
            _uiState.update { st ->
                st.copy(
                    reminderItems = updatedAll,
                    vaccinationRecords = if (addedEntities.isNotEmpty()) addedEntities + st.vaccinationRecords else st.vaccinationRecords,
                    vaccinations = if (addedLegacy.isNotEmpty()) addedLegacy + st.vaccinations else st.vaccinations,
                    toastMessage = "${activeInGroup.size}টি কাজ একসাথে সম্পন্ন হয়েছে ✓"
                )
            }
        }
    }

    fun snoozeReminderGroup(groupKey: String, days: Int = 1) {
        val today = SmartReminderEngine.todayIso(_uiState.value.reminderSettings.timezoneId)
        val until = SmartReminderEngine.addDays(today, days.coerceAtLeast(1)).ifBlank { today }
        viewModelScope.launch(Dispatchers.IO) {
            val dao = db.smartReminderDao()
            val cur = dao.getAllReminders()
            val updated = cur.map { r ->
                if (r.groupKey == groupKey && !SmartReminderEngine.isTerminalStatus(r.status)) {
                    // Preserves originalDueDate strictly!
                    r.copy(status = ReminderStatus.SNOOZED.name, snoozedUntilDate = until)
                } else r
            }
            dao.upsertAll(updated)
            _uiState.update {
                it.copy(
                    reminderItems = updated,
                    toastMessage = "রিমাইন্ডার $until পর্যন্ত স্নুজ করা হয়েছে"
                )
            }
        }
    }

    fun rescheduleReminderGroup(groupKey: String, newDueDateIso: String) {
        if (newDueDateIso.isBlank()) return
        requestProtectedAction(
            kind = ProtectedMutationKind.EDIT,
            label = "Reschedule Reminder Group -> $newDueDateIso"
        ) { token ->
            if (!FarmSecurity.consumeProtectedToken(token.id, ProtectedMutationKind.EDIT)) return@requestProtectedAction
            viewModelScope.launch(Dispatchers.IO) {
                val dao = db.smartReminderDao()
                val settings = _uiState.value.reminderSettings
                val today = SmartReminderEngine.todayIso(settings.timezoneId)
                val cur = dao.getAllReminders()
                val updated = cur.map { r ->
                    if (r.groupKey == groupKey && !SmartReminderEngine.isTerminalStatus(r.status)) {
                        val cat = runCatching { ReminderCategory.valueOf(r.category) }.getOrDefault(ReminderCategory.CUSTOM)
                        val newGKey = SmartReminderEngine.buildGroupKey(cat, r.vaccineId, newDueDateIso, r.scheduleVersion)
                        r.copy(
                            activeDueDate = newDueDateIso,
                            groupKey = newGKey,
                            startNotifyDate = SmartReminderEngine.computeStartNotifyDate(newDueDateIso, settings.leadDays),
                            status = if (newDueDateIso < today) ReminderStatus.OVERDUE.name else if (newDueDateIso == today) ReminderStatus.DUE_TODAY.name else ReminderStatus.SCHEDULED.name,
                            snoozedUntilDate = ""
                        )
                    } else r
                }
                dao.upsertAll(updated)
                _uiState.update {
                    it.copy(
                        reminderItems = updated,
                        selectedReminderGroupKey = null,
                        toastMessage = "রিমাইন্ডার পুনঃনির্ধারিত হয়েছে ($newDueDateIso)"
                    )
                }
                if (_uiState.value.reminderSettings.offlineRemindersEnabled) {
                    ReminderWorkScheduler.triggerImmediateCheck(getApplication())
                }
                recordAudit("REMINDER_RESCHEDULED", "reminders", groupKey, "Authorized reschedule to $newDueDateIso", pinVerified = true)
            }
        }
    }

    fun cancelReminderGroup(groupKey: String) {
        requestProtectedAction(
            kind = ProtectedMutationKind.DELETE,
            label = "Cancel Reminder Group",
            isDestructive = true
        ) { token ->
            if (!FarmSecurity.consumeProtectedToken(token.id, ProtectedMutationKind.DELETE)) return@requestProtectedAction
            viewModelScope.launch(Dispatchers.IO) {
                val dao = db.smartReminderDao()
                val cur = dao.getAllReminders()
                val updated = cur.map { r ->
                    if (r.groupKey == groupKey && !SmartReminderEngine.isTerminalStatus(r.status)) {
                        r.copy(status = ReminderStatus.CANCELLED.name)
                    } else r
                }
                dao.upsertAll(updated)
                _uiState.update {
                    it.copy(
                        reminderItems = updated,
                        selectedReminderGroupKey = null,
                        toastMessage = "রিমাইন্ডার বাতিল করা হয়েছে"
                    )
                }
                recordAudit("REMINDER_CANCELLED", "reminders", groupKey, "Cancelled reminder group $groupKey", pinVerified = true)
            }
        }
    }

    fun addCustomReminder(
        category: ReminderCategory,
        animalId: String,
        titleBn: String,
        dueDateIso: String,
        priority: String = "medium",
        notes: String = ""
    ) {
        if (titleBn.isBlank() || dueDateIso.isBlank()) return
        val farmId = _uiState.value.activeFarmId
        val settings = _uiState.value.reminderSettings
        val today = SmartReminderEngine.todayIso(settings.timezoneId)
        val animal = _uiState.value.animals.firstOrNull { it.id == animalId }
        val codeId = titleBn.uppercase().replace(Regex("[^A-Z0-9]+"), "_").ifBlank { "CUSTOM" }.take(18)
        val item = ReminderItemEntity(
            id = "REM-${UUID.randomUUID().toString().take(8).uppercase()}",
            farmId = farmId,
            groupKey = SmartReminderEngine.buildGroupKey(category, codeId, dueDateIso, 1),
            category = category.name,
            titleBn = titleBn.trim(),
            titleEn = titleBn.trim(),
            vaccineId = codeId,
            doseNumber = 1,
            animalId = animalId.ifBlank { "FARM-ALL" },
            speciesId = animal?.speciesId ?: "other",
            originalDueDate = dueDateIso,
            activeDueDate = dueDateIso,
            startNotifyDate = SmartReminderEngine.computeStartNotifyDate(dueDateIso, settings.leadDays),
            status = when {
                dueDateIso < today -> ReminderStatus.OVERDUE.name
                dueDateIso == today -> ReminderStatus.DUE_TODAY.name
                else -> ReminderStatus.SCHEDULED.name
            },
            snoozedUntilDate = "",
            priority = priority,
            scheduleVersion = 1,
            requiresVetVerification = false,
            completedAt = "",
            lastNotifiedDate = "",
            notes = notes
        )
        viewModelScope.launch(Dispatchers.IO) {
            val rowId = db.smartReminderDao().insertIgnore(item)
            if (rowId != -1L) {
                _uiState.update {
                    it.copy(
                        reminderItems = listOf(item) + it.reminderItems,
                        toastMessage = "রিমাইন্ডার যোগ হয়েছে"
                    )
                }
                if (_uiState.value.reminderSettings.offlineRemindersEnabled) {
                    ReminderWorkScheduler.triggerImmediateCheck(getApplication())
                }
            }
        }
    }

    fun clearQuarantineAnimal(quarantineId: String, vetName: String, vetNotes: String) {
        val qRec = _uiState.value.quarantineRecords.firstOrNull { it.id == quarantineId } ?: return
        val today = SmartReminderEngine.todayIso(_uiState.value.reminderSettings.timezoneId)
        val updatedQ = qRec.copy(
            status = "CLEARED",
            vetClearedBy = vetName.ifBlank { "Veterinarian" },
            vetExaminationNotes = vetNotes,
            clearedDate = today
        )
        viewModelScope.launch(Dispatchers.IO) {
            db.smartReminderDao().upsertQuarantine(updatedQ)
            val animal = _uiState.value.animals.firstOrNull { it.id == qRec.animalId }
            val updatedAnimal = animal?.copy(status = "active")
            if (updatedAnimal != null) {
                upsertAnimalToRoom(updatedAnimal)
            }
            _uiState.update { st ->
                st.copy(
                    quarantineRecords = st.quarantineRecords.map { if (it.id == quarantineId) updatedQ else it },
                    animals = if (updatedAnimal != null) st.animals.map { if (it.id == updatedAnimal.id) updatedAnimal else it } else st.animals,
                    toastMessage = "${qRec.animalId} কোয়ারেন্টাইন থেকে মূল পালে স্থানান্তরিত ✓"
                )
            }
        }
    }

    fun updateReminderSettings(config: ReminderSettingsConfig) {
        viewModelScope.launch(Dispatchers.IO) {
            settingsRepo.updateReminderSettings(config)
            val dao = db.smartReminderDao()
            val todayIso = SmartReminderEngine.todayIso(config.timezoneId)
            val existing = dao.getAllReminders()
            val adjusted = SmartReminderEngine.reconcileDailyReminders(
                SmartReminderEngine.recalculateLeadWindow(existing, config.leadDays),
                todayIso
            )
            if (adjusted != existing) {
                dao.upsertAll(adjusted)
            }
            ReminderWorkScheduler.scheduleDailyWork(
                getApplication(),
                config.notificationHour,
                config.notificationMinute,
                config.timezoneId
            )
            if (config.offlineRemindersEnabled) {
                ReminderWorkScheduler.triggerImmediateCheck(getApplication())
            }
            _uiState.update {
                it.copy(
                    reminderSettings = config,
                    reminderItems = adjusted,
                    toastMessage = "রিমাইন্ডার সেটিংস সংরক্ষিত ✓"
                )
            }
        }
    }

    fun testBanglaVoice() {
        val bn = _uiState.value.language == AppLanguage.BN
        val ok = BanglaVoiceSpeaker.testVoice(getApplication(), bn)
        _uiState.update {
            it.copy(
                toastMessage = if (ok) {
                    if (bn) "বাংলা ভয়েস রিমাইন্ডার চালু হয়েছে" else "Voice reminder triggered"
                } else {
                    if (bn) "ভয়েস পাওয়া যায়নি; সাধারণ নোটিফিকেশন সক্রিয় আছে" else "TTS unavailable; standard notifications active"
                }
            )
        }
    }

    fun triggerReminderWorkerNow() {
        ReminderWorkScheduler.triggerImmediateCheck(getApplication(), forceNotifyNow = true)
        _uiState.update {
            it.copy(toastMessage = "দৈনিক রিমাইন্ডার চেক ও নোটিফিকেশন শিডিউল চলছে...")
        }
    }

    fun addCustomSpecies(nameBn: String, nameEn: String, isPoultry: Boolean, dailyFeedKg: Double, breedsCsv: String) {
        val cleanEn = nameEn.ifBlank { nameBn }.trim()
        val id = cleanEn.lowercase().replace(Regex("[^a-z0-9]+"), "_").ifBlank { "custom_${System.currentTimeMillis()}" }
        val breeds = breedsCsv.split(",").map { it.trim() }.filter { it.isNotBlank() }.ifEmpty { listOf("সাধারণ") }
        val def = SpeciesDefinition(
            id = id,
            nameBn = nameBn.ifBlank { cleanEn }.trim(),
            nameEn = cleanEn,
            category = if (isPoultry) SpeciesCategory.POULTRY else SpeciesCategory.LIVESTOCK,
            gestationOrIncubationDays = if (isPoultry) 28 else 150,
            dailyFeedKgPerAnimal = dailyFeedKg.coerceAtLeast(0.05),
            dailyFodderKgPerAnimal = if (isPoultry) 0.0 else 2.0,
            sqFtPerAnimal = if (isPoultry) 2.0 else 15.0,
            breeds = breeds,
            isCustom = true
        )
        viewModelScope.launch(Dispatchers.IO) {
            val json = JSONObject()
                .put("id", def.id)
                .put("nameBn", def.nameBn)
                .put("nameEn", def.nameEn)
                .put("category", def.category.name)
                .put("gestationOrIncubationDays", def.gestationOrIncubationDays)
                .put("dailyFeedKgPerAnimal", def.dailyFeedKgPerAnimal)
                .put("dailyFodderKgPerAnimal", def.dailyFodderKgPerAnimal)
                .put("sqFtPerAnimal", def.sqFtPerAnimal)
                .put("breeds", JSONArray(def.breeds))
            db.documentDao().upsert(FarmDocumentEntity("SP_${def.id}", _uiState.value.activeFarmId, "custom_species", json.toString(), FarmCalculators.todayDhaka()))
            _uiState.update { st ->
                st.copy(
                    speciesCatalog = st.speciesCatalog.filterNot { it.id == def.id } + def,
                    toastMessage = "নতুন প্রজাতি যোগ হয়েছে: ${def.nameBn}"
                )
            }
        }
    }

    fun addProductionEntry(animalId: String, type: String, morningQty: Double, eveningQty: Double, unit: String, soldBdt: Double, notes: String) {
        val farmId = _uiState.value.activeFarmId
        val today = SmartReminderEngine.todayIso(_uiState.value.reminderSettings.timezoneId)
        val entry = ProductionEntry("PRD-${UUID.randomUUID().toString().take(8)}", farmId, animalId, today, type, morningQty, eveningQty, unit, soldBdt, notes)
        viewModelScope.launch(Dispatchers.IO) {
            val json = JSONObject()
                .put("id", entry.id).put("animalId", entry.animalId).put("date", entry.date)
                .put("type", entry.type).put("morningQty", entry.morningQty).put("eveningQty", entry.eveningQty)
                .put("unit", entry.unit).put("soldAmountBdt", entry.soldAmountBdt).put("notes", entry.notes)
            db.documentDao().upsert(FarmDocumentEntity(entry.id, farmId, "production", json.toString(), today))
            if (soldBdt > 0.0) {
                addFinanceTx("income", if (type == "milk") "Milk Sale" else "Production Sale", soldBdt, "$type (${morningQty + eveningQty} $unit)", animalId)
            }
            _uiState.update { it.copy(productionLogs = listOf(entry) + it.productionLogs, toastMessage = "উৎপাদন রেকর্ড সংরক্ষিত") }
        }
    }

    fun addInventoryItem(
        category: String,
        name: String,
        quantity: Double,
        unit: String,
        minAlert: Double,
        unitCost: Double,
        expiryDate: String,
        barcode: String = ""
    ) {
        if (name.isBlank()) return
        val farmId = _uiState.value.activeFarmId
        val item = InventoryItem("INV-${UUID.randomUUID().toString().take(8)}", farmId, category, name.trim(), barcode.trim(), quantity, unit, minAlert, unitCost, expiryDate)
        viewModelScope.launch(Dispatchers.IO) {
            val json = JSONObject()
                .put("id", item.id).put("category", item.category).put("name", item.name)
                .put("barcode", item.barcode).put("quantity", item.quantity).put("unit", item.unit)
                .put("minAlertQty", item.minAlertQty).put("unitCost", item.unitCost).put("expiryDate", item.expiryDate)
            db.documentDao().upsert(FarmDocumentEntity(item.id, farmId, "inventory", json.toString(), FarmCalculators.todayDhaka()))
            _uiState.update {
                it.copy(
                    inventory = listOf(item) + it.inventory,
                    scannedInventoryBarcode = "",
                    toastMessage = "${item.name} স্টকে যোগ হয়েছে"
                )
            }
        }
    }

    fun addFarmTask(title: String, dueDate: String, priority: String) {
        if (title.isBlank()) return
        val farmId = _uiState.value.activeFarmId
        val task = FarmTask("TSK-${UUID.randomUUID().toString().take(8)}", farmId, title.trim(), dueDate, priority, false)
        viewModelScope.launch(Dispatchers.IO) {
            val json = JSONObject()
                .put("id", task.id).put("title", task.title).put("dueDate", task.dueDate)
                .put("priority", task.priority).put("done", task.done)
            db.documentDao().upsert(FarmDocumentEntity(task.id, farmId, "tasks", json.toString(), FarmCalculators.todayDhaka()))
            _uiState.update { it.copy(tasks = listOf(task) + it.tasks) }
        }
    }

    fun toggleFarmTask(taskId: String) {
        val existing = _uiState.value.tasks.firstOrNull { it.id == taskId } ?: return
        val updated = existing.copy(done = !existing.done)
        viewModelScope.launch(Dispatchers.IO) {
            val json = JSONObject()
                .put("id", updated.id).put("title", updated.title).put("dueDate", updated.dueDate)
                .put("priority", updated.priority).put("done", updated.done)
            db.documentDao().upsert(FarmDocumentEntity(updated.id, updated.farmId, "tasks", json.toString(), FarmCalculators.todayDhaka()))
            _uiState.update { st -> st.copy(tasks = st.tasks.map { if (it.id == taskId) updated else it }) }
        }
    }

    fun buildVaccinationReportCsv(animalIdFilter: String? = null): String {
        val st = _uiState.value
        val recs = st.vaccinationRecords.filter {
            it.farmId == st.activeFarmId && (animalIdFilter == null || it.animalId == animalIdFilter)
        }
        val sb = StringBuilder("AnimalID,Vaccine,Brand,Batch,DoseNo,AdministeredDate,NextDueDate,Vet,CostBDT\n")
        for (r in recs) {
            sb.append("${r.animalId},\"${r.vaccineName}\",\"${r.brandName}\",\"${r.batchNumber}\",${r.doseNumber},${r.administeredDate},${r.nextDueDate},\"${r.vetName}\",${r.cost}\n")
        }
        return sb.toString()
    }

    fun buildSanitizedExportJson(): String {
        val st = _uiState.value
        val root = JSONObject()
            .put("exportedAt", FarmCalculators.nowDhakaIso())
            .put("animalCount", st.animals.size)
            .put("animals", JSONArray().apply {
                st.animals.forEach { a ->
                    put(
                        JSONObject()
                            .put("id", a.id)
                            .put("uuid", a.uuid)
                            .put("name", a.name)
                            .put("speciesId", a.speciesId)
                            .put("breed", a.breed)
                            .put("gender", a.gender)
                            .put("dob", a.dob)
                            .put("currentWeightKg", a.currentWeightKg)
                            .put("purchasePrice", a.purchasePrice)
                            .put("estimatedMarketValue", a.estimatedMarketValue)
                            .put("status", a.status)
                    )
                }
            })
            .put("vaccinationCount", st.vaccinationRecords.size)
            .put("reminderCount", st.reminderItems.size)
            .put("financeCount", st.finance.size)
        return FarmSecurity.sanitizeSnapshotJsonForExport(root).toString(2)
    }

    fun restoreFromSanitizedBackupJson(rawJson: String) {
        requestProtectedAction(
            kind = ProtectedMutationKind.SETTINGS_CHANGE,
            label = "Restore Backup JSON"
        ) { token ->
            if (!FarmSecurity.consumeProtectedToken(token.id, ProtectedMutationKind.SETTINGS_CHANGE)) return@requestProtectedAction
            viewModelScope.launch(Dispatchers.IO) {
                runCatching {
                    val obj = JSONObject(rawJson)
                    val arr = obj.optJSONArray("animals") ?: JSONArray()
                    val farmId = _uiState.value.activeFarmId
                    val restored = mutableListOf<AnimalRecord>()
                    for (i in 0 until arr.length()) {
                        val aObj = arr.getJSONObject(i)
                        val id = aObj.getString("id")
                        if (_uiState.value.animals.none { it.id == id }) {
                            val rec = AnimalRecord(
                                id = id,
                                farmId = farmId,
                                speciesId = aObj.optString("speciesId", "goat"),
                                breed = aObj.optString("breed", ""),
                                name = aObj.optString("name", id),
                                gender = aObj.optString("gender", "female"),
                                color = "",
                                dob = aObj.optString("dob", ""),
                                birthWeightKg = 0.0,
                                currentWeightKg = aObj.optDouble("currentWeightKg", 0.0),
                                purchaseDate = "",
                                purchasePrice = aObj.optDouble("purchasePrice", 0.0),
                                estimatedMarketValue = aObj.optDouble("estimatedMarketValue", 0.0),
                                motherId = "",
                                fatherId = "",
                                owner = "Tushar",
                                location = "Main Shed",
                                status = aObj.optString("status", "active"),
                                notes = "Restored from backup",
                                uuid = aObj.optString("uuid", UUID.randomUUID().toString())
                            )
                            upsertAnimalToRoom(rec)
                            restored.add(rec)
                        }
                    }
                    if (restored.isNotEmpty()) {
                        _uiState.update { st ->
                            st.copy(
                                animals = st.animals + restored,
                                toastMessage = "${restored.size}টি পশু ব্যাকআপ থেকে রিস্টোর হয়েছে ✓"
                            )
                        }
                    } else {
                        _uiState.update { it.copy(toastMessage = "নতুন কোনো পশু রিস্টোর করার জন্য পাওয়া যায়নি") }
                    }
                }.onFailure { err ->
                    _uiState.update { it.copy(toastMessage = "ব্যাকআপ ফরম্যাট ত্রুটি: ${err.message}") }
                }
            }
        }
    }

    // ============ ROOM HELPERS ============
    private suspend fun upsertAnimalToRoom(rec: AnimalRecord) {
        val json = JSONObject()
            .put("id", rec.id)
            .put("uuid", rec.uuid)
            .put("speciesId", rec.speciesId)
            .put("breed", rec.breed)
            .put("name", rec.name)
            .put("gender", rec.gender)
            .put("color", rec.color)
            .put("dob", rec.dob)
            .put("birthWeightKg", rec.birthWeightKg)
            .put("currentWeightKg", rec.currentWeightKg)
            .put("heightCm", rec.heightCm)
            .put("purchaseDate", rec.purchaseDate)
            .put("purchasePrice", rec.purchasePrice)
            .put("estimatedMarketValue", rec.estimatedMarketValue)
            .put("sellerInfo", rec.sellerInfo)
            .put("motherId", rec.motherId)
            .put("fatherId", rec.fatherId)
            .put("owner", rec.owner)
            .put("location", rec.location)
            .put("status", rec.status)
            .put("notes", rec.notes)
            .put("archived", rec.archived)
            .put("acquisitionSource", rec.acquisitionSource)
        db.documentDao().upsert(FarmDocumentEntity(rec.id, rec.farmId, "animals", json.toString(), FarmCalculators.todayDhaka()))
    }

    private suspend fun upsertCountersToRoom(farmId: String, counters: Map<String, Int>) {
        val obj = JSONObject()
        counters.forEach { (k, v) -> obj.put(k, v) }
        db.documentDao().upsert(FarmDocumentEntity("ANIMAL_COUNTERS", farmId, "counters", obj.toString(), FarmCalculators.todayDhaka()))
    }

    private suspend fun upsertWeightToRoom(w: WeightEntry) {
        val json = JSONObject()
            .put("id", w.id).put("animalId", w.animalId).put("date", w.date)
            .put("weightKg", w.weightKg).put("note", w.note)
        db.documentDao().upsert(FarmDocumentEntity(w.id, w.farmId, "weights", json.toString(), w.date))
    }

    private suspend fun upsertFinanceToRoom(tx: FinanceTx) {
        val json = JSONObject()
            .put("id", tx.id).put("kind", tx.kind).put("category", tx.category)
            .put("description", tx.description).put("amount", tx.amount).put("paidAmount", tx.paidAmount)
            .put("date", tx.date).put("animalId", tx.animalId).put("refId", tx.refId)
        db.documentDao().upsert(FarmDocumentEntity(tx.id, tx.farmId, "finance", json.toString(), tx.date))
    }

    // ============ AI & SECRETS ============
    fun saveDeviceSecret(secretKey: String, value: String) {
        requestProtectedAction(ProtectedMutationKind.SETTINGS_CHANGE, "Save API Key: $secretKey") { token ->
            if (!FarmSecurity.consumeProtectedToken(token.id, ProtectedMutationKind.SETTINGS_CHANGE)) return@requestProtectedAction
            FarmSecurity.saveSecret(getApplication(), secretKey, value.trim())
            refreshSecretFlags()
            recordAudit("API_KEY_SAVED", "security", secretKey, "Updated API credential $secretKey", pinVerified = true)
        }
    }

    fun removeDeviceSecret(secretKey: String) {
        requestProtectedAction(ProtectedMutationKind.SETTINGS_CHANGE, "Remove API Key: $secretKey", isDestructive = true) { token ->
            if (!FarmSecurity.consumeProtectedToken(token.id, ProtectedMutationKind.SETTINGS_CHANGE)) return@requestProtectedAction
            FarmSecurity.saveSecret(getApplication(), secretKey, "")
            refreshSecretFlags()
            recordAudit("API_KEY_REMOVED", "security", secretKey, "Removed API credential $secretKey", pinVerified = true)
        }
    }

    fun saveDeviceAiKey(provider: String, key: String) {
        val secretKey = if (provider == "grok") "xai_api_key" else "gemini_api_key"
        saveDeviceSecret(secretKey, key)
    }

    fun setAiModel(provider: String, model: String) {
        _uiState.update { it.copy(aiProvider = provider, aiModel = model) }
        viewModelScope.launch { settingsRepo.setAiSelection(provider, model) }
    }

    fun testApiConnection(provider: String, model: String = "") {
        _uiState.update { it.copy(apiTestingProvider = provider, apiTestStatus = "Testing $provider...") }
        viewModelScope.launch {
            val res = AiAssistant.testConnection(getApplication(), provider, model)
            _uiState.update {
                it.copy(
                    apiTestingProvider = null,
                    apiTestStatus = res.getOrElse { err -> "Failed ($provider): ${err.message ?: "Error"}" }
                )
            }
        }
    }

    fun askAi(provider: String, model: String, prompt: String) {
        if (prompt.isBlank()) return
        val snapshot = _uiState.value
        _uiState.update { it.copy(aiLoading = true, aiProvider = provider, aiModel = model) }
        viewModelScope.launch {
            val result = AiAssistant.ask(getApplication(), provider, model, prompt, snapshot.language, snapshot)
            _uiState.update {
                it.copy(aiLoading = false, aiAnswer = result.getOrElse { err -> "Error: ${err.message}" })
            }
        }
    }

    fun analyzeAnimalProfile(animalId: String) {
        val st = _uiState.value
        val animal = st.animals.firstOrNull { it.id == animalId } ?: return
        val pnl = FarmCalculators.calcAnimalFinancialBreakdown(animal, st.finance, st.health, st.vaccinations, st.feedLogs)
        val bn = st.language == AppLanguage.BN
        val aVacs = st.vaccinationRecords.filter { it.animalId == animal.id }
        val pendingVac = st.reminderItems.filter { it.animalId == animal.id && !SmartReminderEngine.isTerminalStatus(it.status) }
        val offlineSummary = if (bn) {
            "অফলাইন প্রোফাইল মূল্যায়ন (${animal.name} · ${animal.id}):\n" +
                "• বর্তমান অবস্থা: ${animal.status}, ওজন: ${animal.currentWeightKg} কেজি\n" +
                "• সম্পন্ন টিকা: ${aVacs.size}টি | বাকি/আসন্ন রিমাইন্ডার: ${pendingVac.size}টি\n" +
                "• মোট ব্যয়: ${FarmCalculators.formatBDT(pnl.totalExpense)}, মোট আয়: ${FarmCalculators.formatBDT(pnl.totalIncome)}, নিট লাভ: ${FarmCalculators.formatBDT(pnl.netProfit)}\n" +
                "• পরামর্শ: ${if (animal.dob.isBlank() && aVacs.isEmpty()) "জন্মতারিখ বা পূর্বের টিকার তথ্য না থাকায় ভেটেরিনারি চিকিৎসকের মাধ্যমে যাচাই করুন।" else "নিয়মিত টিকা ও কৃমিনাশক সময়সূচি অনুসরণ করুন।"}"
        } else {
            "Offline Profile Summary (${animal.name} · ${animal.id}):\n" +
                "• Status: ${animal.status}, Weight: ${animal.currentWeightKg} kg\n" +
                "• Recorded Vaccines: ${aVacs.size} | Active Reminders: ${pendingVac.size}\n" +
                "• Expense: ${FarmCalculators.formatBDT(pnl.totalExpense)}, Income: ${FarmCalculators.formatBDT(pnl.totalIncome)}, Net Profit: ${FarmCalculators.formatBDT(pnl.netProfit)}\n" +
                "• Recommendation: Consult a licensed veterinarian if history is missing."
        }
        val prompt = "Analyze farm animal ${animal.name} (${animal.id}), species ${animal.speciesId}, breed ${animal.breed}, dob ${animal.dob.ifBlank { "unknown" }}, weight ${animal.currentWeightKg}kg, status ${animal.status}, vaccines recorded ${aVacs.size}, active reminders ${pendingVac.size}, expense ${pnl.totalExpense}, income ${pnl.totalIncome}."
        _uiState.update { it.copy(animalAiLoading = true) }
        viewModelScope.launch {
            val res = AiAssistant.ask(getApplication(), st.aiProvider, st.aiModel, prompt, st.language, st)
            _uiState.update {
                it.copy(
                    animalAiLoading = false,
                    animalAiAnswer = res.getOrElse { offlineSummary }
                )
            }
        }
    }

    fun saveCustomRule(rule: CustomAutomationRule) {
        val safeRule = rule.copy(
            farmId = rule.farmId.ifBlank { _uiState.value.activeFarmId },
            safetyLocked = true
        )
        viewModelScope.launch(Dispatchers.IO) {
            val json = JSONObject()
                .put("id", safeRule.id)
                .put("name", safeRule.name)
                .put("metric", safeRule.metric)
                .put("threshold", safeRule.threshold)
                .put("alertBn", safeRule.alertBn)
                .put("alertEn", safeRule.alertEn)
                .put("enabled", safeRule.enabled)
                .put("safetyLocked", true)
            db.documentDao().upsert(
                FarmDocumentEntity(
                    id = "RULE_${safeRule.id}",
                    farmId = safeRule.farmId,
                    collection = "custom_rules",
                    payloadJson = json.toString(),
                    updatedAt = FarmCalculators.todayDhaka()
                )
            )
            _uiState.update { st ->
                val updated = st.customRules.filterNot { it.id == safeRule.id } + safeRule
                st.copy(
                    customRules = updated,
                    toastMessage = if (st.language == AppLanguage.BN) "কাস্টম রুল সংরক্ষিত হয়েছে ✓" else "Custom rule saved ✓"
                )
            }
        }
    }

    fun deleteCustomRule(ruleId: String) {
        viewModelScope.launch(Dispatchers.IO) {
            db.documentDao().deleteById("RULE_$ruleId")
            _uiState.update { st ->
                st.copy(
                    customRules = st.customRules.filterNot { it.id == ruleId },
                    toastMessage = if (st.language == AppLanguage.BN) "কাস্টম রুল মুছে ফেলা হয়েছে" else "Custom rule deleted"
                )
            }
        }
    }

    fun createNewFarm(name: String, address: String, ownerName: String) {
        val cleanName = name.trim()
        if (cleanName.isBlank()) return
        val newFarm = FarmProfile(
            id = "FARM-${UUID.randomUUID().toString().take(8).uppercase()}",
            name = cleanName,
            address = address.trim().ifBlank { "Bangladesh" },
            ownerName = ownerName.trim().ifBlank { "Owner" },
            createdAt = FarmCalculators.todayDhaka()
        )
        viewModelScope.launch(Dispatchers.IO) {
            val json = JSONObject()
                .put("id", newFarm.id)
                .put("name", newFarm.name)
                .put("address", newFarm.address)
                .put("ownerName", newFarm.ownerName)
                .put("createdAt", newFarm.createdAt)
            db.documentDao().upsert(
                FarmDocumentEntity("FARM_${newFarm.id}", newFarm.id, "farms", json.toString(), newFarm.createdAt)
            )
            _uiState.update { st ->
                st.copy(
                    farms = st.farms + newFarm,
                    activeFarmId = newFarm.id,
                    selectedProfileAnimalId = null,
                    toastMessage = if (st.language == AppLanguage.BN) "নতুন খামার তৈরি হয়েছে: ${newFarm.name}" else "Created farm: ${newFarm.name}"
                )
            }
        }
    }
}
