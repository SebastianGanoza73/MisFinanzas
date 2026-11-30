package com.misfinanzas.app

import android.app.Notification
import android.content.ComponentName
import android.content.Context
import android.os.SystemClock
import androidx.core.app.NotificationManagerCompat
import android.service.notification.NotificationListenerService
import android.service.notification.StatusBarNotification
import java.util.UUID

class BankListener : NotificationListenerService() {
    companion object {
        @Volatile var connected = false
            private set
        private var lastRequest = -30000L
        @Synchronized fun ensureBound(context: Context) {
            if (connected || !NotificationManagerCompat.getEnabledListenerPackages(context).contains(context.packageName)) return
            val now = SystemClock.elapsedRealtime()
            if (now - lastRequest < 30000L) return
            lastRequest = now
            requestRebind(ComponentName(context, BankListener::class.java))
        }
    }
    override fun onListenerConnected() {
        super.onListenerConnected()
        connected = true
    }
    override fun onListenerDisconnected() {
        connected = false
        super.onListenerDisconnected()
        if (getSharedPreferences("bank_diagnostic", MODE_PRIVATE).getBoolean("enabled", false)) {
            try { ensureBound(this) } catch (_: Exception) { android.util.Log.w("MFDetector", "Rebind failed") }
        }
    }
    override fun onDestroy() {
        connected = false
        super.onDestroy()
    }

    override fun onNotificationPosted(sbn: StatusBarNotification) {
        if (sbn.packageName != "com.bcp.innovacxion.yapeapp") return
        if (!getSharedPreferences("bank_diagnostic", MODE_PRIVATE).getBoolean("enabled", false)) return
        if (sbn.notification.flags and Notification.FLAG_GROUP_SUMMARY != 0) return
        try {
            android.util.Log.i("MFDetector", "Allowed Yape event received")
            val extras = sbn.notification.extras ?: return
            val title = extras.getCharSequence(Notification.EXTRA_TITLE)?.toString().orEmpty()
            val body = (extras.getCharSequence(Notification.EXTRA_BIG_TEXT) ?: extras.getCharSequence(Notification.EXTRA_TEXT))?.toString().orEmpty()
            val amount = YapeParser.incoming(title, body)?.takeIf { it <= java.math.BigDecimal("999999999999.99") }
            val id = UUID.nameUUIDFromBytes((sbn.key + "|" + sbn.postTime).toByteArray(Charsets.UTF_8)).toString()
            BankQueue.capture(this, id, amount?.toPlainString(), sbn.postTime)
        } catch (_: Exception) {
            android.util.Log.w("MFDetector", "Local capture failed")
            getSharedPreferences("bank_diagnostic", MODE_PRIVATE).edit().putString("result", "No se pudo guardar el evento local").putLong("lastAt", System.currentTimeMillis()).apply()
        }
    }
}
