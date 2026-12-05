package com.misfinanzas.app

import android.content.Intent
import android.provider.Settings
import com.getcapacitor.JSObject
import com.getcapacitor.JSArray
import com.getcapacitor.Plugin
import com.getcapacitor.PluginCall
import com.getcapacitor.PluginMethod
import com.getcapacitor.annotation.CapacitorPlugin

@CapacitorPlugin(name = "BankDiagnostic")
class BankDiagnosticPlugin : Plugin() {
    private fun allowed() = BankListener.hasAccess(context)
    private fun runSafe(call: PluginCall, fn: () -> Unit) { try { fn() } catch (_: Exception) { call.reject("No se pudo acceder al detector local") } }
    @PluginMethod fun status(call: PluginCall) = runSafe(call) {
        val s = BankQueue.status(context, call.getString("owner").orEmpty())
        val permitted = allowed()
        if (permitted && s.optBoolean("enabled")) BankRecovery.maintain(context)
        call.resolve(JSObject(s.toString()).apply {
            put("allowed", permitted)
            put("connected", permitted && BankListener.connected)
            put("requestState", BankListener.requestState)
            put("lastRequestAt", BankListener.lastRequestAt)
            put("nativeDetectorVersion", "4.10.5")
            put("setupManufacturer", android.os.Build.MANUFACTURER.orEmpty())
            val power = context.getSystemService(android.content.Context.POWER_SERVICE) as android.os.PowerManager
            put("batteryExempt", if (android.os.Build.VERSION.SDK_INT >= 23) power.isIgnoringBatteryOptimizations(context.packageName) else true)
            put("recoveryScheduled", BankRecovery.scheduled(context))
            put("pipoReason", PipoNotifications.reason(context))
            put("lifecycle", BankListener.lifecycle)
            put("pipoEnabled", PipoNotifications.enabled(context))
            put("pipoAllowed", PipoNotifications.allowed(context))
        })
    }
    @PluginMethod fun enable(call: PluginCall) = runSafe(call) {
        if (call.getBoolean("enabled", false) == true) {
            if (!allowed()) { call.reject("Concede el permiso de Android"); return@runSafe }
            BankQueue.enable(context, call.getString("owner").orEmpty())
            BankRecovery.schedule(context)
            BankListener.ensureBound(context, manual = true)
        } else { val owner=call.getString("owner").orEmpty(); BankQueue.pause(context, owner) }
        call.resolve()
    }
    @PluginMethod fun reconnect(call: PluginCall) = runSafe(call) {
        if (!allowed()) { call.reject("Concede el permiso de Android"); return@runSafe }
        val owner = call.getString("owner").orEmpty()
        if (!BankQueue.status(context, owner).optBoolean("enabled")) { call.reject("Activa el detector primero"); return@runSafe }
        BankRecovery.schedule(context)
        val result = BankListener.ensureBound(context, manual = true)
        call.resolve(JSObject().apply { put("result", result); put("lastRequestAt", BankListener.lastRequestAt) })
    }
    @PluginMethod fun clearPending(call: PluginCall) = runSafe(call) { BankQueue.clearPending(context, call.getString("owner").orEmpty()); call.resolve() }
    @PluginMethod fun reconcile(call: PluginCall) = runSafe(call) { BankQueue.reconcile(context, call.getString("owner")); call.resolve() }
    @PluginMethod fun list(call: PluginCall) = runSafe(call) {
        val owner = call.getString("owner").orEmpty()
        if (BankQueue.status(context, owner).optBoolean("enabled")) BankRecovery.maintain(context)
        call.resolve(JSObject().apply { put("events", JSArray(BankQueue.list(context, owner).toString())) })
    }
    @PluginMethod fun ack(call: PluginCall) = runSafe(call) { BankQueue.ack(context, call.getString("owner").orEmpty(), call.getString("id").orEmpty()); call.resolve() }
    @PluginMethod fun configurePipo(call: PluginCall) = runSafe(call) {
        val owner = call.getString("owner").orEmpty()
        java.util.UUID.fromString(owner)
        val enabled = call.getBoolean("enabled", false) == true
        if (enabled && !BankQueue.status(context, owner).optBoolean("enabled")) { call.reject("Activa el detector primero"); return@runSafe }
        PipoNotifications.configure(context, enabled)
        if (enabled && android.os.Build.VERSION.SDK_INT >= 33 && androidx.core.content.ContextCompat.checkSelfPermission(context, android.Manifest.permission.POST_NOTIFICATIONS) != android.content.pm.PackageManager.PERMISSION_GRANTED) {
            activity.runOnUiThread { androidx.core.app.ActivityCompat.requestPermissions(activity, arrayOf(android.Manifest.permission.POST_NOTIFICATIONS), 621) }
        }
        call.resolve()
    }
    @PluginMethod fun testPipo(call: PluginCall) = runSafe(call) {
        val owner = call.getString("owner").orEmpty()
        if (!BankQueue.status(context, owner).optBoolean("enabled")) { call.reject("Activa el detector primero"); return@runSafe }
        val result = PipoNotifications.testNotice(context)
        call.resolve(JSObject().apply { put("result", result) })
    }
    @PluginMethod fun openBatterySettings(call: PluginCall) = runSafe(call) {
        activity.startActivity(Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, android.net.Uri.parse("package:" + context.packageName)))
        call.resolve()
    }
    @PluginMethod fun openPipoSettings(call: PluginCall) = runSafe(call) {
        val i = Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS).putExtra(Settings.EXTRA_APP_PACKAGE, context.packageName)
        if (android.os.Build.VERSION.SDK_INT >= 26) activity.startActivity(i) else activity.startActivity(Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, android.net.Uri.parse("package:" + context.packageName)))
        call.resolve()
    }
    @PluginMethod fun takePipoAction(call: PluginCall) {
        activity.runOnUiThread {
            try {
                val i = activity.intent
                val data = i?.data
                val parts = data?.pathSegments.orEmpty()
                if (i?.action != PipoNotifications.ACTION || data?.scheme != "mf-pipo" || data?.host != "event" || parts.size != 3) { call.resolve(JSObject()); return@runOnUiThread }
                // Only a matching signed-in account may open the event. No decision is made by this intent.
                val owner = call.getString("owner").orEmpty()
                if (owner.isEmpty()) { call.resolve(JSObject()); return@runOnUiThread }
                activity.setIntent(Intent(activity, MainActivity::class.java).setAction(Intent.ACTION_MAIN))
                if (parts[0] != owner || parts[2] !in listOf("accept", "review", "reject", "quick")) { call.resolve(JSObject()); return@runOnUiThread }
                java.util.UUID.fromString(parts[1])
                call.resolve(JSObject().apply { put("id", parts[1]); put("choice", if (i != null && PipoNotifications.validIntent(context, i)) parts[2] else "quick") })
            } catch (_: Exception) { call.reject("No se pudo abrir el aviso") }
        }
    }
    @PluginMethod fun cancelPipoNotice(call: PluginCall) = runSafe(call) {
        val id = call.getString("id").orEmpty(); java.util.UUID.fromString(id)
        PipoNotifications.cancel(context, id); call.resolve()
    }
    @PluginMethod fun openSettings(call: PluginCall) = runSafe(call) { activity.startActivity(Intent(Settings.ACTION_NOTIFICATION_LISTENER_SETTINGS)); call.resolve() }
}
