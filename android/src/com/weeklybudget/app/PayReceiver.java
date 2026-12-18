package com.weeklybudget.app;
import android.app.NotificationManager;import android.content.*;import org.json.*;
public class PayReceiver extends BroadcastReceiver{
 public void onReceive(Context c,Intent i){
  try{SharedPreferences sp=c.getSharedPreferences("wb",0);JSONArray cur=new JSONArray(sp.getString("pendPaid","[]"));JSONArray ks=new JSONArray(i.getStringExtra("keys"));for(int k=0;k<ks.length();k++)cur.put(ks.getString(k));sp.edit().putString("pendPaid",cur.toString()).apply();
   ((NotificationManager)c.getSystemService(Context.NOTIFICATION_SERVICE)).cancel(i.getIntExtra("id",1));}catch(Exception e){}
 }}
