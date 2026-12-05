package com.misfinanzas.app;

import android.content.Intent;
import android.net.Uri;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

@CapacitorPlugin(name = "NativeAuth")
public class NativeAuthPlugin extends Plugin {
    private String pending;
    private static boolean isReturn(Intent intent) {
        if (intent == null || !Intent.ACTION_VIEW.equals(intent.getAction())) return false;
        Uri u = intent.getData();
        return u != null && "com.misfinanzas.app".equals(u.getScheme())
            && "auth".equals(u.getHost()) && "/google".equals(u.getPath());
    }
    private synchronized void capture(Intent intent) {
        if (isReturn(intent)) {
            pending = intent.getDataString();
            intent.setData(null); // consume once, never log the authorization code
        }
    }
    @Override public void load() { capture(getActivity().getIntent()); }
    @Override protected void handleOnNewIntent(Intent intent) {
        capture(intent);
        synchronized(this) { if (pending == null) return; }
        notifyListeners("authCallback", new JSObject());
    }
    @PluginMethod public synchronized void takeCallback(PluginCall call) {
        capture(getActivity().getIntent());
        JSObject result = new JSObject();
        if (pending != null) result.put("url", pending);
        pending = null;
        call.resolve(result);
    }
    @PluginMethod public void openBrowser(PluginCall call) {
        try {
            String raw = call.getString("url", "");
            Uri u = Uri.parse(raw);
            String host = u.getHost();
            if (!"https".equals(u.getScheme()) || host == null || !host.endsWith(".supabase.co")
                || !"/auth/v1/authorize".equals(u.getPath()) || u.getUserInfo() != null
                || (u.getPort() != -1 && u.getPort() != 443) || u.getFragment() != null) {
                call.reject("Invalid authorization endpoint"); return;
            }
            getActivity().runOnUiThread(() -> {
                try { getActivity().startActivity(new Intent(Intent.ACTION_VIEW, u).addCategory(Intent.CATEGORY_BROWSABLE)); call.resolve(); }
                catch (Exception e) { call.reject("No browser available"); }
            });
        } catch (Exception e) { call.reject("Invalid authorization request"); }
    }
}
