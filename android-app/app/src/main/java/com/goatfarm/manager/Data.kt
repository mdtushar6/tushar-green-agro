package com.goatfarm.manager

import android.content.Context
import androidx.datastore.preferences.core.booleanPreferencesKey
import androidx.datastore.preferences.core.edit
import androidx.datastore.preferences.core.intPreferencesKey
import androidx.datastore.preferences.core.stringPreferencesKey
import androidx.datastore.preferences.preferencesDataStore
import androidx.room.Dao
import androidx.room.Database
import androidx.room.Entity
import androidx.room.Index
import androidx.room.Insert
import androidx.room.OnConflictStrategy
import androidx.room.PrimaryKey
import androidx.room.Query
import androidx.room.Room
import androidx.room.RoomDatabase
import androidx.room.Transaction
import androidx.room.migration.Migration
import androidx.sqlite.db.SupportSQLiteDatabase
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.map

val Context.farmDataStore by preferencesDataStore(name = "tushar_agro_prefs")

object PrefKeys {
    val LANGUAGE = stringPreferencesKey("language")
    val THEME = stringPreferencesKey("theme")
    val ACTIVE_FARM_ID = stringPreferencesKey("active_farm_id")
    val ACTIVE_ROLE = stringPreferencesKey("active_role")
    val APP_LOCK_ENABLED = booleanPreferencesKey("app_lock_enabled")
    val AI_PROVIDER = stringPreferencesKey("ai_provider")
    val AI_MODEL = stringPreferencesKey("ai_model")
    val SETUP_COMPLETED = booleanPreferencesKey("setup_completed")

    // Smart Reminder Center Preferences (with required defaults)
    val REMINDER_LEAD_DAYS = intPreferencesKey("reminder_lead_days")
    val NOTIFICATION_HOUR = intPreferencesKey("notification_hour")
    val NOTIFICATION_MINUTE = intPreferencesKey("notification_minute")
    val REMINDER_TIMEZONE = stringPreferencesKey("reminder_timezone")
    val REPEAT_FREQUENCY = stringPreferencesKey("repeat_frequency")
    val VOICE_REMINDER_ENABLED = booleanPreferencesKey("voice_reminder_enabled")
    val VOICE_LANGUAGE = stringPreferencesKey("voice_language")
    val GROUP_IDENTICAL_REMINDERS = booleanPreferencesKey("group_identical_reminders")
    val OFFLINE_REMINDERS_ENABLED = booleanPreferencesKey("offline_reminders_enabled")
    val DUPLICATE_NOTIFICATIONS_ENABLED = booleanPreferencesKey("duplicate_notifications_enabled")
    val ENABLED_CATEGORIES_CSV = stringPreferencesKey("enabled_reminder_categories")
    val QUARANTINE_DEFAULT_DAYS = intPreferencesKey("quarantine_default_days")
}

data class ReminderSettingsConfig(
    val leadDays: Int = 30,
    val notificationHour: Int = 12,
    val notificationMinute: Int = 0,
    val timezoneId: String = "Asia/Dhaka",
    val repeatFrequency: String = "DAILY",
    val voiceReminderEnabled: Boolean = true,
    val voiceLanguage: String = "BN",
    val groupIdenticalReminders: Boolean = true,
    val offlineRemindersEnabled: Boolean = true,
    val duplicateNotificationsEnabled: Boolean = false,
    val enabledCategories: Set<String> = setOf(
        "VACCINATION", "DEWORMING", "MEDICINE", "HEALTH_CHECKUP",
        "BREEDING", "PREGNANCY_DELIVERY", "FEEDING", "FARM_TASKS", "QUARANTINE", "CUSTOM"
    ),
    val quarantineDefaultDays: Int = 30
)

@Entity(tableName = "farm_documents")
data class FarmDocumentEntity(
    @PrimaryKey val id: String,
    val farmId: String,
    val collection: String,
    val payloadJson: String,
    val updatedAt: String
)

