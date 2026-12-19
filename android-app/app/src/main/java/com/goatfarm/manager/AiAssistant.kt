package com.goatfarm.manager

import android.content.Context
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import org.json.JSONArray
import org.json.JSONObject
import java.net.HttpURLConnection
import java.net.URL
import java.net.URLEncoder

object AiAssistant {
    private fun readHttpResponse(conn: HttpURLConnection): String {
        val code = conn.responseCode
        val stream = if (code in 200..299) conn.inputStream else (conn.errorStream ?: conn.inputStream)
        val body = stream?.bufferedReader()?.use { it.readText() }.orEmpty()
        if (code !in 200..299) {
            val errMsg = runCatching {
                val json = JSONObject(body)
                json.optJSONObject("error")?.optString("message")?.takeIf { it.isNotBlank() }
                    ?: json.optString("error").takeIf { it.isNotBlank() }
            }.getOrNull()
            throw IllegalStateException("HTTP $code${if (!errMsg.isNullOrBlank()) ": $errMsg" else ""}")
        }
        return body
    }

    fun buildGroundedFarmContext(
        state: AndroidFarmUiState,
        todayIso: String = SmartReminderEngine.todayIso(state.reminderSettings.timezoneId)
    ): String {
        val farmId = state.activeFarmId
        val activeAnimals = state.animals.filter { it.farmId == farmId && !it.archived && it.status != "sold" && it.status != "deceased" }
        val farmReminders = state.reminderItems.filter { it.farmId == farmId }
        val summary = SmartReminderEngine.buildDailyInboxSummary(farmReminders, activeAnimals, todayIso)
        val quarantineActive = state.quarantineRecords.filter { it.farmId == farmId && it.status != "CLEARED" }
        val missingVacAnimals = activeAnimals.filter { a ->
            a.dob.isBlank() || state.vaccinationRecords.none { v -> v.animalId == a.id }
        }
        val overdueVaccines = farmReminders.filter {
            !SmartReminderEngine.isTerminalStatus(it.status) &&
                it.category == ReminderCategory.VACCINATION.name &&
                (it.activeDueDate < todayIso || it.status == ReminderStatus.OVERDUE.name)
        }
        val monthPrefix = todayIso.take(7)
        val monthExpense = state.finance.filter { it.farmId == farmId && it.kind == "expense" && it.date.startsWith(monthPrefix) }.sumOf { it.amount }
        val monthIncome = state.finance.filter { it.farmId == farmId && it.kind == "income" && it.date.startsWith(monthPrefix) }.sumOf { it.amount }
        val monthFeedKg = state.feedLogs.filter { it.farmId == farmId && it.date.startsWith(monthPrefix) }.sumOf { it.quantityKg }
        val lowStock = state.inventory.filter { it.farmId == farmId && it.quantity <= it.minAlertQty }

        return buildString {
            appendLine("VERIFIED FARM DATABASE SNAPSHOT (Date: $todayIso):")
            appendLine("- Active Animals: ${activeAnimals.size} (IDs: ${activeAnimals.take(25).joinToString(", ") { "${it.id}:${it.name}" }})")
            appendLine("- Quarantine Animals: ${quarantineActive.size} (${quarantineActive.joinToString(", ") { it.animalId }})")
            appendLine("- Reminders Today: ${summary.todayCount}, Pending Today: ${summary.pendingTodayCount}, Overdue: ${summary.overdueCount}, Next 7d: ${summary.next7DaysCount}")
            appendLine("- Overdue Vaccinations: ${overdueVaccines.joinToString("; ") { "${it.animalId} ${it.titleEn} due ${it.originalDueDate}" }.ifBlank { "None" }}")
            appendLine("- Animals Missing DOB/Vaccination History: ${missingVacAnimals.joinToString(", ") { it.id }.ifBlank { "None" }}")
            appendLine("- Month ($monthPrefix) Finance: Income=৳${monthIncome.toLong()}, Expense=৳${monthExpense.toLong()}, Feed=${monthFeedKg}kg")
            appendLine("- Low Inventory Alerts: ${lowStock.joinToString(", ") { "${it.name}(${it.quantity}${it.unit})" }.ifBlank { "None" }}")
        }
    }

