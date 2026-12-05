package com.misfinanzas.app

import java.math.BigDecimal

// Debug only. Explicit fictional fixtures, not bank notification formats.
internal object PlinExperimentalParser {
    private val pattern = Regex("""^Simulación Plin: (ingreso|egreso) por S/ ([0-9]{1,12}(?:[.,][0-9]{1,2})?)\.$""")
    fun parse(title: String, body: String): BankEvent? {
        if (title != "Plin de prueba") return null
        val m = pattern.matchEntire(body) ?: return null
        val amount = m.groupValues[2].replace(',', '.').toBigDecimalOrNull() ?: return null
        if (amount <= BigDecimal.ZERO || amount > BigDecimal("999999999999.99")) return null
        return BankEvent("Plin", m.groupValues[1], amount.setScale(2).toPlainString())
    }
}