@Entity(
    tableName = "reminder_items",
    indices = [
        Index(
            value = ["farmId", "category", "vaccineId", "animalId", "originalDueDate"],
            unique = true
        ),
        Index(value = ["groupKey"])
    ]
)
data class ReminderItemEntity(
    @PrimaryKey val id: String,
    val farmId: String,
    val groupKey: String,
    val category: String,
    val titleBn: String,
    val titleEn: String,
    val vaccineId: String,
    val doseNumber: Int,
    val animalId: String,
    val speciesId: String,
    val originalDueDate: String,
    val activeDueDate: String,
    val startNotifyDate: String,
    val status: String, // SCHEDULED, DUE_TODAY, VIEWED, PENDING, COMPLETED, OVERDUE, SNOOZED, CANCELLED
    val snoozedUntilDate: String,
    val priority: String,
    val scheduleVersion: Int,
    val requiresVetVerification: Boolean,
    val completedAt: String,
    val lastNotifiedDate: String,
    val notes: String
)

@Entity(
    tableName = "vaccination_records",
    indices = [
        Index(
            value = ["farmId", "animalId", "vaccineId", "doseNumber", "administeredDate"],
            unique = true
        )
    ]
)
data class VaccinationRecordEntity(
    @PrimaryKey val id: String,
    val farmId: String,
    val animalId: String,
    val vaccineId: String,
    val vaccineName: String,
    val brandName: String,
    val batchNumber: String,
    val doseNumber: Int,
    val administeredDate: String,
    val nextDueDate: String,
    val vetName: String,
    val cost: Double,
    val scheduleVersion: Int,
    val vetVerified: Boolean,
    val notes: String
)

@Entity(tableName = "notification_logs")
data class NotificationLogEntity(
    @PrimaryKey val id: String,
    val farmId: String,
    val groupKey: String,
    val scheduledDate: String,
    val deliveredAtIso: String,
    val title: String,
    val message: String,
    val animalIdsCsv: String,
    val category: String,
    val voiceSpoken: Boolean,
    val actionTaken: String
)

@Entity(
    tableName = "quarantine_records",
    indices = [
        Index(value = ["farmId", "animalId", "arrivalDate"], unique = true)
    ]
)
data class QuarantineRecordEntity(
    @PrimaryKey val id: String,
    val farmId: String,
    val animalId: String,
    val arrivalDate: String,
    val quarantineDays: Int,
    val targetEndDate: String,
    val status: String, // ACTIVE, EXAM_PENDING, CLEARED, EXTENDED
    val previousVaccinationSummary: String,
    val vetExaminationNotes: String,
    val vetClearedBy: String,
    val clearedDate: String,
    val generatedPlanSummary: String
)

@Dao
interface FarmDocumentDao {
    @Query("SELECT * FROM farm_documents WHERE farmId = :farmId")
    fun observeByFarm(farmId: String): Flow<List<FarmDocumentEntity>>

    @Query("SELECT * FROM farm_documents")
    suspend fun getAll(): List<FarmDocumentEntity>

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun upsert(doc: FarmDocumentEntity)

    @Query("DELETE FROM farm_documents WHERE id = :id")
    suspend fun deleteById(id: String)

    @Query("DELETE FROM farm_documents WHERE collection NOT IN ('counters', 'farms', 'custom_species')")
    suspend fun deleteAllExceptCountersAndFarms()

    @Query("DELETE FROM farm_documents")
    suspend fun deleteAll()
}

@Dao
interface SmartReminderDao {
    @Query("SELECT * FROM reminder_items ORDER BY activeDueDate ASC")
    suspend fun getAllReminders(): List<ReminderItemEntity>

    @Insert(onConflict = OnConflictStrategy.IGNORE)
    suspend fun insertIgnore(item: ReminderItemEntity): Long

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun upsertAll(items: List<ReminderItemEntity>)

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun upsertReminder(item: ReminderItemEntity)

    @Query("DELETE FROM reminder_items WHERE id = :id")
    suspend fun deleteReminder(id: String)

    @Query("DELETE FROM reminder_items WHERE farmId = :farmId")
    suspend fun deleteRemindersByFarm(farmId: String)

    @Query("SELECT * FROM vaccination_records ORDER BY administeredDate DESC")
    suspend fun getAllVaccinations(): List<VaccinationRecordEntity>

