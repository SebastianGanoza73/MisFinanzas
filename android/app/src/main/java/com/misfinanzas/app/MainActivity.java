package com.misfinanzas.app;

import android.os.Build;
import android.os.Bundle;
import android.util.Log;
import android.webkit.WebView;
import android.window.OnBackInvokedCallback;
import android.window.OnBackInvokedDispatcher;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    private static final String TAG = "MFBack";
    private OnBackInvokedCallback platformBack;
    private boolean backPending;
    private long backRequest;

    @Override public void onCreate(Bundle savedInstanceState) {
        registerPlugin(BankDiagnosticPlugin.class);
        registerPlugin(ReceiptScanPlugin.class);
        registerPlugin(SessionSecurityPlugin.class);
        registerPlugin(NativeAuthPlugin.class);
        registerPlugin(NativeAppearancePlugin.class);
        super.onCreate(savedInstanceState);
        NativeAppearancePlugin.install(this);
        Log.i(TAG, "Native back controller 4.10.3.4 ready; API=" + Build.VERSION.SDK_INT);
    }

    @Override protected void onPostResume() {
        super.onPostResume();
        BankRecovery.maintain(getApplicationContext());
        if (Build.VERSION.SDK_INT >= 33 && platformBack == null) {
            // Register on the actual Activity window, after AndroidX resumes.
            platformBack = () -> dispatchGlacioBack("platform");
            getOnBackInvokedDispatcher().registerOnBackInvokedCallback(
                OnBackInvokedDispatcher.PRIORITY_DEFAULT, platformBack);
            Log.i(TAG, "Platform callback registered");
        }
    }

    @Override public void onPause() {
        if (Build.VERSION.SDK_INT >= 33 && platformBack != null) {
            getOnBackInvokedDispatcher().unregisterOnBackInvokedCallback(platformBack);
            platformBack = null;
        }
        ++backRequest;
        backPending = false;
        super.onPause();
    }

    // Legacy Back and hardware/ADB key events use the same policy.
    @SuppressWarnings("deprecation")
    @Override public void onBackPressed() {
        dispatchGlacioBack("legacy");
    }

    private void dispatchGlacioBack(String source) {
        Log.i(TAG, "Back received: " + source);
        if (backPending || isFinishing() || isDestroyed()) return;
        WebView webView = getBridge() == null ? null : getBridge().getWebView();
        if (webView == null) { Log.w(TAG, "WebView unavailable"); return; }
        backPending = true;
        final long request = ++backRequest;
        webView.evaluateJavascript(
            "(function(){try{return typeof window.__glacioDispatchBackV2==='function'?window.__glacioDispatchBackV2():'not-ready'}catch(e){return 'error'}})()",
            result -> {
                if (request != backRequest) return;
                backPending = false;
                Log.i(TAG, "React back result: " + result);
                if (isFinishing() || isDestroyed()) return;
                // Only an explicit root decision may background the app.
                if ("\"exit\"".equals(result)) moveTaskToBack(true);
                else if (!"\"handled\"".equals(result)) {
                    Log.w(TAG, "Back not acknowledged; kept app open");
                    webView.evaluateJavascript(
                        "(function(){return JSON.stringify({build:window.__glacioBackBuild||'missing',dispatch:typeof window.__glacioDispatchBackV2,handler:typeof window.__glacioBackHandler,platform:window.Capacitor&&window.Capacitor.getPlatform?window.Capacitor.getPlatform():'missing',sw:!!(navigator.serviceWorker&&navigator.serviceWorker.controller),ready:document.readyState})})()",
                        info -> Log.i(TAG, "Web bridge diagnostic: " + info));
                }
            });
        webView.postDelayed(() -> {
            if (request == backRequest && backPending) {
                backPending = false;
                ++backRequest;
                Log.w(TAG, "React back acknowledgement timed out");
            }
        }, 10000L);
    }

    @Override public void onNewIntent(android.content.Intent intent) {
        super.onNewIntent(intent);
        setIntent(intent);
    }
}
