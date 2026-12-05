package com.misfinanzas.app

import android.app.Notification
import android.content.ComponentName
import android.content.Context
import android.app.NotificationManager
import android.os.Build
import android.os.Handler
import android.os.Looper
import android.provider.Settings
import android.os.SystemClock
import android.service.notification.NotificationListenerService
import android.service.notification.StatusBarNotification
import java.util.UUID

class BankListener : NotificationListenerService() {
    companion object {
        @Volatile var connected = false
            private set
        @Volatile var lastRequestAt = 0L
            private set
        @Volatile var requestState = "idle"
            private set
        private var lastRequestElapsed = -30000L
        private var lastManualElapsed = -3000L
        @Volatile var lifecycle = "not_created"
            private set
        fun hasAccess(context: Context): Boolean {
            val component = ComponentName(context, BankListener::class.java)
            return if (Build.VERSION.SDK_INT >= 27) {
                context.getSystemService(NotificationManager::class.java).isNotificationListenerAccessGranted(component)
            } else {
                Settings.Secure.getString(context.contentResolver, "enabled_notification_listeners")
                    .orEmpty().split(':').any { ComponentName.unflattenFromString(it) == component }
            }
        }
        @Synchronized fun ensureBound(context: Context, manual: Boolean = false): String {
            if (!hasAccess(context)) { requestState = "permission"; return requestState }
            if (!BankRecovery.enabled(context)) { requestState = "paused"; return requestState }
            if (connected) { requestState = "connected"; return requestState }
            val now = SystemClock.elapsedRealtime()
            // Manual retries have their own cooldown; polling cannot consume it.
            if (manual && now - lastManualElapsed < 3000L) return "rate_limited"
            if (!manual && now - lastRequestElapsed < 30000L) return "rate_limited"
            if (manual) lastManualElapsed = now
            lastRequestElapsed = now
            lastRequestAt = System.currentTimeMillis()
            return try {
                requestState = "requested"
                requestRebind(ComponentName(context, BankListener::class.java))
                android.util.Log.i("MFDetector", "Rebind requested: manual=$manual")
                requestState
            } catch (e: Exception) {
                requestState = "failed"
                android.util.Log.w("MFDetector", "Rebind failed: ${e.javaClass.simpleName}")
                requestState
            }
        }
    }
    private val retryHandler = Handler(Looper.getMainLooper())
    private val retry = Runnable { if (!connected) BankRecovery.maintain(applicationContext) }
    private fun retryAfterDisconnect() {
        retryHandler.removeCallbacks(retry)
        if (!BankRecovery.enabled(this) || !hasAccess(this)) return
        BankRecovery.schedule(this)
        ensureBound(this, manual = true)
        // The persisted job covers process death; these retries cover brief disconnects.
        for (delay in listOf(5000L, 35000L, 70000L)) retryHandler.postDelayed(retry, delay)
    }
    override fun onCreate() {
        super.onCreate()
        lifecycle = "created"
        android.util.Log.i("MFDetector", "Listener created")
    }
    override fun onListenerConnected() {
        super.onListenerConnected()
        connected = true
        requestState = "connected"
        lifecycle = "connected"
        android.util.Log.i("MFDetector", "Listener connected")
        retryHandler.removeCallbacks(retry)
        if (BankRecovery.enabled(this)) {
            BankRecovery.schedule(this)
            try {
                val pending = activeNotifications.orEmpty().filter { FinancialEngine.allows(it.packageName) }
                android.util.Log.i("MFDetector", "Recovery scan: ${pending.size} active Yape notifications")
                pending.sortedBy { it.postTime }.forEach { captureYape(it, "recovery") }
            } catch (e: Exception) { android.util.Log.w("MFDetector", "Recovery scan failed: ${e.javaClass.simpleName}") }
        }
    }
    override fun onListenerDisconnected() {
        connected = false
        requestState = "disconnected"
        lifecycle = "disconnected"
        android.util.Log.i("MFDetector", "Listener disconnected")
        super.onListenerDisconnected()
        try { retryAfterDisconnect() } catch (_: Exception) { android.util.Log.w("MFDetector", "Rebind failed") }
    }
    override fun onDestroy() {
        connected = false
        requestState = "disconnected"
        lifecycle = "destroyed"
        android.util.Log.i("MFDetector", "Listener destroyed")
        retryHandler.removeCallbacks(retry)
        BankRecovery.maintain(applicationContext)
        super.onDestroy()
    }

    override fun onNotificationPosted(sbn: StatusBarNotification) {
        if (!FinancialEngine.allows(sbn.packageName)) return
        captureYape(sbn, "live")
    }
    private fun captureYape(sbn: StatusBarNotification, origin: String) {
        if (!FinancialEngine.allows(sbn.packageName) || !BankRecovery.enabled(this)) return
        if (sbn.notification.flags and Notification.FLAG_GROUP_SUMMARY != 0) return
        try {
            android.util.Log.i("MFDetector", "Allowed Yape event received: $origin")
            val extras = sbn.notification.extras ?: return
            val title = extras.getCharSequence(Notification.EXTRA_TITLE)?.toString().orEmpty()
            val candidates = listOf(
                extras.getCharSequence(Notification.EXTRA_TEXT)?.toString().orEmpty(),
                extras.getCharSequence(Notification.EXTRA_BIG_TEXT)?.toString().orEmpty(),
                extras.getCharSequenceArray(Notification.EXTRA_TEXT_LINES)?.joinToString(" ").orEmpty()
            )
            val event = candidates.asSequence().mapNotNull { FinancialEngine.parse(sbn.packageName, title, it) }.firstOrNull()
            android.util.Log.i("MFDetector", "Yape parser matched: ${event != null}")
            val id = UUID.nameUUIDFromBytes((sbn.key + "|" + sbn.postTime).toByteArray(Charsets.UTF_8)).toString()
            BankQueue.capture(this, id, event, sbn.postTime)
        } catch (_: Exception) {
            android.util.Log.w("MFDetector", "Local capture failed")
            getSharedPreferences("bank_diagnostic", MODE_PRIVATE).edit().putString("result", "No se pudo guardar el evento local").putLong("lastAt", System.currentTimeMillis()).apply()
        }
    }
}