    @Insert(onConflict = OnConflictStrategy.IGNORE)
    suspend fun insertVaccinationIgnore(rec: VaccinationRecordEntity): Long

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun upsertVaccination(rec: VaccinationRecordEntity)

    @Query("DELETE FROM vaccination_records WHERE id = :id")
    suspend fun deleteVaccination(id: String)

    @Query("SELECT * FROM notification_logs ORDER BY deliveredAtIso DESC LIMIT 300")
    suspend fun getNotificationLogs(): List<NotificationLogEntity>

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun insertNotificationLog(log: NotificationLogEntity)

    @Query("SELECT * FROM quarantine_records ORDER BY arrivalDate DESC")
    suspend fun getAllQuarantines(): List<QuarantineRecordEntity>

    @Insert(onConflict = OnConflictStrategy.IGNORE)
    suspend fun insertQuarantineIgnore(rec: QuarantineRecordEntity): Long

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun upsertQuarantine(rec: QuarantineRecordEntity)

    @Query("DELETE FROM reminder_items")
    suspend fun clearAllReminders()

    @Query("DELETE FROM vaccination_records")
    suspend fun clearAllVaccinations()

    @Query("DELETE FROM quarantine_records")
    suspend fun clearAllQuarantines()

    @Transaction
    suspend fun resetAllReminderAndHealthData() {
        clearAllReminders()
        clearAllVaccinations()
        clearAllQuarantines()
    }
}

@Database(
    entities = [
        FarmDocumentEntity::class,
        ReminderItemEntity::class,
        VaccinationRecordEntity::class,
        NotificationLogEntity::class,
        QuarantineRecordEntity::class
    ],
    version = 2,
    exportSchema = false
)
abstract class FarmRoomDatabase : RoomDatabase() {
    abstract fun documentDao(): FarmDocumentDao
    abstract fun smartReminderDao(): SmartReminderDao

