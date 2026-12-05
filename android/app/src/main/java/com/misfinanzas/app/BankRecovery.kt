package com.misfinanzas.app

import android.app.job.JobInfo
import android.app.job.JobParameters
import android.app.job.JobScheduler
import android.app.job.JobService
import android.content.ComponentName
import android.content.Context
import android.util.Log

internal object BankRecovery {
    const val JOB_ID = 41042
    private fun scheduler(c: Context) = c.getSystemService(JobScheduler::class.java)
    fun enabled(c: Context) = c.getSharedPreferences("bank_diagnostic", Context.MODE_PRIVATE).getBoolean("enabled", false)
    fun scheduled(c: Context): Boolean = try { scheduler(c).getPendingJob(JOB_ID) != null } catch (_: Exception) { false }
    fun cancel(c: Context) { try { scheduler(c).cancel(JOB_ID) } catch (_: Exception) { Log.w("MFDetector", "Recovery cancellation failed") } }
    @Synchronized fun schedule(c: Context) {
        if (!enabled(c) || !BankListener.hasAccess(c)) { cancel(c); return }
        try {
            if (scheduled(c)) return
            val job = JobInfo.Builder(JOB_ID, ComponentName(c, BankRecoveryJob::class.java))
                .setPeriodic(15 * 60 * 1000L).setPersisted(true).build()
            val result = scheduler(c).schedule(job)
            Log.i("MFDetector", "Recovery job scheduled: " + (result == JobScheduler.RESULT_SUCCESS))
        } catch (e: Exception) { Log.w("MFDetector", "Recovery schedule failed: ${e.javaClass.simpleName}") }
    }
    @JvmStatic fun maintain(c: Context) {
        try {
            if (!enabled(c) || !BankListener.hasAccess(c)) { cancel(c); return }
            schedule(c)
            BankListener.ensureBound(c)
        } catch (e: Exception) { Log.w("MFDetector", "Recovery check failed: ${e.javaClass.simpleName}") }
    }
}

class BankRecoveryJob : JobService() {
    override fun onStartJob(params: JobParameters): Boolean {
        try {
            if (BankRecovery.enabled(this) && BankListener.hasAccess(this)) {
                Log.i("MFDetector", "Periodic recovery check; connected=${BankListener.connected}")
                BankListener.ensureBound(this)
            } else BankRecovery.cancel(this)
        } catch (e: Exception) { Log.w("MFDetector", "Periodic recovery failed: ${e.javaClass.simpleName}") }
        return false
    }
    override fun onStopJob(params: JobParameters) = false
}
