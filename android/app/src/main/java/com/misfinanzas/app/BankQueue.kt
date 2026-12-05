package com.misfinanzas.app

import android.content.Context
import android.security.keystore.KeyGenParameterSpec
import android.security.keystore.KeyProperties
import android.util.Base64
import org.json.JSONArray
import org.json.JSONObject
import java.security.KeyStore
import java.util.UUID
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale
import java.util.TimeZone
import javax.crypto.Cipher
import javax.crypto.KeyGenerator
import javax.crypto.SecretKey
import javax.crypto.spec.GCMParameterSpec

internal object BankQueue {
    private const val ALIAS = "misfinanzas_bank_queue_v2"
    private fun prefs(c: Context) = c.getSharedPreferences("bank_queue_v2", Context.MODE_PRIVATE)
    private fun diagnostic(c: Context) = c.getSharedPreferences("bank_diagnostic", Context.MODE_PRIVATE)
    private fun key(): SecretKey {
        val ks = KeyStore.getInstance("AndroidKeyStore").apply { load(null) }
        (ks.getKey(ALIAS, null) as? SecretKey)?.let { return it }
        return KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES, "AndroidKeyStore").apply {
            init(KeyGenParameterSpec.Builder(ALIAS, KeyProperties.PURPOSE_ENCRYPT or KeyProperties.PURPOSE_DECRYPT)
                .setBlockModes(KeyProperties.BLOCK_MODE_GCM).setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE).build())
        }.generateKey()
    }
    private fun read(c: Context): JSONObject {
        val blob = prefs(c).getString("blob", null) ?: return JSONObject()
        val parts = blob.split(":", limit = 2)
        val cipher = Cipher.getInstance("AES/GCM/NoPadding")
        cipher.init(Cipher.DECRYPT_MODE, key(), GCMParameterSpec(128, Base64.decode(parts[0], Base64.NO_WRAP)))
        return JSONObject(String(cipher.doFinal(Base64.decode(parts[1], Base64.NO_WRAP)), Charsets.UTF_8))
    }
    private fun save(c: Context, state: JSONObject) {
        val cipher = Cipher.getInstance("AES/GCM/NoPadding")
        cipher.init(Cipher.ENCRYPT_MODE, key())
        val blob = Base64.encodeToString(cipher.iv, Base64.NO_WRAP) + ":" + Base64.encodeToString(cipher.doFinal(state.toString().toByteArray(Charsets.UTF_8)), Base64.NO_WRAP)
        check(prefs(c).edit().putString("blob", blob).commit())
    }
    @Synchronized fun enable(c: Context, owner: String) {
        UUID.fromString(owner)
        val old = read(c)
        if (old.has("owner") && old.optString("owner") != owner) { PipoNotifications.configure(c, false); diagnostic(c).edit().clear().commit() }
        val state = if (old.optString("owner") == owner) old else JSONObject().put("owner", owner).put("events", JSONArray()).put("seen", JSONArray())
        if (!state.optBoolean("enabled") || !state.has("since")) state.put("since", System.currentTimeMillis())
        state.put("enabled", true)
        save(c, state)
        check(diagnostic(c).edit().putBoolean("enabled", true).commit())
    }
    @Synchronized fun pause(c: Context, owner: String) {
        val s = read(c)
        check(owner.isNotEmpty() && s.optString("owner") == owner)
        s.put("enabled", false)
        save(c, s)
        check(diagnostic(c).edit().putBoolean("enabled", false).commit())
        BankRecovery.cancel(c)
        PipoNotifications.cancelAll(c)
    }
    @Synchronized fun clearPending(c: Context, owner: String) {
        val s = read(c)
        check(owner.isNotEmpty() && s.optString("owner") == owner)
        s.put("events", JSONArray())
        save(c, s)
        PipoNotifications.cancelAll(c)
    }
    @Synchronized fun clear(c: Context) {
        check(prefs(c).edit().clear().commit())
        diagnostic(c).edit().clear().commit()
        BankRecovery.cancel(c)
        PipoNotifications.configure(c, false)
    }
    @Synchronized fun reconcile(c: Context, owner: String?) {
        val state = read(c)
        if (state.has("owner") && state.optString("owner") != owner) clear(c)
    }
    @Synchronized fun status(c: Context, owner: String): JSONObject {
        val s = read(c)
        val matches = owner.isNotEmpty() && s.optString("owner") == owner
        return JSONObject().put("enabled", matches && s.optBoolean("enabled"))
            .put("queued", if (matches) s.optJSONArray("events")?.length() ?: 0 else 0)
            .put("result", if (matches) diagnostic(c).getString("result", "Sin eventos") else "Sin eventos")
            .put("lastAt", if (matches) diagnostic(c).getLong("lastAt", 0) else 0)
    }
    @Synchronized fun capture(c: Context, id: String, event: BankEvent?, posted: Long) {
        val s = read(c)
        if (!s.optBoolean("enabled") || posted < s.optLong("since")) { android.util.Log.i("MFDetector", "Capture skipped: outside authorized interval"); return }
        val events = s.optJSONArray("events") ?: JSONArray()
        val seen = s.optJSONArray("seen") ?: JSONArray()
        if ((0 until seen.length()).any { seen.optString(it) == id } || (0 until events.length()).any { events.optJSONObject(it)?.optString("id") == id }) { android.util.Log.i("MFDetector", "Capture skipped: duplicate notification"); return }
        var result = "Notificación de Yape recibida; formato no reconocido"
        if (event != null) {
            val amount = event.amount
            if (events.length() >= 200) { result = "Cola llena; revisa y sincroniza los ingresos"; android.util.Log.w("MFDetector", "Capture skipped: queue full") }
            else {
                val date = SimpleDateFormat("yyyy-MM-dd", Locale.US).apply { timeZone = TimeZone.getTimeZone("America/Lima") }.format(Date(posted))
                events.put(JSONObject().put("id", id).put("amount", amount).put("date", date).put("source", event.source).put("type", event.type).put("currency", event.currency).put("posted", posted))
                seen.put(id)
                while (seen.length() > 1000) seen.remove(0)
                s.put("events", events).put("seen", seen)
                save(c, s)
                result = "Reconocida: ingreso · S/ $amount"
                android.util.Log.i("MFDetector", "Capture saved; queued=${events.length()}")
                try { PipoNotifications.post(c, s.optString("owner"), id, event) } catch (_: Exception) { android.util.Log.w("MFDetector", "PIPO notice failed") }
            }
        }
        if (event == null) android.util.Log.i("MFDetector", "Capture skipped: unsupported format")
        diagnostic(c).edit().putString("result", result).putLong("lastAt", System.currentTimeMillis()).apply()
    }
    @Synchronized fun list(c: Context, owner: String): JSONArray {
        val s = read(c)
        return if (owner.isNotEmpty() && s.optString("owner") == owner  ) s.optJSONArray("events") ?: JSONArray() else JSONArray()
    }
    @Synchronized fun ack(c: Context, owner: String, id: String) {
        val s = read(c)
        if (s.optString("owner") != owner) return
        val events = s.optJSONArray("events") ?: return
        for (i in 0 until events.length()) if (events.optJSONObject(i)?.optString("id") == id) { events.remove(i); save(c, s); return }
    }
}