    fun answerOfflineGrounded(
        state: AndroidFarmUiState,
        question: String,
        todayIso: String = SmartReminderEngine.todayIso(state.reminderSettings.timezoneId)
    ): String {
        val bn = state.language == AppLanguage.BN
        val farmId = state.activeFarmId
        val activeAnimals = state.animals.filter { it.farmId == farmId && !it.archived && it.status != "sold" && it.status != "deceased" }
        val farmReminders = state.reminderItems.filter { it.farmId == farmId }
        val summary = SmartReminderEngine.buildDailyInboxSummary(farmReminders, activeAnimals, todayIso)
        val quarantineActive = state.quarantineRecords.filter { it.farmId == farmId && it.status != "CLEARED" }
        val overdueVaccines = farmReminders.filter {
            !SmartReminderEngine.isTerminalStatus(it.status) &&
                it.category == ReminderCategory.VACCINATION.name &&
                (it.activeDueDate < todayIso || it.status == ReminderStatus.OVERDUE.name)
        }
        val upcomingVaccines = farmReminders.filter {
            !SmartReminderEngine.isTerminalStatus(it.status) &&
                it.category == ReminderCategory.VACCINATION.name &&
                it.activeDueDate in todayIso..SmartReminderEngine.addDays(todayIso, 30)
        }
        val missingVacAnimals = activeAnimals.filter { a ->
            state.vaccinationRecords.none { v -> v.animalId == a.id } &&
                state.vaccinations.none { v -> v.animalId == a.id }
        }
        val monthPrefix = todayIso.take(7)
        val monthExpense = state.finance.filter { it.farmId == farmId && it.kind == "expense" && it.date.startsWith(monthPrefix) }.sumOf { it.amount }
        val monthIncome = state.finance.filter { it.farmId == farmId && it.kind == "income" && it.date.startsWith(monthPrefix) }.sumOf { it.amount }
        val monthFeedKg = state.feedLogs.filter { it.farmId == farmId && it.date.startsWith(monthPrefix) }.sumOf { it.quantityKg }

        val qLower = question.lowercase()
        val speciesBreakdown = activeAnimals.groupBy { it.speciesId }.entries.joinToString(", ") { (sp, list) ->
            val spDef = DefaultSpeciesCatalog.items.firstOrNull { it.id == sp }
            val name = if (bn) (spDef?.nameBn ?: sp) else (spDef?.nameEn ?: sp)
            "$name: ${list.size}"
        }.ifBlank { if (bn) "০টি" else "None" }

        return if (bn) {
            buildString {
                appendLine("📋 যাচাইকৃত খামার তথ্য (${SmartReminderEngine.formatDisplayDate(todayIso)}):")
                appendLine("• সক্রিয় পশু-পাখি: ${activeAnimals.size}টি ($speciesBreakdown)")
                appendLine("• কোয়ারেন্টাইনে আছে: ${quarantineActive.size}টি${if (quarantineActive.isNotEmpty()) " (${quarantineActive.joinToString(", ") { it.animalId }})" else ""}")
                appendLine("• আজকের রিমাইন্ডার: ${summary.todayCount}টি (অপেক্ষমাণ: ${summary.pendingTodayCount}, সময় উত্তীর্ণ: ${summary.overdueCount})")
                if (overdueVaccines.isNotEmpty()) {
                    appendLine("• মেয়াদোত্তীর্ণ টিকা (${overdueVaccines.size}টি): ${overdueVaccines.take(6).joinToString("; ") { "${it.animalId} (${it.titleBn}, মূল তারিখ ${SmartReminderEngine.formatDisplayDate(it.originalDueDate)})" }}")
                } else {
                    appendLine("• মেয়াদোত্তীর্ণ টিকা: নেই ✓")
                }
                if (upcomingVaccines.isNotEmpty()) {
                    appendLine("• আগামী ৩০ দিনের টিকা (${upcomingVaccines.size}টি): ${upcomingVaccines.take(6).joinToString("; ") { "${it.animalId} ${it.titleBn} (${SmartReminderEngine.formatDisplayDate(it.activeDueDate)})" }}")
                }
                if (missingVacAnimals.isNotEmpty()) {
                    appendLine("• পূর্ববর্তী টিকার রেকর্ড নেই: ${missingVacAnimals.take(8).joinToString(", ") { it.id }}")
                }
                appendLine("• চলতি মাসের হিসাব ($monthPrefix): আয় ${FarmCalculators.formatBDT(monthIncome)} | ব্যয় ${FarmCalculators.formatBDT(monthExpense)} | খাদ্য ${monthFeedKg} কেজি")
                if (qLower.contains("৫") || qLower.contains("5") || qLower.contains("যোগ") || qLower.contains("cost") || qLower.contains("add")) {
                    val estMonthlyPerHead = 1800.0
                    appendLine("\n📊 আনুমানিক হিসাব (Estimate - প্রকৃত খরচের ওপর নির্ভরশীল):")
                    appendLine("• নতুন ৫টি ছাগল/পশু যোগ করলে আনুমানিক মাসিক খাদ্য ও পরিচর্যা ব্যয় ~৳${(5 * estMonthlyPerHead).toInt()} এবং জায়গা ~৭৫–২২৫ বর্গফুট বৃদ্ধি পেতে পারে (প্রজাতিভেদে)।")
                }
                appendLine("\n🩺 পরামর্শ:")
                appendLine("AI কখনো নিজ থেকে ভ্যাকসিনের ডোজ বা চিকিৎসা নির্ধারণ করে না। রেকর্ড অসম্পূর্ণ বা অসুস্থতার লক্ষণ থাকলে রেজিস্টার্ড ভেটেরিনারি চিকিৎসকের পরামর্শ নিন।")
            }
        } else {
            buildString {
                appendLine("📋 Verified Farm Facts (${SmartReminderEngine.formatDisplayDate(todayIso)}):")
                appendLine("• Active Animals: ${activeAnimals.size} ($speciesBreakdown)")
                appendLine("• Quarantine: ${quarantineActive.size}")
                appendLine("• Reminders Today: ${summary.todayCount} (Pending: ${summary.pendingTodayCount}, Overdue: ${summary.overdueCount})")
                appendLine("• Overdue Vaccines: ${overdueVaccines.size}${if (overdueVaccines.isNotEmpty()) " -> " + overdueVaccines.take(5).joinToString("; ") { "${it.animalId} ${it.titleEn}" } else ""}")
                appendLine("• Upcoming 30d Vaccines: ${upcomingVaccines.size}")
                appendLine("• Missing Vaccination Records: ${missingVacAnimals.joinToString(", ") { it.id }.ifBlank { "None" }}")
                appendLine("• Month ($monthPrefix): Income ${FarmCalculators.formatBDT(monthIncome)} | Expense ${FarmCalculators.formatBDT(monthExpense)} | Feed ${monthFeedKg} kg")
                appendLine("\n📊 Estimates (depends on actual local rates & feed intake):")
                appendLine("• Use the Expansion Simulator or Calculator for 30-day feed, water, and budget projections.")
                appendLine("\n🩺 Recommendations: Consult a licensed veterinarian for any missing history, dosage confirmation, or clinical symptoms.")
            }
        }
    }

