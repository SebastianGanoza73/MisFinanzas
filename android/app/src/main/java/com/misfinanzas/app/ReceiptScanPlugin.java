package com.misfinanzas.app;
import android.content.Intent;
import com.getcapacitor.*;
import com.getcapacitor.annotation.CapacitorPlugin;
@CapacitorPlugin(name="ReceiptScan")
public class ReceiptScanPlugin extends Plugin {
 @PluginMethod public void open(PluginCall call){String owner=call.getString("owner","");try{java.util.UUID.fromString(owner);getActivity().startActivity(new Intent(getActivity(),ReceiptScanActivity.class).putExtra("owner",owner));call.resolve();}catch(Exception e){call.reject("No se pudo abrir Smart Scan");}}
 @PluginMethod public void take(PluginCall call){String owner=call.getString("owner","");try{java.util.UUID.fromString(owner);ReceiptScanActivity.Draft draft=ReceiptScanActivity.take(owner);JSObject r=new JSObject();if(draft!=null){for(java.util.Map.Entry<String,String> e:draft.fields.entrySet())r.put(e.getKey(),e.getValue());r.put("hash",draft.hash);}call.resolve(r);}catch(Exception e){call.reject("No se pudo leer el borrador");}}
}
