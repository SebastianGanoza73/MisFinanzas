package com.misfinanzas.app

import java.math.BigDecimal

internal data class BankEvent(val source: String, val type: String, val amount: String, val currency: String = "PEN")

internal object FinancialEngine {
    const val YAPE_PACKAGE = "com.bcp.innovacxion.yapeapp"
    fun allows(pkg: String): Boolean = pkg == YAPE_PACKAGE
    fun parse(pkg: String, title: String, body: String): BankEvent? {
        if (!allows(pkg)) return null
        val amount = YapeParser.incoming(title, body) ?: return null
        if (amount <= BigDecimal.ZERO || amount > BigDecimal("999999999999.99")) return null
        return BankEvent("Yape", "ingreso", amount.toPlainString())
    }
}
