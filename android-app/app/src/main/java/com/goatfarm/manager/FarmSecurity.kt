package com.goatfarm.manager

import android.content.Context
import android.security.keystore.KeyGenParameterSpec
import android.security.keystore.KeyProperties
import org.json.JSONObject
import java.security.KeyStore
import java.security.MessageDigest
import java.security.SecureRandom
import java.util.Base64
import java.util.UUID
import javax.crypto.Cipher
import javax.crypto.KeyGenerator
import javax.crypto.SecretKey
import javax.crypto.SecretKeyFactory
import javax.crypto.spec.GCMParameterSpec
import javax.crypto.spec.PBEKeySpec

enum class ProtectedMutationKind {
    EDIT,
    UPDATE,
    TRANSFER,
    BULK_UPDATE,
    DELETE,
    RESTORE,
    RESET,
    SECURITY_CHANGE,
    SETTINGS_CHANGE
}

data class ProtectedMutationToken(
    val id: String,
    val kind: ProtectedMutationKind,
    val issuedAtMs: Long,
    val expiresAtMs: Long,
    val used: Boolean = false
)

data class PinVaultState(
    val configured: Boolean,
    val pinLength: Int,
    val hasRecoveryQuestion: Boolean,
    val recoveryQuestion: String,
    val failedAttempts: Int,
    val lockoutUntilMs: Long,
    val lockoutTier: Int,
    val createdAtMs: Long,
    val updatedAtMs: Long,
    val lastVerifiedAtMs: Long
)

sealed class PinVerifyResult {
    data class Success(val token: ProtectedMutationToken) : PinVerifyResult()
    data class Invalid(val failedAttempts: Int, val remainingBeforeLock: Int) : PinVerifyResult()
    data class LockedOut(val remainingSeconds: Long, val failedAttempts: Int) : PinVerifyResult()
    object NotConfigured : PinVerifyResult()
}

object FarmSecurity {
    private const val ANDROID_KEYSTORE = "AndroidKeyStore"
    private const val ALIAS = "TusharAgroFarmVaultKey"
    private const val PREFS_NAME = "tushar_secure_vault"
    private const val PIN_VAULT_PREFS = "tushar_agro_pin_vault_v1"
    private const val PIN_VAULT_KEY = "pin_vault_payload_v1"
    private const val PBKDF2_ITERATIONS = 120_000
    private const val SALT_BYTES = 16
    private const val HASH_BITS = 256
    private const val MAX_ATTEMPTS_BEFORE_LOCK = 5
    private val BACKOFF_SECONDS = longArrayOf(30L, 60L, 120L, 300L, 900L)

    private val secureRandom = SecureRandom()
    private val activeTokens = HashMap<String, ProtectedMutationToken>()

    fun sha256(input: String): String {
        val digest = MessageDigest.getInstance("SHA-256").digest(input.toByteArray(Charsets.UTF_8))
        return digest.joinToString("") { "%02x".format(it) }
    }

    fun isValidPinFormat(pin: String): Boolean {
        return pin.matches(Regex("^\\d{4}$")) || pin.matches(Regex("^\\d{6}$"))
    }