    companion object {
        @Volatile
        private var INSTANCE: FarmRoomDatabase? = null

        val MIGRATION_1_2 = object : Migration(1, 2) {
            override fun migrate(db: SupportSQLiteDatabase) {
                db.execSQL(
                    """
                    CREATE TABLE IF NOT EXISTS reminder_items (
                        id TEXT NOT NULL PRIMARY KEY,
                        farmId TEXT NOT NULL,
                        groupKey TEXT NOT NULL,
                        category TEXT NOT NULL,
                        titleBn TEXT NOT NULL,
                        titleEn TEXT NOT NULL,
                        vaccineId TEXT NOT NULL,
                        doseNumber INTEGER NOT NULL,
                        animalId TEXT NOT NULL,
                        speciesId TEXT NOT NULL,
                        originalDueDate TEXT NOT NULL,
                        activeDueDate TEXT NOT NULL,
                        startNotifyDate TEXT NOT NULL,
                        status TEXT NOT NULL,
                        snoozedUntilDate TEXT NOT NULL,
                        priority TEXT NOT NULL,
                        scheduleVersion INTEGER NOT NULL,
                        requiresVetVerification INTEGER NOT NULL,
                        completedAt TEXT NOT NULL,
                        lastNotifiedDate TEXT NOT NULL,
                        notes TEXT NOT NULL
                    )
                    """.trimIndent()
                )
                db.execSQL(
                    "CREATE UNIQUE INDEX IF NOT EXISTS index_reminder_items_farmId_category_vaccineId_animalId_originalDueDate ON reminder_items(farmId, category, vaccineId, animalId, originalDueDate)"
                )
                db.execSQL(
                    "CREATE INDEX IF NOT EXISTS index_reminder_items_groupKey ON reminder_items(groupKey)"
                )

                db.execSQL(
                    """
                    CREATE TABLE IF NOT EXISTS vaccination_records (
                        id TEXT NOT NULL PRIMARY KEY,
                        farmId TEXT NOT NULL,
                        animalId TEXT NOT NULL,
                        vaccineId TEXT NOT NULL,
                        vaccineName TEXT NOT NULL,
                        brandName TEXT NOT NULL,
                        batchNumber TEXT NOT NULL,
                        doseNumber INTEGER NOT NULL,
                        administeredDate TEXT NOT NULL,
                        nextDueDate TEXT NOT NULL,
                        vetName TEXT NOT NULL,
                        cost REAL NOT NULL,
                        scheduleVersion INTEGER NOT NULL,
                        vetVerified INTEGER NOT NULL,
                        notes TEXT NOT NULL
                    )
                    """.trimIndent()
                )
                db.execSQL(
                    "CREATE UNIQUE INDEX IF NOT EXISTS index_vaccination_records_farmId_animalId_vaccineId_doseNumber_administeredDate ON vaccination_records(farmId, animalId, vaccineId, doseNumber, administeredDate)"
                )

                db.execSQL(
                    """
                    CREATE TABLE IF NOT EXISTS notification_logs (
                        id TEXT NOT NULL PRIMARY KEY,
                        farmId TEXT NOT NULL,
                        groupKey TEXT NOT NULL,
                        scheduledDate TEXT NOT NULL,
                        deliveredAtIso TEXT NOT NULL,
                        title TEXT NOT NULL,
                        message TEXT NOT NULL,
                        animalIdsCsv TEXT NOT NULL,
                        category TEXT NOT NULL,
                        voiceSpoken INTEGER NOT NULL,
                        actionTaken TEXT NOT NULL
                    )
                    """.trimIndent()
                )

                db.execSQL(
                    """
                    CREATE TABLE IF NOT EXISTS quarantine_records (
                        id TEXT NOT NULL PRIMARY KEY,
                        farmId TEXT NOT NULL,
                        animalId TEXT NOT NULL,
                        arrivalDate TEXT NOT NULL,
                        quarantineDays INTEGER NOT NULL,
                        targetEndDate TEXT NOT NULL,
                        status TEXT NOT NULL,
                        previousVaccinationSummary TEXT NOT NULL,
                        vetExaminationNotes TEXT NOT NULL,
                        vetClearedBy TEXT NOT NULL,
                        clearedDate TEXT NOT NULL,
                        generatedPlanSummary TEXT NOT NULL
                    )
                    """.trimIndent()
                )
                db.execSQL(
                    "CREATE UNIQUE INDEX IF NOT EXISTS index_quarantine_records_farmId_animalId_arrivalDate ON quarantine_records(farmId, animalId, arrivalDate)"
                )
            }
        }

        fun getInstance(context: Context): FarmRoomDatabase {
            return INSTANCE ?: synchronized(this) {
                Room.databaseBuilder(
                    context.applicationContext,
                    FarmRoomDatabase::class.java,
                    "tushar_agro_farm.db"
                )
                    .addMigrations(MIGRATION_1_2)
                    .build()
                    .also { INSTANCE = it }
            }
        }
    }
}

class FarmSettingsRepository(private val context: Context) {
    val language: Flow<AppLanguage> = context.farmDataStore.data.map {
        if (it[PrefKeys.LANGUAGE] == "EN") AppLanguage.EN else AppLanguage.BN
    }

    val theme: Flow<ThemeMode> = context.farmDataStore.data.map {
        when (it[PrefKeys.THEME]) {
            "LIGHT" -> ThemeMode.LIGHT
            "DARK" -> ThemeMode.DARK
            else -> ThemeMode.SYSTEM
        }
    }

    val appLockEnabled: Flow<Boolean> = context.farmDataStore.data.map {
        it[PrefKeys.APP_LOCK_ENABLED] ?: false
    }

    val setupCompleted: Flow<Boolean> = context.farmDataStore.data.map {
        it[PrefKeys.SETUP_COMPLETED] ?: false
    }

    val aiProvider: Flow<String> = context.farmDataStore.data.map {
        it[PrefKeys.AI_PROVIDER] ?: "gemini"
    }

    val aiModel: Flow<String> = context.farmDataStore.data.map {
        it[PrefKeys.AI_MODEL] ?: "gemini-2.5-flash"
    }

