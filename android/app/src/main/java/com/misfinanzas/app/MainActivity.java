package com.misfinanzas.app;

import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override public void onCreate(android.os.Bundle savedInstanceState) {
        registerPlugin(BankDiagnosticPlugin.class);
        registerPlugin(NativeAppearancePlugin.class);
        super.onCreate(savedInstanceState);
        NativeAppearancePlugin.install(this);
    }
}
