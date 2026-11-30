package com.misfinanzas.app;

import android.graphics.Color;
import android.graphics.drawable.GradientDrawable;
import android.view.View;
import androidx.core.graphics.Insets;
import androidx.core.view.ViewCompat;
import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsCompat;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

@CapacitorPlugin(name = "NativeAppearance")
public class NativeAppearancePlugin extends Plugin {
    public static void install(MainActivity activity) {
        WindowCompat.setDecorFitsSystemWindows(activity.getWindow(), false);
        activity.getWindow().setStatusBarColor(Color.TRANSPARENT);
        activity.getWindow().setNavigationBarColor(Color.TRANSPARENT);
        if (android.os.Build.VERSION.SDK_INT >= 29) {
            activity.getWindow().setStatusBarContrastEnforced(false);
            activity.getWindow().setNavigationBarContrastEnforced(false);
        }
        View root = activity.findViewById(android.R.id.content);
        root.setFitsSystemWindows(false);
        ViewCompat.setOnApplyWindowInsetsListener(root, (v, insets) -> {
            Insets bars = insets.getInsets(WindowInsetsCompat.Type.systemBars() | WindowInsetsCompat.Type.displayCutout());
            Insets ime = insets.getInsets(WindowInsetsCompat.Type.ime());
            v.setPadding(bars.left, bars.top, bars.right, Math.max(bars.bottom, ime.bottom));
            return WindowInsetsCompat.CONSUMED;
        });
        paint(activity, false, true);
        ViewCompat.requestApplyInsets(root);
    }
    private static void paint(com.getcapacitor.BridgeActivity activity, boolean dark, boolean hero) {
        int bottom = Color.parseColor(dark ? "#151A22" : "#F7F8F5");
        int top = Color.parseColor(dark ? (hero ? "#282D3B" : "#151A22") : (hero ? "#12634D" : "#F7F8F5"));
        View root = activity.findViewById(android.R.id.content);
        root.setBackground(new GradientDrawable(GradientDrawable.Orientation.TOP_BOTTOM, new int[]{top, top, bottom, bottom}));
        var controller = WindowCompat.getInsetsController(activity.getWindow(), root);
        controller.setAppearanceLightStatusBars(!dark && !hero);
        controller.setAppearanceLightNavigationBars(!dark);
    }
    @PluginMethod public void update(PluginCall call) {
        boolean dark = Boolean.TRUE.equals(call.getBoolean("dark", false));
        boolean hero = Boolean.TRUE.equals(call.getBoolean("hero", false));
        getActivity().runOnUiThread(() -> {
            paint((com.getcapacitor.BridgeActivity)getActivity(), dark, hero);
            call.resolve();
        });
    }
}
