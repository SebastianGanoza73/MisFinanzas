package com.misfinanzas.app;

import android.os.Build;
import android.os.CancellationSignal;
import android.hardware.biometrics.BiometricPrompt;
import android.hardware.biometrics.BiometricManager;
import android.content.Context;
import android.content.SharedPreferences;
import android.security.keystore.KeyGenParameterSpec;
import android.security.keystore.KeyProperties;
import android.util.Base64;
import com.getcapacitor.*;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.security.KeyStore;
import javax.crypto.Cipher;
import javax.crypto.KeyGenerator;
import javax.crypto.SecretKey;
import javax.crypto.spec.GCMParameterSpec;
import java.nio.charset.StandardCharsets;

@CapacitorPlugin(name="SessionSecurity")
public class SessionSecurityPlugin extends Plugin {
    private static final String ALIAS="mf_session_v214";
    private boolean prompting=false;
    private CancellationSignal signal;
    private SharedPreferences prefs(){return getContext().getSharedPreferences("mf_secure_session",Context.MODE_PRIVATE);}
    private String key(PluginCall c){String k=c.getString("key", ""); if(!k.matches("sb-[a-zA-Z0-9-]{1,160}-auth-token(?:-[a-zA-Z0-9-]{1,80})?"))throw new IllegalArgumentException();return k;}
    private synchronized SecretKey secret() throws Exception {
        KeyStore ks=KeyStore.getInstance("AndroidKeyStore");ks.load(null);
        if(ks.containsAlias(ALIAS))return (SecretKey)ks.getKey(ALIAS,null);
        KeyGenerator kg=KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES,"AndroidKeyStore");
        kg.init(new KeyGenParameterSpec.Builder(ALIAS,KeyProperties.PURPOSE_ENCRYPT|KeyProperties.PURPOSE_DECRYPT).setBlockModes(KeyProperties.BLOCK_MODE_GCM).setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE).setKeySize(256).build());return kg.generateKey();
    }
    @PluginMethod public void getItem(PluginCall c){try{String k=key(c),v=prefs().getString(k,null);JSObject out=new JSObject();if(v!=null){String[] parts=v.split(":",2);Cipher cipher=Cipher.getInstance("AES/GCM/NoPadding");cipher.init(Cipher.DECRYPT_MODE,secret(),new GCMParameterSpec(128,Base64.decode(parts[0],Base64.NO_WRAP)));cipher.updateAAD(k.getBytes(StandardCharsets.UTF_8));out.put("value",new String(cipher.doFinal(Base64.decode(parts[1],Base64.NO_WRAP)),StandardCharsets.UTF_8));}c.resolve(out);}catch(Exception e){c.reject("No se pudo leer la sesión segura");}}
    @PluginMethod public void setItem(PluginCall c){try{String k=key(c),v=c.getString("value");if(v==null)throw new IllegalArgumentException();Cipher cipher=Cipher.getInstance("AES/GCM/NoPadding");cipher.init(Cipher.ENCRYPT_MODE,secret());cipher.updateAAD(k.getBytes(StandardCharsets.UTF_8));String data=Base64.encodeToString(cipher.getIV(),Base64.NO_WRAP)+":"+Base64.encodeToString(cipher.doFinal(v.getBytes(StandardCharsets.UTF_8)),Base64.NO_WRAP);if(!prefs().edit().putString(k,data).commit())throw new IllegalStateException();c.resolve();}catch(Exception e){c.reject("No se pudo guardar la sesión segura");}}
    @PluginMethod public void removeItem(PluginCall c){try{if(!prefs().edit().remove(key(c)).commit())throw new IllegalStateException();c.resolve();}catch(Exception e){c.reject("No se pudo eliminar la sesión segura");}}
    @PluginMethod public void availability(PluginCall c){JSObject out=new JSObject();boolean ok=false;if(Build.VERSION.SDK_INT>=30){BiometricManager m=getContext().getSystemService(BiometricManager.class);ok=m!=null&&m.canAuthenticate(BiometricManager.Authenticators.BIOMETRIC_STRONG)==BiometricManager.BIOMETRIC_SUCCESS;}out.put("available",ok);c.resolve(out);}
    @PluginMethod public void authenticate(PluginCall c){getActivity().runOnUiThread(()->{
        if(Build.VERSION.SDK_INT<30||prompting){c.reject("Biometría no disponible");return;}prompting=true;
        try{signal=new CancellationSignal();java.util.concurrent.Executor executor=getActivity().getMainExecutor();
            BiometricPrompt prompt=new BiometricPrompt.Builder(getActivity()).setTitle("Desbloquear MisFinanzas").setSubtitle("Confirma tu identidad").setAllowedAuthenticators(BiometricManager.Authenticators.BIOMETRIC_STRONG).setNegativeButton("Cancelar",executor,(d,w)->{if(prompting){prompting=false;c.reject("Cancelado");}}).build();
            prompt.authenticate(signal,executor,new BiometricPrompt.AuthenticationCallback(){@Override public void onAuthenticationSucceeded(BiometricPrompt.AuthenticationResult r){if(prompting){prompting=false;c.resolve();}}@Override public void onAuthenticationError(int code,CharSequence msg){if(prompting){prompting=false;c.reject("No se pudo verificar tu identidad");}}});
        }catch(Exception e){prompting=false;c.reject("Biometría no disponible");}
    });}
    @Override protected void handleOnResume(){super.handleOnResume();notifyListeners("foreground",new JSObject(),false);}
    @Override protected void handleOnStop(){super.handleOnStop();notifyListeners("background",new JSObject(),false);}
}
