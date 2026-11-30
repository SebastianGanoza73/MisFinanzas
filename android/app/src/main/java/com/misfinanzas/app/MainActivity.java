package com.misfinanzas.app;

import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override public void onCreate(android.os.Bundle savedInstanceState) {
        registerPlugin(BankDiagnosticPlugin.class);
        super.onCreate(savedInstanceState);
    }
}