    val reminderSettings: Flow<ReminderSettingsConfig> = context.farmDataStore.data.map { prefs ->
        val defaultCats = setOf(
            "VACCINATION", "DEWORMING", "MEDICINE", "HEALTH_CHECKUP",
            "BREEDING", "PREGNANCY_DELIVERY", "FEEDING", "FARM_TASKS", "QUARANTINE", "CUSTOM"
        )
        val catsRaw = prefs[PrefKeys.ENABLED_CATEGORIES_CSV]
        val cats = if (catsRaw == null) defaultCats else catsRaw.split(",").filter { it.isNotBlank() }.toSet()
        ReminderSettingsConfig(
            leadDays = (prefs[PrefKeys.REMINDER_LEAD_DAYS] ?: 30).coerceIn(1, 90),
            notificationHour = (prefs[PrefKeys.NOTIFICATION_HOUR] ?: 12).coerceIn(0, 23),
            notificationMinute = (prefs[PrefKeys.NOTIFICATION_MINUTE] ?: 0).coerceIn(0, 59),
            timezoneId = prefs[PrefKeys.REMINDER_TIMEZONE] ?: "Asia/Dhaka",
            repeatFrequency = prefs[PrefKeys.REPEAT_FREQUENCY] ?: "DAILY",
            voiceReminderEnabled = prefs[PrefKeys.VOICE_REMINDER_ENABLED] ?: true,
            voiceLanguage = prefs[PrefKeys.VOICE_LANGUAGE] ?: "BN",
            groupIdenticalReminders = prefs[PrefKeys.GROUP_IDENTICAL_REMINDERS] ?: true,
            offlineRemindersEnabled = prefs[PrefKeys.OFFLINE_REMINDERS_ENABLED] ?: true,
            duplicateNotificationsEnabled = prefs[PrefKeys.DUPLICATE_NOTIFICATIONS_ENABLED] ?: false,
            enabledCategories = cats,
            quarantineDefaultDays = (prefs[PrefKeys.QUARANTINE_DEFAULT_DAYS] ?: 30).coerceIn(7, 90)
        )
    }

    suspend fun setLanguage(lang: AppLanguage) {
        context.farmDataStore.edit { it[PrefKeys.LANGUAGE] = lang.name }
    }

    suspend fun setTheme(mode: ThemeMode) {
        context.farmDataStore.edit { it[PrefKeys.THEME] = mode.name }
    }

    suspend fun setAppLockEnabled(enabled: Boolean) {
        context.farmDataStore.edit { it[PrefKeys.APP_LOCK_ENABLED] = enabled }
    }

    suspend fun setSetupCompleted(done: Boolean) {
        context.farmDataStore.edit { it[PrefKeys.SETUP_COMPLETED] = done }
    }

    suspend fun setAiSelection(provider: String, model: String) {
        context.farmDataStore.edit {
            it[PrefKeys.AI_PROVIDER] = provider
            it[PrefKeys.AI_MODEL] = model
        }
    }

    suspend fun updateReminderSettings(config: ReminderSettingsConfig) {
        context.farmDataStore.edit { prefs ->
            prefs[PrefKeys.REMINDER_LEAD_DAYS] = config.leadDays.coerceIn(1, 90)
            prefs[PrefKeys.NOTIFICATION_HOUR] = config.notificationHour.coerceIn(0, 23)
            prefs[PrefKeys.NOTIFICATION_MINUTE] = config.notificationMinute.coerceIn(0, 59)
            prefs[PrefKeys.REMINDER_TIMEZONE] = config.timezoneId
            prefs[PrefKeys.REPEAT_FREQUENCY] = config.repeatFrequency
            prefs[PrefKeys.VOICE_REMINDER_ENABLED] = config.voiceReminderEnabled
            prefs[PrefKeys.VOICE_LANGUAGE] = config.voiceLanguage
            prefs[PrefKeys.GROUP_IDENTICAL_REMINDERS] = config.groupIdenticalReminders
            prefs[PrefKeys.OFFLINE_REMINDERS_ENABLED] = config.offlineRemindersEnabled
            prefs[PrefKeys.DUPLICATE_NOTIFICATIONS_ENABLED] = config.duplicateNotificationsEnabled
            prefs[PrefKeys.ENABLED_CATEGORIES_CSV] = config.enabledCategories.joinToString(",")
            prefs[PrefKeys.QUARANTINE_DEFAULT_DAYS] = config.quarantineDefaultDays.coerceIn(7, 90)
        }
    }
}
