package com.misfinanzas.app

import java.math.BigDecimal

// Debug only: synthetic format, not verified against BCP notifications.
object BcpExperimentalParser {
    data class Expense(val amount: BigDecimal, val currency: String)
    private val pattern = Regex("""^Realizaste un consumo por S/ ([0-9]{1,12}(?:[.,][0-9]{1,2})?) en Comercio ficticio\.$""")
    fun parse(title: String, body: String): Expense? {
        if (title != "Consumo de prueba") return null
        val match = pattern.matchEntire(body) ?: return null
        val amount = match.groupValues[1].replace(',', '.').toBigDecimalOrNull() ?: return null
        if (amount <= BigDecimal.ZERO || amount > BigDecimal("999999999999.99")) return null
        return Expense(amount.setScale(2), "PEN")
    }
}
