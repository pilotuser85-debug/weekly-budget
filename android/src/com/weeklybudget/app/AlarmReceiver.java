package com.weeklybudget.app;
import android.app.*;import android.content.*;import android.os.Build;
public class AlarmReceiver extends BroadcastReceiver{
 public void onReceive(Context c,Intent i){
  Rem.channel(c);
  PendingIntent open=PendingIntent.getActivity(c,0,new Intent(c,MainActivity.class),PendingIntent.FLAG_IMMUTABLE|PendingIntent.FLAG_UPDATE_CURRENT);
  Notification.Builder b=Build.VERSION.SDK_INT>=26?new Notification.Builder(c,Rem.CH):new Notification.Builder(c);
  b.setSmallIcon(android.R.drawable.ic_dialog_info).setContentTitle(i.getStringExtra("title")).setContentText(i.getStringExtra("text")).setStyle(new Notification.BigTextStyle().bigText(i.getStringExtra("text"))).setContentIntent(open).setAutoCancel(true);
  String ks=i.getStringExtra("keys");if(ks!=null&&ks.length()>2){Intent pi=new Intent(c,PayReceiver.class);pi.putExtra("keys",ks);pi.putExtra("id",i.getIntExtra("id",1));b.addAction(android.R.drawable.ic_menu_save,"Mark paid",PendingIntent.getBroadcast(c,2000+i.getIntExtra("id",1),pi,PendingIntent.FLAG_IMMUTABLE|PendingIntent.FLAG_UPDATE_CURRENT));}
  try{((NotificationManager)c.getSystemService(Context.NOTIFICATION_SERVICE)).notify(i.getIntExtra("id",1),b.build());}catch(Exception e){}
 }}