    suspend fun ask(
        context: Context,
        provider: String,
        model: String,
        prompt: String,
        language: AppLanguage,
        stateSnapshot: AndroidFarmUiState? = null
    ): Result<String> = withContext(Dispatchers.IO) {
        var conn: HttpURLConnection? = null
        try {
            val groundedSnapshot = stateSnapshot?.let { buildGroundedFarmContext(it) }.orEmpty()
            val system = """
                You are Tushar Green Agro AI. Reply in ${if (language == AppLanguage.BN) "Bengali" else "English"}.
                Strict Safety Rules:
                1. Distinguish verified database facts, estimates, and recommendations.
                2. NEVER invent unverified vaccine doses, schedules, or clinical diagnoses.
                3. Recommend consulting a licensed veterinarian whenever history is missing or symptoms are uncertain.
                $groundedSnapshot
            """.trimIndent()

            if (provider == "grok") {
                val apiKey = FarmSecurity.readSecret(context, "xai_api_key").orEmpty()
                if (apiKey.isBlank()) {
                    return@withContext if (stateSnapshot != null) {
                        Result.success(answerOfflineGrounded(stateSnapshot, prompt))
                    } else {
                        Result.failure(IllegalStateException("Grok API key not set on device"))
                    }
                }
                conn = (URL("https://api.x.ai/v1/chat/completions").openConnection() as HttpURLConnection).apply {
                    requestMethod = "POST"
                    connectTimeout = 15000
                    readTimeout = 30000
                    setRequestProperty("Content-Type", "application/json")
                    setRequestProperty("Authorization", "Bearer $apiKey")
                    doOutput = true
                }
                val body = JSONObject()
                    .put("model", model.ifBlank { "grok-3-mini" })
                    .put("messages", JSONArray().apply {
                        put(JSONObject().put("role", "system").put("content", system))
                        put(JSONObject().put("role", "user").put("content", prompt))
                    })
                conn.outputStream.use { it.write(body.toString().toByteArray(Charsets.UTF_8)) }
                val text = readHttpResponse(conn)
                val answer = JSONObject(text)
                    .getJSONArray("choices")
                    .getJSONObject(0)
                    .getJSONObject("message")
                    .getString("content")
                return@withContext Result.success(answer)
            }

            val customEndpoint = FarmSecurity.readSecret(context, "custom_ai_url").orEmpty()
            val customKey = FarmSecurity.readSecret(context, "custom_ai_key").orEmpty()
            if (provider == "custom" && customEndpoint.isNotBlank() && customKey.isNotBlank()) {
                conn = (URL(customEndpoint).openConnection() as HttpURLConnection).apply {
                    requestMethod = "POST"
                    connectTimeout = 15000
                    readTimeout = 30000
                    setRequestProperty("Content-Type", "application/json")
                    setRequestProperty("Authorization", "Bearer $customKey")
                    doOutput = true
                }
                val body = JSONObject()
                    .put("model", model.ifBlank { "gpt-4o-mini" })
                    .put("messages", JSONArray().apply {
                        put(JSONObject().put("role", "system").put("content", system))
                        put(JSONObject().put("role", "user").put("content", prompt))
                    })
                conn.outputStream.use { it.write(body.toString().toByteArray(Charsets.UTF_8)) }
                val text = readHttpResponse(conn)
                val answer = JSONObject(text)
                    .getJSONArray("choices")
                    .getJSONObject(0)
                    .getJSONObject("message")
                    .getString("content")
                return@withContext Result.success(answer)
            }

            val geminiKey = FarmSecurity.readSecret(context, "gemini_api_key").orEmpty()
            if (geminiKey.isBlank()) {
                return@withContext if (stateSnapshot != null) {
                    Result.success(answerOfflineGrounded(stateSnapshot, prompt))
                } else {
                    Result.failure(IllegalStateException("Gemini API key not set on device"))
                }
            }
            val selected = model.ifBlank { "gemini-2.5-flash" }
            val encodedModel = URLEncoder.encode(selected, "UTF-8")
            val encodedKey = URLEncoder.encode(geminiKey, "UTF-8")
            val endpoint = "https://generativelanguage.googleapis.com/v1beta/models/$encodedModel:generateContent?key=$encodedKey"
            conn = (URL(endpoint).openConnection() as HttpURLConnection).apply {
                requestMethod = "POST"
                connectTimeout = 15000
                readTimeout = 30000
                setRequestProperty("Content-Type", "application/json")
                doOutput = true
            }
            val body = JSONObject()
                .put("system_instruction", JSONObject().put("parts", JSONArray().put(JSONObject().put("text", system))))
                .put("contents", JSONArray().put(JSONObject().put("parts", JSONArray().put(JSONObject().put("text", prompt)))))
            conn.outputStream.use { it.write(body.toString().toByteArray(Charsets.UTF_8)) }
            val resp = JSONObject(readHttpResponse(conn))
            val answer = resp.getJSONArray("candidates")
                .getJSONObject(0)
                .getJSONObject("content")
                .getJSONArray("parts")
                .getJSONObject(0)
                .getString("text")
            Result.success(answer)
        } catch (e: Exception) {
            if (stateSnapshot != null) {
                Result.success(answerOfflineGrounded(stateSnapshot, prompt) + "\n\n(অফলাইন ডেটাবেজ মোড সক্রিয়)")
            } else {
                Result.failure(e)
            }
        } finally {
            conn?.disconnect()
        }
    }

