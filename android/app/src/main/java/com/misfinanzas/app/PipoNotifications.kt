package com.misfinanzas.app

import android.Manifest
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.net.Uri
import android.os.Build
import android.util.Log
import androidx.core.app.NotificationCompat
import androidx.core.app.NotificationManagerCompat
import androidx.core.content.ContextCompat
import java.util.UUID

internal object PipoNotifications {
    const val ACTION = "com.misfinanzas.app.PIPO_REVIEW"
    private const val CHANNEL = "pipo_bank_v21"
    private const val PREFIX = "pipo-bank:"
    private fun prefs(c: Context) = c.getSharedPreferences("pipo_notifications", Context.MODE_PRIVATE)
    fun enabled(c: Context) = prefs(c).getBoolean("enabled", false)
    fun allowed(c: Context): Boolean {
        if (Build.VERSION.SDK_INT >= 33 && ContextCompat.checkSelfPermission(c, Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED) return false
        val manager = c.getSystemService(NotificationManager::class.java)
        return NotificationManagerCompat.from(c).areNotificationsEnabled() && (Build.VERSION.SDK_INT < 26 || manager.getNotificationChannel(CHANNEL)?.importance != NotificationManager.IMPORTANCE_NONE)
    }
    private fun ensureChannel(c: Context) {
        if (Build.VERSION.SDK_INT >= 26) c.getSystemService(NotificationManager::class.java).createNotificationChannel(NotificationChannel(CHANNEL, "Movimientos detectados por PIPO", NotificationManager.IMPORTANCE_DEFAULT))
    }
    fun reason(c: Context): String {
        if (!enabled(c)) return "disabled"
        if (Build.VERSION.SDK_INT >= 33 && ContextCompat.checkSelfPermission(c, Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED) return "permission"
        if (!NotificationManagerCompat.from(c).areNotificationsEnabled()) return "app_blocked"
        if (Build.VERSION.SDK_INT >= 26 && c.getSystemService(NotificationManager::class.java).getNotificationChannel(CHANNEL)?.importance == NotificationManager.IMPORTANCE_NONE) return "channel_blocked"
        return "allowed"
    }
    private fun ready(c: Context): Boolean {
        if (enabled(c)) ensureChannel(c)
        val reason = reason(c)
        if (reason != "allowed") Log.i("MFDetector", "PIPO notice skipped: $reason")
        return reason == "allowed"
    }
    fun testNotice(c: Context): String {
        if (!ready(c)) return reason(c)
        return try {
            val notice = NotificationCompat.Builder(c, CHANNEL).setSmallIcon(android.R.drawable.ic_dialog_info)
                .setContentTitle("PIPO · Prueba de avisos").setContentText("¡Tus notificaciones están funcionando!")
                .setAutoCancel(true).setVisibility(NotificationCompat.VISIBILITY_PRIVATE).build()
            NotificationManagerCompat.from(c).notify("pipo-diagnostic-test", 1, notice)
            Log.i("MFDetector", "PIPO test notice submitted")
            "submitted"
        } catch (e: Exception) { Log.w("MFDetector", "PIPO test notice failed: ${e.javaClass.simpleName}"); "failed" }
    }
    fun configure(c: Context, on: Boolean) {
        if (on) ensureChannel(c)
        check(prefs(c).edit().putBoolean("enabled", on).commit())
        if (!on) cancelAll(c)
    }
    // A private per-install secret authenticates intents before quick approval.
    @Synchronized private fun intentSecret(c: Context): String {
        val existing = prefs(c).getString("intent_secret_v213", null)
        if (existing != null) return existing
        val created = UUID.randomUUID().toString() + UUID.randomUUID().toString()
        check(prefs(c).edit().putString("intent_secret_v213", created).commit())
        return created
    }
    fun validIntent(c: Context, i: Intent): Boolean {
        val supplied = i.getStringExtra("mf_pipo_proof") ?: return false
        return java.security.MessageDigest.isEqual(supplied.toByteArray(Charsets.UTF_8), intentSecret(c).toByteArray(Charsets.UTF_8))
    }
    private fun intent(c: Context, owner: String, id: String, choice: String): PendingIntent {
        val uri = Uri.Builder().scheme("mf-pipo").authority("event").appendPath(owner).appendPath(id).appendPath(choice).build()
        val i = Intent(c, MainActivity::class.java).setAction(ACTION).setData(uri).putExtra("mf_pipo_proof", intentSecret(c)).addFlags(Intent.FLAG_ACTIVITY_CLEAR_TOP or Intent.FLAG_ACTIVITY_SINGLE_TOP)
        return PendingIntent.getActivity(c, 0, i, PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE)
    }
    fun post(c: Context, owner: String, id: String, event: BankEvent) {
        require(event.currency == "PEN" && event.type in listOf("ingreso", "egreso") && event.source in listOf("Yape", "BCP", "Plin"))
        val incoming = event.type == "ingreso"
        val heading = if (incoming) "PIPO · Ingreso detectado" else "PIPO · Gasto detectado"
        val message = if (incoming) "Recibiste S/ ${event.amount} por ${event.source}. Toca para gestionar." else "Detecté un gasto de S/ ${event.amount} por ${event.source}. Toca para gestionar."
        if (!ready(c)) return
        UUID.fromString(owner); UUID.fromString(id)
        val publicVersion = NotificationCompat.Builder(c, CHANNEL).setSmallIcon(android.R.drawable.ic_dialog_info).setContentTitle("MisFinanzas · PIPO").setContentText("Tienes un aviso financiero").build()
        val builder = NotificationCompat.Builder(c, CHANNEL)
            .setSmallIcon(android.R.drawable.ic_dialog_info).setColor(0xff159d72.toInt())
            .setContentTitle(heading)
            .setContentText(message)
            .setStyle(NotificationCompat.BigTextStyle().bigText(message))
            .setVisibility(NotificationCompat.VISIBILITY_PRIVATE).setPublicVersion(publicVersion)
            .setAutoCancel(true).setOnlyAlertOnce(true).setPriority(NotificationCompat.PRIORITY_DEFAULT)
            .setContentIntent(intent(c, owner, id, "quick"))
        for ((label, choice) in listOf("Aceptar" to "accept", "Revisar" to "review", "Rechazar" to "reject")) {
            builder.addAction(NotificationCompat.Action.Builder(0, label, intent(c, owner, id, choice)).setAuthenticationRequired(true).build())
        }
        try { NotificationManagerCompat.from(c).notify(PREFIX + id, 1, builder.build()); Log.i("MFDetector", "PIPO notice submitted") } catch (e: Exception) { Log.w("MFDetector", "PIPO notice failed: ${e.javaClass.simpleName}") }
    }
    fun cancel(c: Context, id: String) { NotificationManagerCompat.from(c).cancel(PREFIX + id, 1) }
    fun cancelAll(c: Context) {
        val manager = c.getSystemService(NotificationManager::class.java)
        for (n in manager.activeNotifications) if (n.tag?.startsWith(PREFIX) == true) manager.cancel(n.tag, n.id)
    }
}
