package com.misfinanzas.app;

import android.os.Build;
import android.os.CancellationSignal;
import android.hardware.biometrics.BiometricPrompt;
import android.hardware.biometrics.BiometricManager;
import android.content.Context;
import android.content.BroadcastReceiver;
import android.content.Intent;
import android.content.IntentFilter;
import android.app.KeyguardManager;
import android.os.PowerManager;
import android.os.SystemClock;
import android.content.SharedPreferences;
import android.security.keystore.KeyGenParameterSpec;
import android.security.keystore.KeyProperties;
import android.util.Base64;
import com.getcapacitor.*;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.security.KeyStore;
import java.security.SecureRandom;
import java.security.MessageDigest;
import javax.crypto.Mac;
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
            BiometricPrompt prompt=new BiometricPrompt.Builder(getActivity()).setTitle("Desbloquear Glacio").setSubtitle("Confirma tu identidad").setAllowedAuthenticators(BiometricManager.Authenticators.BIOMETRIC_STRONG).setNegativeButton("Cancelar",executor,(d,w)->{if(prompting){prompting=false;c.reject("Cancelado");}}).build();
            prompt.authenticate(signal,executor,new BiometricPrompt.AuthenticationCallback(){@Override public void onAuthenticationSucceeded(BiometricPrompt.AuthenticationResult r){if(prompting){prompting=false;c.resolve();}}@Override public void onAuthenticationError(int code,CharSequence msg){if(prompting){prompting=false;c.reject("No se pudo verificar tu identidad");}}});
        }catch(Exception e){prompting=false;c.reject("Biometría no disponible");}
    });}
    // Per-account local PIN. The verifier uses a non-exportable Android Keystore key.
    // This is a local privacy lock, not a Supabase credential or a server authorization check.
    private static final String PIN_ALIAS="glacio_pin_hmac_v1";
    private SharedPreferences pinPrefs(){return getContext().getSharedPreferences("glacio_local_pin_v1",Context.MODE_PRIVATE);}
    private String owner(PluginCall c){String id=c.getString("owner", "");if(!id.matches("[a-fA-F0-9]{8}-(?:[a-fA-F0-9]{4}-){3}[a-fA-F0-9]{12}"))throw new IllegalArgumentException();return id.toLowerCase(java.util.Locale.ROOT);}
    private SecretKey pinSecret(boolean create) throws Exception {
        KeyStore ks=KeyStore.getInstance("AndroidKeyStore");ks.load(null);
        if(ks.containsAlias(PIN_ALIAS))return (SecretKey)ks.getKey(PIN_ALIAS,null);
        if(!create)throw new IllegalStateException();
        KeyGenerator kg=KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_HMAC_SHA256,"AndroidKeyStore");
        kg.init(new KeyGenParameterSpec.Builder(PIN_ALIAS,KeyProperties.PURPOSE_SIGN|KeyProperties.PURPOSE_VERIFY).setDigests(KeyProperties.DIGEST_SHA256).setKeySize(256).build());return kg.generateKey();
    }
    private byte[] pinTag(String id,String pin,byte[] salt,boolean create) throws Exception {
        Mac mac=Mac.getInstance("HmacSHA256");mac.init(pinSecret(create));
        mac.update(("glacio-pin-v1:"+id+":").getBytes(StandardCharsets.UTF_8));mac.update(salt);
        return mac.doFinal(pin.getBytes(StandardCharsets.UTF_8));
    }
    private static String b64(byte[] v){return Base64.encodeToString(v,Base64.NO_WRAP);}
    private static byte[] unb64(String v){return Base64.decode(v,Base64.NO_WRAP);}
    private void saved(boolean ok){if(!ok)throw new IllegalStateException();}
    private JSObject pinResult(boolean ok,long seconds){JSObject out=new JSObject();out.put("ok",ok);out.put("retrySeconds",seconds);return out;}
    private long retry(String id){return PinPolicy.retrySeconds(pinPrefs().getLong(id+":until",0),System.currentTimeMillis());}
    @PluginMethod public synchronized void pinStatus(PluginCall c){try{String id=owner(c);JSObject out=new JSObject();out.put("configured",pinPrefs().contains(id+":tag"));out.put("retrySeconds",retry(id));c.resolve(out);}catch(Exception e){c.reject("No se pudo leer el acceso local");}}
    private JSObject checkPin(String id,String pin) throws Exception {
        SharedPreferences p=pinPrefs();long remaining=retry(id);if(remaining>0)return pinResult(false,remaining);
        if(!PinPolicy.valid(pin)||!p.contains(id+":tag"))return pinResult(false,0);
        int failures=Math.min(100,p.getInt(id+":fails",0)+1);
        long delay=PinPolicy.delayMillis(failures);
        // Reserve the attempt before evaluating the verifier; persist across app restarts.
        saved(p.edit().putInt(id+":fails",failures).putLong(id+":until",System.currentTimeMillis()+delay).commit());
        byte[] salt=unb64(p.getString(id+":salt",""));byte[] expected=unb64(p.getString(id+":tag",""));
        boolean ok=MessageDigest.isEqual(expected,pinTag(id,pin,salt,false));
        if(ok){saved(p.edit().remove(id+":fails").remove(id+":until").commit());return pinResult(true,0);}
        return pinResult(false,retry(id));
    }
    @PluginMethod public synchronized void pinVerify(PluginCall c){try{c.resolve(checkPin(owner(c),c.getString("pin","")));}catch(Exception e){c.reject("No se pudo verificar el PIN");}}
    @PluginMethod public synchronized void pinSet(PluginCall c){try{
        String id=owner(c),pin=c.getString("pin", "");if(!PinPolicy.valid(pin)||PinPolicy.weak(pin)){c.reject("Elige un PIN de seis digitos no consecutivos ni repetidos");return;}
        SharedPreferences p=pinPrefs();if(p.contains(id+":tag")){
            JSObject checked=checkPin(id,c.getString("current", ""));if(!checked.optBoolean("ok",false)){c.resolve(checked);return;}
        }
        byte[] salt=new byte[16];new SecureRandom().nextBytes(salt);byte[] tag=pinTag(id,pin,salt,true);
        saved(p.edit().putString(id+":tag",b64(tag)).putString(id+":salt",b64(salt)).remove(id+":fails").remove(id+":until").commit());c.resolve(pinResult(true,0));
    }catch(Exception e){c.reject("No se pudo guardar el PIN");}}
    // Removal from settings requires the current PIN; no server credential is changed.
    @PluginMethod public synchronized void pinRemove(PluginCall c){try{
        String id=owner(c);JSObject checked=checkPin(id,c.getString("pin",""));
        if(!checked.optBoolean("ok",false)){c.resolve(checked);return;}
        saved(pinPrefs().edit().remove(id+":tag").remove(id+":salt").remove(id+":fails").remove(id+":until").commit());c.resolve(pinResult(true,0));
    }catch(Exception e){c.reject("No se pudo desactivar el PIN");}}
    private long screenEpoch=0;
    private boolean monitoring=false;
    private final BroadcastReceiver screenEvents=new BroadcastReceiver(){@Override public void onReceive(Context context,Intent intent){
        if(Intent.ACTION_SCREEN_OFF.equals(intent.getAction())){screenEpoch++;notifyListeners("screenOff",new JSObject(),false);}
        else if(Intent.ACTION_USER_PRESENT.equals(intent.getAction()))notifyListeners("foreground",new JSObject(),false);
    }};
    @Override public void load(){super.load();try{
        IntentFilter filter=new IntentFilter();filter.addAction(Intent.ACTION_SCREEN_OFF);filter.addAction(Intent.ACTION_USER_PRESENT);
        if(Build.VERSION.SDK_INT>=33)getContext().registerReceiver(screenEvents,filter,Context.RECEIVER_NOT_EXPORTED);else getContext().registerReceiver(screenEvents,filter);
        monitoring=true;
    }catch(Exception ignored){monitoring=false;}}
    @PluginMethod public void privacyState(PluginCall c){getActivity().runOnUiThread(()->{
        PowerManager power=getContext().getSystemService(PowerManager.class);KeyguardManager guard=getContext().getSystemService(KeyguardManager.class);
        JSObject out=new JSObject();out.put("epoch",screenEpoch);out.put("monitoring",monitoring);out.put("interactive",power!=null&&power.isInteractive()&&guard!=null&&!guard.isDeviceLocked());out.put("elapsed",SystemClock.elapsedRealtime());c.resolve(out);
    });}
    @Override protected void handleOnDestroy(){if(monitoring){try{getContext().unregisterReceiver(screenEvents);}catch(Exception ignored){}monitoring=false;}super.handleOnDestroy();}
    // Called only after the client has successfully signed out locally; full account login follows.
    @PluginMethod public synchronized void pinReset(PluginCall c){try{String id=owner(c);saved(pinPrefs().edit().remove(id+":tag").remove(id+":salt").remove(id+":fails").remove(id+":until").commit());c.resolve();}catch(Exception e){c.reject("No se pudo restablecer el acceso local");}}
    @Override protected void handleOnResume(){super.handleOnResume();notifyListeners("foreground",new JSObject(),false);}
    @Override protected void handleOnStop(){super.handleOnStop();notifyListeners("background",new JSObject(),false);}
}