    private fun getOrCreateKey(): SecretKey {
        val ks = KeyStore.getInstance(ANDROID_KEYSTORE).apply { load(null) }
        val existing = ks.getKey(ALIAS, null) as? SecretKey
        if (existing != null) return existing
        val kg = KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES, ANDROID_KEYSTORE)
        kg.init(
            KeyGenParameterSpec.Builder(
                ALIAS,
                KeyProperties.PURPOSE_ENCRYPT or KeyProperties.PURPOSE_DECRYPT
            )
                .setBlockModes(KeyProperties.BLOCK_MODE_GCM)
                .setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE)
                .build()
        )
        return kg.generateKey()
    }

    fun saveSecret(context: Context, keyName: String, plainValue: String) {
        val cipher = Cipher.getInstance("AES/GCM/NoPadding")
        cipher.init(Cipher.ENCRYPT_MODE, getOrCreateKey())
        val encrypted = cipher.doFinal(plainValue.toByteArray(Charsets.UTF_8))
        val encoded = Base64.getEncoder().encodeToString(cipher.iv + encrypted)
        context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
            .edit()
            .putString(keyName, encoded)
            .apply()
    }

    fun readSecret(context: Context, keyName: String): String? {
        val raw = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
            .getString(keyName, null) ?: return null
        return try {
            val bytes = Base64.getDecoder().decode(raw)
            val iv = bytes.copyOfRange(0, 12)
            val data = bytes.copyOfRange(12, bytes.size)
            val cipher = Cipher.getInstance("AES/GCM/NoPadding")
            cipher.init(Cipher.DECRYPT_MODE, getOrCreateKey(), GCMParameterSpec(128, iv))
            String(cipher.doFinal(data), Charsets.UTF_8)
        } catch (_: Exception) {
            null
        }
    }

    // Isolated PBKDF2-SHA256 Master PIN Vault (completely separate from exportable farm_documents)
    private fun generateSaltBase64(): String {
        val salt = ByteArray(SALT_BYTES)
        secureRandom.nextBytes(salt)
        return Base64.getEncoder().encodeToString(salt)
    }

    fun pbkdf2HashBase64(secret: String, saltBase64: String): String {
        val salt = Base64.getDecoder().decode(saltBase64)
        val spec = PBEKeySpec(secret.toCharArray(), salt, PBKDF2_ITERATIONS, HASH_BITS)
        val factory = SecretKeyFactory.getInstance("PBKDF2WithHmacSHA256")
        val bytes = factory.generateSecret(spec).encoded
        spec.clearPassword()
        return Base64.getEncoder().encodeToString(bytes)
    }

    private fun constantTimeEquals(aBase64: String, bBase64: String): Boolean {
        val a = runCatching { Base64.getDecoder().decode(aBase64) }.getOrNull() ?: return false
        val b = runCatching { Base64.getDecoder().decode(bBase64) }.getOrNull() ?: return false
        return MessageDigest.isEqual(a, b)
    }

    private fun generateBackupCode(): String {
        val alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"
        fun chunk(): String = (1..4).map { alphabet[secureRandom.nextInt(alphabet.length)] }.joinToString("")
        return "TAF-${chunk()}-${chunk()}"
    }

    private fun saveEncryptedPinVaultJson(context: Context, json: JSONObject) {
        val cipher = Cipher.getInstance("AES/GCM/NoPadding")
        cipher.init(Cipher.ENCRYPT_MODE, getOrCreateKey())
        val encrypted = cipher.doFinal(json.toString().toByteArray(Charsets.UTF_8))
        val encoded = Base64.getEncoder().encodeToString(cipher.iv + encrypted)
        context.getSharedPreferences(PIN_VAULT_PREFS, Context.MODE_PRIVATE)
            .edit()
            .putString(PIN_VAULT_KEY, encoded)
            .commit()
    }

    private fun readEncryptedPinVaultJson(context: Context): JSONObject? {
        val raw = context.getSharedPreferences(PIN_VAULT_PREFS, Context.MODE_PRIVATE)
            .getString(PIN_VAULT_KEY, null) ?: return null
        return try {
            val bytes = Base64.getDecoder().decode(raw)
            val iv = bytes.copyOfRange(0, 12)
            val data = bytes.copyOfRange(12, bytes.size)
            val cipher = Cipher.getInstance("AES/GCM/NoPadding")
            cipher.init(Cipher.DECRYPT_MODE, getOrCreateKey(), GCMParameterSpec(128, iv))
            JSONObject(String(cipher.doFinal(data), Charsets.UTF_8))
        } catch (_: Exception) {
            null
        }
    }

    fun getPinState(context: Context): PinVaultState {
        val v = readEncryptedPinVaultJson(context)
        if (v == null || !v.optBoolean("configured", false)) {
            return PinVaultState(
                configured = false,
                pinLength = 4,
                hasRecoveryQuestion = false,
                recoveryQuestion = "",
                failedAttempts = 0,
                lockoutUntilMs = 0L,
                lockoutTier = 0,
                createdAtMs = 0L,
                updatedAtMs = 0L,
                lastVerifiedAtMs = 0L
            )
        }
        val rq = v.optString("recoveryQuestion", "")
        return PinVaultState(
            configured = true,
            pinLength = v.optInt("pinLength", 4),
            hasRecoveryQuestion = rq.isNotBlank(),
            recoveryQuestion = rq,
            failedAttempts = v.optInt("failedAttempts", 0),
            lockoutUntilMs = v.optLong("lockoutUntilMs", 0L),
            lockoutTier = v.optInt("lockoutTier", 0),
            createdAtMs = v.optLong("createdAtMs", 0L),
            updatedAtMs = v.optLong("updatedAtMs", 0L),
            lastVerifiedAtMs = v.optLong("lastVerifiedAtMs", 0L)
        )
    }

    fun getLockoutRemainingSeconds(context: Context, nowMs: Long = System.currentTimeMillis()): Long {
        val st = getPinState(context)
        if (st.lockoutUntilMs <= nowMs) return 0L
        return ((st.lockoutUntilMs - nowMs) + 999L) / 1000L
    }

    fun createMasterPin(
        context: Context,
        pin: String,
        recoveryQuestion: String = "",
        recoveryAnswer: String = ""
    ): Result<String> {
        if (!isValidPinFormat(pin)) {
            return Result.failure(IllegalArgumentException("PIN must be 4 or 6 digits"))
        }
        val existing = getPinState(context)
        if (existing.configured) {
            return Result.failure(IllegalStateException("Security PIN already configured; use Change PIN"))
        }
        val salt = generateSaltBase64()
        val pinHash = pbkdf2HashBase64(pin, salt)
        val backupCode = generateBackupCode()
        val backupSalt = generateSaltBase64()
        val backupHash = pbkdf2HashBase64(backupCode.trim().uppercase(), backupSalt)
        val now = System.currentTimeMillis()

        val json = JSONObject()
            .put("configured", true)
            .put("pinLength", pin.length)
            .put("pinSalt", salt)
            .put("pinHash", pinHash)
            .put("backupCodeSalt", backupSalt)
            .put("backupCodeHash", backupHash)
            .put("failedAttempts", 0)
            .put("lockoutUntilMs", 0L)
            .put("lockoutTier", 0)
            .put("createdAtMs", now)
            .put("updatedAtMs", now)
            .put("lastVerifiedAtMs", 0L)

        if (recoveryQuestion.isNotBlank() && recoveryAnswer.isNotBlank()) {
            val ansSalt = generateSaltBase64()
            val ansHash = pbkdf2HashBase64(recoveryAnswer.trim().lowercase(), ansSalt)
            json.put("recoveryQuestion", recoveryQuestion.trim())
                .put("recoveryAnswerSalt", ansSalt)
                .put("recoveryAnswerHash", ansHash)
        }
        saveEncryptedPinVaultJson(context, json)
        return Result.success(backupCode)
    }

    fun verifyMasterPin(
        context: Context,
        pin: String,
        kind: ProtectedMutationKind = ProtectedMutationKind.EDIT
    ): PinVerifyResult {
        val vault = readEncryptedPinVaultJson(context)
        if (vault == null || !vault.optBoolean("configured", false)) {
            return PinVerifyResult.NotConfigured
        }
        val now = System.currentTimeMillis()
        val lockUntil = vault.optLong("lockoutUntilMs", 0L)
        if (lockUntil > now) {
            val remSec = ((lockUntil - now) + 999L) / 1000L
            return PinVerifyResult.LockedOut(remSec, vault.optInt("failedAttempts", 0))
        }

        val salt = vault.optString("pinSalt", "")
        val expectedHash = vault.optString("pinHash", "")
        val candidateHash = pbkdf2HashBase64(pin, salt)
        if (constantTimeEquals(candidateHash, expectedHash)) {
            vault.put("failedAttempts", 0)
            vault.put("lockoutUntilMs", 0L)
            vault.put("lockoutTier", 0)
            vault.put("lastVerifiedAtMs", now)
            saveEncryptedPinVaultJson(context, vault)
            val token = issueProtectedToken(kind)
            return PinVerifyResult.Success(token)
        }

        val nextAttempts = vault.optInt("failedAttempts", 0) + 1
        vault.put("failedAttempts", nextAttempts)
        if (nextAttempts >= MAX_ATTEMPTS_BEFORE_LOCK) {
            val tier = vault.optInt("lockoutTier", 0)
            val lockSec = BACKOFF_SECONDS[tier.coerceIn(0, BACKOFF_SECONDS.lastIndex)]
            vault.put("lockoutUntilMs", now + lockSec * 1000L)
            vault.put("lockoutTier", (tier + 1).coerceAtMost(BACKOFF_SECONDS.lastIndex))
            saveEncryptedPinVaultJson(context, vault)
            return PinVerifyResult.LockedOut(lockSec, nextAttempts)
        }
        saveEncryptedPinVaultJson(context, vault)
        return PinVerifyResult.Invalid(nextAttempts, MAX_ATTEMPTS_BEFORE_LOCK - nextAttempts)
    }

    fun changeMasterPin(
        context: Context,
        currentPin: String,
        newPin: String
    ): Result<Unit> {
        if (!isValidPinFormat(newPin)) {
            return Result.failure(IllegalArgumentException("New PIN must be 4 or 6 digits"))
        }
        if (currentPin == newPin) {
            return Result.failure(IllegalArgumentException("New PIN must differ from current PIN"))
        }
        val verified = verifyMasterPin(context, currentPin, ProtectedMutationKind.SECURITY_CHANGE)
        return when (verified) {
            is PinVerifyResult.Success -> {
                consumeProtectedToken(verified.token.id, ProtectedMutationKind.SECURITY_CHANGE)
                val vault = readEncryptedPinVaultJson(context)
                    ?: return Result.failure(IllegalStateException("Vault missing"))
                val nextSalt = generateSaltBase64()
                val nextHash = pbkdf2HashBase64(newPin, nextSalt)
                val now = System.currentTimeMillis()
                vault.put("pinLength", newPin.length)
                vault.put("pinSalt", nextSalt)
                vault.put("pinHash", nextHash)
                vault.put("updatedAtMs", now)
                saveEncryptedPinVaultJson(context, vault)
                Result.success(Unit)
            }
            is PinVerifyResult.LockedOut -> Result.failure(IllegalStateException("Locked out for ${verified.remainingSeconds}s"))
            is PinVerifyResult.Invalid -> Result.failure(IllegalArgumentException("Current PIN incorrect (${verified.remainingBeforeLock} left)"))
            PinVerifyResult.NotConfigured -> Result.failure(IllegalStateException("PIN not configured"))
        }
    }

    fun recoverAndResetPin(
        context: Context,
        credential: String,
        newPin: String
    ): Result<String> {
        if (!isValidPinFormat(newPin)) {
            return Result.failure(IllegalArgumentException("New PIN must be 4 or 6 digits"))
        }
        val vault = readEncryptedPinVaultJson(context)
            ?: return Result.failure(IllegalStateException("PIN not configured"))

        val normCode = credential.trim().uppercase()
        val normAns = credential.trim().lowercase()
        val codeOk = constantTimeEquals(
            pbkdf2HashBase64(normCode, vault.optString("backupCodeSalt", "")),
            vault.optString("backupCodeHash", "")
        )
        val ansSalt = vault.optString("recoveryAnswerSalt", "")
        val ansHash = vault.optString("recoveryAnswerHash", "")
        val ansOk = ansSalt.isNotBlank() && ansHash.isNotBlank() &&
            constantTimeEquals(pbkdf2HashBase64(normAns, ansSalt), ansHash)

        if (!codeOk && !ansOk) {
            return Result.failure(IllegalArgumentException("Recovery backup code or answer mismatch"))
        }

        val nextSalt = generateSaltBase64()
        val nextHash = pbkdf2HashBase64(newPin, nextSalt)
        val freshBackup = generateBackupCode()
        val freshBackupSalt = generateSaltBase64()
        val freshBackupHash = pbkdf2HashBase64(freshBackup, freshBackupSalt)
        val now = System.currentTimeMillis()

        vault.put("pinLength", newPin.length)
        vault.put("pinSalt", nextSalt)
        vault.put("pinHash", nextHash)
        vault.put("backupCodeSalt", freshBackupSalt)
        vault.put("backupCodeHash", freshBackupHash)
        vault.put("failedAttempts", 0)
        vault.put("lockoutUntilMs", 0L)
        vault.put("lockoutTier", 0)
        vault.put("updatedAtMs", now)
        saveEncryptedPinVaultJson(context, vault)
        return Result.success(freshBackup)
    }

    fun issueProtectedToken(kind: ProtectedMutationKind): ProtectedMutationToken {
        val now = System.currentTimeMillis()
        val token = ProtectedMutationToken(
            id = "PMT-${UUID.randomUUID()}",
            kind = kind,
            issuedAtMs = now,
            expiresAtMs = now + 90_000L,
            used = false
        )
        synchronized(activeTokens) {
            activeTokens[token.id] = token
        }
        return token
    }

    fun consumeProtectedToken(tokenId: String?, expectedKind: ProtectedMutationKind? = null): Boolean {
        if (tokenId.isNullOrBlank()) return false
        synchronized(activeTokens) {
            val tok = activeTokens[tokenId] ?: return false
            val now = System.currentTimeMillis()
            if (tok.used || tok.expiresAtMs < now) {
                activeTokens.remove(tokenId)
                return false
            }
            if (expectedKind != null && tok.kind != expectedKind && tok.kind != ProtectedMutationKind.EDIT) {
                return false
            }
            activeTokens.remove(tokenId)
            return true
        }
    }

    fun sanitizeSnapshotJsonForExport(root: JSONObject): JSONObject {
        val copy = JSONObject(root.toString())
        val security = copy.optJSONObject("security")
        if (security != null) {
            security.remove("pinHash")
            security.remove("pinSalt")
            security.remove("recoveryAnswerHash")
            security.remove("backupCodeHash")
            security.remove("vault")
        }
        copy.remove("pinVault")
        copy.remove("secrets")
        return copy
    }
}
