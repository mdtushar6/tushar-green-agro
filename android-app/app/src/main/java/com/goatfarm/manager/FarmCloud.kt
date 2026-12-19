package com.goatfarm.manager

import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import org.json.JSONObject
import java.net.HttpURLConnection
import java.net.URL
import java.net.URLEncoder

object FarmCloud {
    suspend fun signInFirebase(
        apiKey: String,
        email: String,
        password: String
    ): Result<String> = withContext(Dispatchers.IO) {
        var conn: HttpURLConnection? = null
        try {
            val encodedKey = URLEncoder.encode(apiKey, "UTF-8")
            val url = URL("https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=$encodedKey")
            conn = (url.openConnection() as HttpURLConnection).apply {
                requestMethod = "POST"
                connectTimeout = 15000
                readTimeout = 20000
                setRequestProperty("Content-Type", "application/json")
                doOutput = true
            }
            val payload = JSONObject()
                .put("email", email)
                .put("password", password)
                .put("returnSecureToken", true)
            conn.outputStream.use { it.write(payload.toString().toByteArray(Charsets.UTF_8)) }
            val code = conn.responseCode
            val stream = if (code in 200..299) conn.inputStream else (conn.errorStream ?: conn.inputStream)
            val raw = stream?.bufferedReader()?.use { it.readText() }.orEmpty()
            if (code !in 200..299) {
                val errMsg = runCatching {
                    JSONObject(raw).optJSONObject("error")?.optString("message")
                }.getOrNull()
                return@withContext Result.failure(
                    IllegalStateException("HTTP $code${if (!errMsg.isNullOrBlank()) ": $errMsg" else ""}")
                )
            }
            val body = JSONObject(raw)
            Result.success(body.getString("idToken"))
        } catch (e: Exception) {
            Result.failure(e)
        } finally {
            conn?.disconnect()
        }
    }
}
