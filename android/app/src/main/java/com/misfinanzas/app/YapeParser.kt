package com.misfinanzas.app

import java.math.BigDecimal

internal object YapeParser {
    private val payment = Regex("""^\s*[^\r\n]{1,150}?\s+te envi[oó]\s+un pago por\s+S\s*/\s*([0-9]+(?:\.[0-9]{1,2})?)(?=\s|\.(?:\s|$)|$)""", RegexOption.IGNORE_CASE)
    private val forbidden = Regex("""verificaci[oó]n|contrase[nñ]a|otp|clave|pr[eé]stamo|promoci[oó]n|solicitud|rechaz|fallid|pendiente""", RegexOption.IGNORE_CASE)
    fun incoming(title: String, body: String): BigDecimal? {
        if (!title.trim().equals("Confirmación de Pago", ignoreCase = true)) return null
        // Only inspect the payment prefix. Never extract or persist security codes.
        val prefix = body.substringBefore(". El ", body).substringBefore(". el ").trim()
        if (forbidden.containsMatchIn(prefix)) return null
        val match = payment.find(prefix) ?: return null
        if (prefix.substring(match.range.last + 1).trim().trimEnd('.').isNotEmpty()) return null
        return match.groupValues[1].toBigDecimalOrNull()?.takeIf { it.signum() > 0 }?.setScale(2)
    }
}
