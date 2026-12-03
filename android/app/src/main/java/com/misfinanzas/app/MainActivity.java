package com.misfinanzas.app;

import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override public void onCreate(android.os.Bundle savedInstanceState) {
        registerPlugin(BankDiagnosticPlugin.class);
        registerPlugin(ReceiptScanPlugin.class);
        registerPlugin(SessionSecurityPlugin.class);
        registerPlugin(NativeAppearancePlugin.class);
        super.onCreate(savedInstanceState);
        NativeAppearancePlugin.install(this);
    }
    @Override public void onNewIntent(android.content.Intent intent) {
        super.onNewIntent(intent);
        setIntent(intent);
    }
}
