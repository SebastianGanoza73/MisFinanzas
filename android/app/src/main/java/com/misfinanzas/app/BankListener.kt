package com.misfinanzas.app

import android.app.Notification
import android.service.notification.NotificationListenerService
import android.service.notification.StatusBarNotification
import java.security.MessageDigest

class BankListener : NotificationListenerService() {
    override fun onNotificationPosted(sbn: StatusBarNotification) {
        if (sbn.packageName != "com.bcp.innovacxion.yapeapp") return
        val prefs = getSharedPreferences("bank_diagnostic", MODE_PRIVATE)
        if (!prefs.getBoolean("enabled", false)) return
        if (sbn.notification.flags and Notification.FLAG_GROUP_SUMMARY != 0) return
        val extras = sbn.notification.extras ?: return
        val title = extras.getCharSequence(Notification.EXTRA_TITLE)?.toString().orEmpty()
        val body = (extras.getCharSequence(Notification.EXTRA_BIG_TEXT) ?: extras.getCharSequence(Notification.EXTRA_TEXT))?.toString().orEmpty()
        val amount = YapeParser.incoming(title, body)
        val key = MessageDigest.getInstance("SHA-256").digest((sbn.key + "|" + sbn.postTime).toByteArray()).joinToString("") { "%02x".format(it.toInt() and 255) }
        if (prefs.getString("lastKey", "") == key) return
        // Only keep the last diagnostic outcome, never raw notification content or names.
        prefs.edit().putString("lastKey", key).putLong("lastAt", System.currentTimeMillis())
            .putString("result", if (amount != null) "Reconocida: ingreso · S/ ${amount.toPlainString()}" else "Notificación de Yape recibida; formato no reconocido")
            .apply()
    }
}
