package com.misfinanzas.app

import android.app.Activity
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Intent
import android.os.Build
import android.os.Bundle
import android.graphics.Color
import android.widget.*
import android.view.ViewGroup
import androidx.core.app.NotificationCompat
import java.math.BigDecimal
import java.util.UUID

// Debug source set only. Never accesses real queue, session, or network.
class PipoLabActivity : Activity() {
    private val channel = "pipo_lab_debug"
    private val prefs by lazy { getSharedPreferences("pipo_lab_debug", MODE_PRIVATE) }
    private lateinit var panel: LinearLayout
    private lateinit var status: TextView
    private lateinit var source: Spinner
    private lateinit var kind: Spinner
    private lateinit var amount: EditText
    private lateinit var quick: CheckBox
    private val mint = Color.rgb(101,230,180)
    override fun onCreate(state: Bundle?) { super.onCreate(state); render(); handle(intent) }
    override fun onNewIntent(i: Intent) { super.onNewIntent(i); setIntent(i); handle(i) }
    private fun text(s: String, size: Float = 16f): TextView = TextView(this).apply { text=s; textSize=size; setTextColor(Color.WHITE); setPadding(0,12,0,12) }
    private fun button(s: String, action: () -> Unit) { panel.addView(Button(this).apply { text=s; setOnClickListener { action() } }) }
    private fun spinner(items: List<String>): Spinner = Spinner(this).apply { adapter=ArrayAdapter(this@PipoLabActivity, android.R.layout.simple_spinner_dropdown_item,items); panel.addView(this) }
    private fun render() {
        panel=LinearLayout(this).apply { orientation=LinearLayout.VERTICAL; setPadding(28,32,28,32); setBackgroundColor(Color.rgb(40,45,59)) }
        val scroll=ScrollView(this).apply { setBackgroundColor(Color.rgb(21,26,34)); addView(panel) }; setContentView(scroll)
        panel.addView(text("PIPO Developer Lab",26f).apply { setTextColor(mint) }); panel.addView(text("SIMULACIÓN · Sin dinero real · Solo compilación debug"))
        panel.addView(text("Origen")); source=spinner(listOf("Yape","BCP","Plin")); panel.addView(text("Tipo")); kind=spinner(listOf("Ingreso","Egreso"))
        panel.addView(text("Importe PEN")); amount=EditText(this).apply { inputType=8194; setText("0.30"); setTextColor(Color.WHITE) }; panel.addView(amount)
        quick=CheckBox(this).apply { text="Aprobación rápida ficticia"; setTextColor(Color.WHITE); isChecked=prefs.getBoolean("quick",false) }; panel.addView(quick)
        button("Generar prueba") { generate() }; button("Repetir mismo identificador") { val id=prefs.getString("id",null); if(id==null) show("Genera una prueba primero") else show("Duplicado ignorado · $id") }
        button("Aceptar prueba") { decide("accept") }; button("Revisar prueba") { decide("review") }; button("Rechazar prueba") { decide("reject") }
        button("Limpiar laboratorio") { manager().cancel("lab",71); prefs.edit().clear().apply(); show("Laboratorio limpio") }
        button("Volver a MisFinanzas") { finish() }; status=text("",16f); panel.addView(status); show(prefs.getString("state","Sin pruebas") ?: "Sin pruebas")
    }
    private fun show(s: String) { status.text=s }
    private fun manager()=getSystemService(NotificationManager::class.java)
    private fun generate() {
        val value=amount.text.toString().replace(',','.').toBigDecimalOrNull()
        if(value==null || value<=BigDecimal.ZERO || value>BigDecimal("999999999999.99") || value.scale()>2) { show("Importe inválido"); return }
        val bank=source.selectedItem.toString(); val type=kind.selectedItem.toString(); val formatted=value.setScale(2).toPlainString()
        val event = when {
            bank=="Yape" && type=="Ingreso" -> FinancialEngine.parse(FinancialEngine.YAPE_PACKAGE, "Confirmación de Pago", "Persona Ficticia te envió un pago por S/ $formatted.")
            bank=="BCP" && type=="Egreso" -> BcpExperimentalParser.parse("Consumo de prueba", "Realizaste un consumo por S/ $formatted en Comercio ficticio.")?.let { BankEvent("BCP", "egreso", it.amount.toPlainString(), it.currency) }
            bank=="Plin" -> PlinExperimentalParser.parse("Plin de prueba", "Simulación Plin: ${type.lowercase(java.util.Locale.ROOT)} por S/ $formatted.")
            else -> { show("Combinación no soportada"); return }
        }
        if(event==null || event.source!=bank || event.type!=type.lowercase(java.util.Locale.ROOT) || event.currency!="PEN" || event.amount.toBigDecimalOrNull()?.compareTo(value)!=0) { show("Falló el analizador $bank"); return }
        val id=UUID.randomUUID().toString()
        val msg="$bank · $type · S/ $formatted · ${if(bank=="Yape") "FinancialEngine Yape OK" else "Parser $bank experimental OK · formato ficticio"}"
        prefs.edit().putString("id",id).putString("state","Pendiente").putString("event",msg).putBoolean("quick",quick.isChecked).apply(); show("Pendiente · $msg")
        post(id,msg)
    }
    private fun pending(id:String, choice:String): PendingIntent {
        val i=Intent(this,PipoLabActivity::class.java).setData(android.net.Uri.parse("mf-pipo-lab://event/$id/$choice")).addFlags(Intent.FLAG_ACTIVITY_CLEAR_TOP or Intent.FLAG_ACTIVITY_SINGLE_TOP)
        return PendingIntent.getActivity(this,0,i,PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT)
    }
    private fun post(id:String,msg:String) {
        if(Build.VERSION.SDK_INT>=26) manager().createNotificationChannel(NotificationChannel(channel,"PIPO · Pruebas de desarrollo",NotificationManager.IMPORTANCE_DEFAULT))
        val b=NotificationCompat.Builder(this,channel).setSmallIcon(android.R.drawable.ic_dialog_info).setContentTitle("PIPO · SIMULACIÓN").setContentText(msg).setStyle(NotificationCompat.BigTextStyle().bigText(msg)).setVisibility(NotificationCompat.VISIBILITY_PRIVATE).setContentIntent(pending(id,"review")).setAutoCancel(true)
        listOf("Aceptar" to "accept","Revisar" to "review","Rechazar" to "reject").forEach { (label,choice)-> b.addAction(NotificationCompat.Action.Builder(0,label,pending(id,choice)).setAuthenticationRequired(true).build()) }
        if(!androidx.core.app.NotificationManagerCompat.from(this).areNotificationsEnabled()) { show("Evento generado; permiso de notificaciones desactivado"); return }
        try { manager().notify("lab",71,b.build()) } catch(e:SecurityException) { show("Evento generado; falta permiso de notificaciones") }
    }
    private fun handle(i:Intent?) { val u=i?.data ?: return; if(u.scheme!="mf-pipo-lab" || u.authority!="event" || u.pathSegments.size!=2) return; if(u.pathSegments[0]!=prefs.getString("id",null)) { show("Prueba antigua o inexistente"); return }; decide(u.pathSegments[1]) }
    private fun decide(choice:String) {
        val event=prefs.getString("event",null) ?: run { show("Genera una prueba primero"); return }
        if(prefs.getString("state","")!="Pendiente") { show("Ya resuelta · ${prefs.getString("state","")}"); return }
        fun resolve(state:String) { prefs.edit().putString("state",state).apply(); manager().cancel("lab",71); show("$state · $event · Sin efecto financiero") }
        when(choice) {
            "accept" -> if(prefs.getBoolean("quick",false)) resolve("Aceptada") else android.app.AlertDialog.Builder(this).setTitle("Aceptar simulación").setMessage(event).setPositiveButton("Aceptar") { _,_->resolve("Aceptada") }.setNegativeButton("Cancelar",null).show()
            "review" -> android.app.AlertDialog.Builder(this).setTitle("Revisar simulación").setMessage("$event\nCuenta y categoría ficticias. No se modifica dinero real.").setPositiveButton("Aceptar") { _,_->resolve("Aceptada") }.setNegativeButton("Volver",null).show()
            "reject" -> android.app.AlertDialog.Builder(this).setTitle("Rechazar simulación").setMessage(event).setPositiveButton("Rechazar") { _,_->resolve("Rechazada") }.setNegativeButton("Cancelar",null).show()
        }
    }
}
