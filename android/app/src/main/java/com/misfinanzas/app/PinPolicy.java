package com.misfinanzas.app;

final class PinPolicy {
    private PinPolicy() {}
    static boolean valid(String pin){return pin!=null&&pin.matches("[0-9]{6}");}
    static boolean weak(String pin){
        if(!valid(pin))return true;
        if(pin.matches("([0-9])\\1{5}") || pin.matches("([0-9]{2})\\1{2}"))return true;
        boolean up=true,down=true;
        for(int i=1;i<6;i++){int a=pin.charAt(i-1)-'0',b=pin.charAt(i)-'0';up&=b==(a+1)%10;down&=b==(a+9)%10;}
        return up||down;
    }
    static long delayMillis(int failures){return failures<5?0:Math.min(300_000L,30_000L*(1L<<Math.min(4,failures-5)));}
    static long retrySeconds(long until,long now){return Math.min(300L,Math.max(0L,(until-now+999L)/1000L));}
}