    suspend fun fetchLiveWeather(
        context: Context,
        locationName: String = "Dhaka, Bangladesh",
        lat: Double = 23.8103,
        lon: Double = 90.4125
    ): Result<WeatherSnapshot> = withContext(Dispatchers.IO) {
        var conn: HttpURLConnection? = null
        try {
            val url = "https://api.open-meteo.com/v1/forecast?latitude=$lat&longitude=$lon" +
                "&current=temperature_2m,relative_humidity_2m,precipitation_probability,wind_speed_10m" +
                "&daily=temperature_2m_max,temperature_2m_min,precipitation_probability_max&forecast_days=3&timezone=Asia%2FDhaka"
            conn = (URL(url).openConnection() as HttpURLConnection).apply {
                requestMethod = "GET"
                connectTimeout = 10000
                readTimeout = 10000
            }
            val root = JSONObject(readHttpResponse(conn))
            val cur = root.getJSONObject("current")
            val dailyObj = root.getJSONObject("daily")
            val dates = dailyObj.getJSONArray("time")
            val maxArr = dailyObj.getJSONArray("temperature_2m_max")
            val minArr = dailyObj.getJSONArray("temperature_2m_min")
            val rainArr = dailyObj.getJSONArray("precipitation_probability_max")
            val list = (0 until dates.length()).map { idx ->
                WeatherDailyForecast(
                    date = dates.getString(idx),
                    maxC = maxArr.optDouble(idx, 0.0),
                    minC = minArr.optDouble(idx, 0.0),
                    rainProbPct = rainArr.optInt(idx, 0)
                )
            }
            val owKey = FarmSecurity.readSecret(context, "openweather_api_key").orEmpty()
            val providerName = if (owKey.isNotBlank()) "open-meteo (+openweather ready)" else "open-meteo"
            Result.success(
                WeatherSnapshot(
                    provider = providerName,
                    locationName = locationName,
                    tempC = cur.optDouble("temperature_2m", 0.0),
                    humidityPct = cur.optInt("relative_humidity_2m", 0),
                    rainProbPct = cur.optInt("precipitation_probability", 0),
                    windKmh = cur.optDouble("wind_speed_10m", 0.0),
                    daily = list,
                    fetchedAt = FarmCalculators.todayDhaka()
                )
            )
        } catch (e: Exception) {
            Result.failure(e)
        } finally {
            conn?.disconnect()
        }
    }

