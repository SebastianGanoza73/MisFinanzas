package com.misfinanzas.app;
import java.util.*;
import java.util.regex.*;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.text.Normalizer;
final class ReceiptParser {
 static Map<String,String> parse(String text) {
  String s=Normalizer.normalize(text,Normalizer.Form.NFD).replaceAll("\\p{M}","").toLowerCase(Locale.ROOT);
  // Ignore promotional content below the receipt, not transaction details.
  Matcher ad=Pattern.compile("(?m)\\b(?:mas en yape|nuevo yapeo|necesito ayuda)\\b").matcher(s); if(ad.find())s=s.substring(0,ad.start());
  Map<String,String> r=new HashMap<>();
  List<String> banks=new ArrayList<>(); for(String b:new String[]{"yape","bcp","plin"}) if(Pattern.compile("\\b"+b+"\\b").matcher(s).find()) banks.add(b);
  if(banks.isEmpty() && Pattern.compile("\\b(?:te\\s+yapearon|yapeaste)\\b").matcher(s).find()) banks.add("yape");
  if(banks.size()==1)r.put("source",banks.get(0).equals("bcp")?"BCP":banks.get(0).equals("yape")?"Yape":"Plin");
  boolean foreign=Pattern.compile("\\b(?:usd|dolares)\\b|\\$").matcher(s).find();
  Set<String> amounts=new HashSet<>(); Matcher m=Pattern.compile("(?<![\\w])(?:s\\s*/\\s*\\.?\\s*|pen\\s+)([0-9]{1,12}(?:[.,][0-9]{1,2})?)(?![0-9]|[.,][0-9])").matcher(s);
  while(m.find())try{BigDecimal a=new BigDecimal(m.group(1).replace(',','.'));if(a.signum()>0&&a.compareTo(new BigDecimal("999999999999.99"))<=0)amounts.add(a.setScale(2).toPlainString());}catch(Exception ignored){}
  if(!foreign&&amounts.size()==1)r.put("amount",amounts.iterator().next());if(foreign)r.put("unsupportedCurrency","true");
  Set<String> dates=new HashSet<>();m=Pattern.compile("(?<!\\d)(\\d{1,2})[/-](\\d{1,2})[/-](\\d{4})(?!\\d)").matcher(s);
  while(m.find())addDate(dates,m.group(3),Integer.parseInt(m.group(2)),m.group(1));
  String[] months={"ene(?:ro)?","feb(?:rero)?","mar(?:zo)?","abr(?:il)?","may(?:o)?","jun(?:io)?","jul(?:io)?","ago(?:sto)?","sep(?:t(?:iembre)?)?|set(?:iembre)?","oct(?:ubre)?","nov(?:iembre)?","dic(?:iembre)?"};
  for(int i=0;i<months.length;i++){m=Pattern.compile("(?<!\\d)(\\d{1,2})\\s+(?:de\\s+)?(?:"+months[i]+")\\.?\\s+(?:de\\s+)?(\\d{4})(?!\\d)").matcher(s);while(m.find())addDate(dates,m.group(2),i+1,m.group(1));}
  if(dates.size()==1)r.put("date",dates.iterator().next());
  boolean out=Pattern.compile("\\b(?:pago realizado|enviaste|compra realizada|transferencia enviada|yapeaste)\\b").matcher(s).find();
  boolean in=Pattern.compile("\\b(?:pago recibido|recibiste|te envio|transferencia recibida|te\\s+yapearon)\\b").matcher(s).find();
  if(out!=in)r.put("type",out?"egreso":"ingreso");return r;
 }
 private static void addDate(Set<String> dates,String y,int m,String d){try{dates.add(LocalDate.of(Integer.parseInt(y),m,Integer.parseInt(d)).toString());}catch(Exception ignored){}}
}
