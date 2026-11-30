package com.misfinanzas.app

import android.content.Intent
import android.provider.Settings
import androidx.core.app.NotificationManagerCompat
import com.getcapacitor.JSObject
import com.getcapacitor.JSArray
import com.getcapacitor.Plugin
import com.getcapacitor.PluginCall
import com.getcapacitor.PluginMethod
import com.getcapacitor.annotation.CapacitorPlugin

@CapacitorPlugin(name = "BankDiagnostic")
class BankDiagnosticPlugin : Plugin() {
    private fun allowed() = NotificationManagerCompat.getEnabledListenerPackages(context).contains(context.packageName)
    private fun runSafe(call: PluginCall, fn: () -> Unit) { try { fn() } catch (_: Exception) { call.reject("No se pudo acceder al detector local") } }
    @PluginMethod fun status(call: PluginCall) = runSafe(call) {
        val s = BankQueue.status(context, call.getString("owner").orEmpty())
        val permitted = allowed()
        if (permitted && s.optBoolean("enabled")) BankListener.ensureBound(context)
        call.resolve(JSObject(s.toString()).apply {
            put("allowed", permitted)
            put("connected", permitted && BankListener.connected)
        })
    }
    @PluginMethod fun enable(call: PluginCall) = runSafe(call) {
        if (call.getBoolean("enabled", false) == true) {
            if (!allowed()) { call.reject("Concede el permiso de Android"); return@runSafe }
            BankQueue.enable(context, call.getString("owner").orEmpty())
            BankListener.ensureBound(context)
        } else BankQueue.pause(context, call.getString("owner").orEmpty())
        call.resolve()
    }
    @PluginMethod fun reconnect(call: PluginCall) = runSafe(call) {
        if (!allowed()) { call.reject("Concede el permiso de Android"); return@runSafe }
        BankListener.ensureBound(context)
        call.resolve()
    }
    @PluginMethod fun clearPending(call: PluginCall) = runSafe(call) { BankQueue.clearPending(context, call.getString("owner").orEmpty()); call.resolve() }
    @PluginMethod fun reconcile(call: PluginCall) = runSafe(call) { BankQueue.reconcile(context, call.getString("owner")); call.resolve() }
    @PluginMethod fun list(call: PluginCall) = runSafe(call) {
        call.resolve(JSObject().apply { put("events", JSArray(BankQueue.list(context, call.getString("owner").orEmpty()).toString())) })
    }
    @PluginMethod fun ack(call: PluginCall) = runSafe(call) { BankQueue.ack(context, call.getString("owner").orEmpty(), call.getString("id").orEmpty()); call.resolve() }
    @PluginMethod fun openSettings(call: PluginCall) = runSafe(call) { activity.startActivity(Intent(Settings.ACTION_NOTIFICATION_LISTENER_SETTINGS)); call.resolve() }
}
