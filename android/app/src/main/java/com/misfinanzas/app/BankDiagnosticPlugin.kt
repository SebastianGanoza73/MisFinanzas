package com.misfinanzas.app

import android.content.Intent
import android.provider.Settings
import androidx.core.app.NotificationManagerCompat
import com.getcapacitor.JSObject
import com.getcapacitor.Plugin
import com.getcapacitor.PluginCall
import com.getcapacitor.PluginMethod
import com.getcapacitor.annotation.CapacitorPlugin

@CapacitorPlugin(name = "BankDiagnostic")
class BankDiagnosticPlugin : Plugin() {
    private fun prefs() = context.getSharedPreferences("bank_diagnostic", android.content.Context.MODE_PRIVATE)
    @PluginMethod fun status(call: PluginCall) {
        val allowed = NotificationManagerCompat.getEnabledListenerPackages(context).contains(context.packageName)
        val p = prefs()
        call.resolve(JSObject().apply {
            put("allowed", allowed); put("enabled", p.getBoolean("enabled", false))
            put("result", p.getString("result", "Sin eventos")); put("lastAt", p.getLong("lastAt", 0))
        })
    }
    @PluginMethod fun enable(call: PluginCall) {
        val enabled = call.getBoolean("enabled", false) == true
        prefs().edit().clear().putBoolean("enabled", enabled).apply()
        call.resolve()
    }
    @PluginMethod fun openSettings(call: PluginCall) {
        try { activity.startActivity(Intent(Settings.ACTION_NOTIFICATION_LISTENER_SETTINGS)); call.resolve() }
        catch (e: Exception) { call.reject("No se pudo abrir el acceso a notificaciones") }
    }
}
