package com.misfinanzas.app;
import android.app.Activity;
import android.content.Intent;
import android.net.Uri;
import android.os.Bundle;
import android.os.Build;
import android.graphics.Bitmap;
import android.graphics.ImageDecoder;
import android.widget.*;
import android.view.WindowManager;
import com.google.android.gms.tasks.Tasks;
import com.google.mlkit.vision.common.InputImage;
import com.google.mlkit.vision.text.TextRecognition;
import com.google.mlkit.vision.text.latin.TextRecognizerOptions;
import java.io.*;
import java.nio.ByteBuffer;
import java.security.MessageDigest;
import java.util.*;
import java.util.concurrent.*;

public class ReceiptScanActivity extends Activity {
 static final class Draft { final Map<String,String> fields; final String hash,owner; final long expires; Draft(Map<String,String> f,String h,String o){fields=f;hash=h;owner=o;expires=android.os.SystemClock.elapsedRealtime()+300000;} }
 private static Draft pending;
 static synchronized void publish(Draft d){pending=d;}
 static synchronized Draft take(String owner){Draft d=pending;pending=null;return d!=null&&d.expires>=android.os.SystemClock.elapsedRealtime()&&(d.owner==null||d.owner.equals(owner))?d:null;}
 private final ExecutorService worker=Executors.newSingleThreadExecutor(); private volatile boolean closed=false; private TextView status; private String owner;
 @Override public void onCreate(Bundle b){super.onCreate(b);getWindow().addFlags(WindowManager.LayoutParams.FLAG_SECURE);LinearLayout layout=new LinearLayout(this);layout.setOrientation(1);layout.setPadding(40,100,40,40);layout.setBackgroundColor(0xff151a22);status=new TextView(this);status.setTextColor(0xfff3f1f5);status.setTextSize(22);status.setText("PIPO Smart Scan\nSelecciona un comprobante");layout.addView(status);Button cancel=new Button(this);cancel.setText("Cancelar");cancel.setOnClickListener(v->finish());layout.addView(cancel);setContentView(layout);
  if(b!=null){finish();return;} Intent i=getIntent();if(Intent.ACTION_SEND.equals(i.getAction())){Uri uri=i.getParcelableExtra(Intent.EXTRA_STREAM);if(uri==null||i.getType()==null||!i.getType().startsWith("image/")){fail();return;}scan(uri);}else{owner=i.getStringExtra("owner");if(owner==null){fail();return;}Intent pick=new Intent(Intent.ACTION_GET_CONTENT).setType("image/*").addCategory(Intent.CATEGORY_OPENABLE);try{startActivityForResult(pick,23);}catch(Exception e){fail();}}
 }
 @Override protected void onActivityResult(int request,int result,Intent data){super.onActivityResult(request,result,data);if(request!=23)return;if(result!=RESULT_OK||data==null||data.getData()==null){finish();return;}scan(data.getData());}
 private void fail(){if(!closed)status.setText("No se pudo leer la imagen. Prueba con una captura JPG o PNG en Android 9 o superior.");}
 private void scan(Uri uri){if(!"content".equals(uri.getScheme())||Build.VERSION.SDK_INT<28){fail();return;}status.setText("PIPO está leyendo tu comprobante…\nProcesamiento local");worker.execute(()->{Bitmap bitmap=null;try{
  byte[] bytes;try(InputStream in=getContentResolver().openInputStream(uri);ByteArrayOutputStream out=new ByteArrayOutputStream()){if(in==null)throw new IOException();byte[] buf=new byte[8192];int n,total=0;while((n=in.read(buf))!=-1){total+=n;if(total>20*1024*1024)throw new IOException();out.write(buf,0,n);}bytes=out.toByteArray();}
  StringBuilder hash=new StringBuilder();for(byte x:MessageDigest.getInstance("SHA-256").digest(bytes))hash.append(String.format(Locale.ROOT,"%02x",x&255));
  bitmap=ImageDecoder.decodeBitmap(ImageDecoder.createSource(ByteBuffer.wrap(bytes)),(decoder,info,source)->{int w=info.getSize().getWidth(),h=info.getSize().getHeight();double scale=Math.min(1.0,2400.0/Math.max(w,h));decoder.setTargetSize(Math.max(1,(int)(w*scale)),Math.max(1,(int)(h*scale)));decoder.setAllocator(ImageDecoder.ALLOCATOR_SOFTWARE);});
  Map<String,String> fields;com.google.mlkit.vision.text.TextRecognizer recognizer=TextRecognition.getClient(TextRecognizerOptions.DEFAULT_OPTIONS);try{fields=ReceiptParser.parse(Tasks.await(recognizer.process(InputImage.fromBitmap(bitmap,0))).getText());}finally{recognizer.close();}
  Draft d=new Draft(fields,hash.toString(),owner);runOnUiThread(()->{if(closed||isFinishing())return;publish(d);if(owner==null){Intent main=new Intent(this,MainActivity.class).addFlags(Intent.FLAG_ACTIVITY_CLEAR_TOP|Intent.FLAG_ACTIVITY_SINGLE_TOP);startActivity(main);}finish();});
 }catch(Exception e){runOnUiThread(this::fail);}finally{if(bitmap!=null)bitmap.recycle();}});}
 @Override protected void onDestroy(){closed=true;worker.shutdownNow();super.onDestroy();}
}