    suspend fun testConnection(
        context: Context,
        provider: String,
        model: String = ""
    ): Result<String> = withContext(Dispatchers.IO) {
        var conn: HttpURLConnection? = null
        try {
            when (provider) {
                "gemini" -> {
                    val key = FarmSecurity.readSecret(context, "gemini_api_key").orEmpty()
                    if (key.isBlank()) return@withContext Result.failure(IllegalStateException("Gemini API key is not configured"))
                    val encodedKey = URLEncoder.encode(key, "UTF-8")
                    conn = (URL("https://generativelanguage.googleapis.com/v1beta/models?key=$encodedKey").openConnection() as HttpURLConnection).apply {
                        requestMethod = "GET"
                        connectTimeout = 8000
                        readTimeout = 8000
                    }
                    val code = conn.responseCode
                    if (code in 200..299) {
                        val selected = model.ifBlank { "gemini-2.5-flash" }
                        Result.success("Google Gemini connected ($selected)")
                    } else {
                        Result.failure(IllegalStateException("HTTP $code from Gemini API"))
                    }
                }
                "grok" -> {
                    val key = FarmSecurity.readSecret(context, "xai_api_key").orEmpty()
                    if (key.isBlank()) return@withContext Result.failure(IllegalStateException("xAI Grok API key is not configured"))
                    conn = (URL("https://api.x.ai/v1/models").openConnection() as HttpURLConnection).apply {
                        requestMethod = "GET"
                        setRequestProperty("Authorization", "Bearer $key")
                        connectTimeout = 8000
                        readTimeout = 8000
                    }
                    val code = conn.responseCode
                    if (code in 200..299) {
                        val selected = model.ifBlank { "grok-3-mini" }
                        Result.success("Grok xAI connected ($selected)")
                    } else {
                        Result.failure(IllegalStateException("HTTP $code from xAI API"))
                    }
                }
                "openweather" -> {
                    val key = FarmSecurity.readSecret(context, "openweather_api_key").orEmpty()
                    val url = if (key.isNotBlank()) {
                        "https://api.openweathermap.org/data/2.5/weather?q=Dhaka&appid=${URLEncoder.encode(key, "UTF-8")}"
                    } else {
                        "https://api.open-meteo.com/v1/forecast?latitude=23.8103&longitude=90.4125&current=temperature_2m"
                    }
                    conn = (URL(url).openConnection() as HttpURLConnection).apply {
                        requestMethod = "GET"
                        connectTimeout = 8000
                        readTimeout = 8000
                    }
                    val code = conn.responseCode
                    if (code in 200..299) {
                        Result.success(if (key.isNotBlank()) "OpenWeatherMap connected" else "Open-Meteo fallback connected")
                    } else {
                        Result.failure(IllegalStateException("HTTP $code from Weather API"))
                    }
                }
                "custom" -> {
                    val endpoint = FarmSecurity.readSecret(context, "custom_ai_url").orEmpty()
                    val key = FarmSecurity.readSecret(context, "custom_ai_key").orEmpty()
                    if (endpoint.isBlank() || key.isBlank()) {
                        return@withContext Result.failure(IllegalStateException("Custom endpoint URL and key required"))
                    }
                    conn = (URL(endpoint).openConnection() as HttpURLConnection).apply {
                        requestMethod = "GET"
                        setRequestProperty("Authorization", "Bearer $key")
                        connectTimeout = 8000
                        readTimeout = 8000
                    }
                    val code = conn.responseCode
                    if (code in 200..405) {
                        Result.success("Custom AI endpoint reachable (HTTP $code)")
                    } else {
                        Result.failure(IllegalStateException("HTTP $code from Custom endpoint"))
                    }
                }
                else -> Result.failure(IllegalArgumentException("Unknown provider: $provider"))
            }
        } catch (e: Exception) {
            Result.failure(e)
        } finally {
            conn?.disconnect()
        }
    }
}
