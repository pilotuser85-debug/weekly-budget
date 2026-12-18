package com.weeklybudget.app;
import android.app.*;import android.content.*;import android.os.Build;import org.json.*;
public class Rem{
 static final String CH="bills";
 static void channel(Context c){if(Build.VERSION.SDK_INT>=26){NotificationManager nm=(NotificationManager)c.getSystemService(Context.NOTIFICATION_SERVICE);nm.createNotificationChannel(new NotificationChannel(CH,"Bill reminders",NotificationManager.IMPORTANCE_DEFAULT));}}
 static void schedule(Context c,String json){
  SharedPreferences sp=c.getSharedPreferences("wb",0);AlarmManager am=(AlarmManager)c.getSystemService(Context.ALARM_SERVICE);
  int old=sp.getInt("remN",0);
  for(int i=0;i<old;i++){PendingIntent p=PendingIntent.getBroadcast(c,1000+i,new Intent(c,AlarmReceiver.class),PendingIntent.FLAG_IMMUTABLE|PendingIntent.FLAG_NO_CREATE);if(p!=null){am.cancel(p);p.cancel();}}
  int n=0;
  try{JSONArray a=new JSONArray(json);long now=System.currentTimeMillis();
   for(int i=0;i<a.length()&&i<60;i++){JSONObject o=a.getJSONObject(i);long t=o.getLong("t");if(t<=now)continue;
    Intent in=new Intent(c,AlarmReceiver.class);in.putExtra("title",o.getString("title"));in.putExtra("text",o.getString("text"));in.putExtra("id",1000+n);JSONArray kk=o.optJSONArray("keys");if(kk!=null)in.putExtra("keys",kk.toString());
    PendingIntent p=PendingIntent.getBroadcast(c,1000+n,in,PendingIntent.FLAG_IMMUTABLE|PendingIntent.FLAG_UPDATE_CURRENT);
    am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP,t,p);n++;}
  }catch(Exception e){}
  sp.edit().putString("rem",json).putInt("remN",n).apply();}
}
