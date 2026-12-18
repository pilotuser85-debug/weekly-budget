package com.weeklybudget.app;
import android.app.PendingIntent;import android.appwidget.*;import android.content.*;import android.graphics.Color;import android.widget.RemoteViews;import org.json.*;
public class WidgetProvider extends AppWidgetProvider{
 public void onUpdate(Context c,AppWidgetManager m,int[] ids){for(int id:ids)m.updateAppWidget(id,build(c));}
 static RemoteViews build(Context c){
  RemoteViews rv=new RemoteViews(c.getPackageName(),R.layout.widget);
  String j=c.getSharedPreferences("wb",0).getString("widget","");
  try{if(!j.isEmpty()){JSONObject o=new JSONObject(j);rv.setTextViewText(R.id.wwk,o.optString("wk"));rv.setTextViewText(R.id.wrem,o.optString("rem"));rv.setTextColor(R.id.wrem,o.optBoolean("neg")?Color.parseColor("#B3372C"):Color.parseColor("#1F6F5C"));
   JSONArray a=o.optJSONArray("bills");StringBuilder sb=new StringBuilder();if(a==null||a.length()==0)sb.append("No bills due soon");else for(int i=0;i<a.length();i++){JSONObject b=a.getJSONObject(i);if(i>0)sb.append("\n");sb.append(b.optString("d")).append("  ").append(b.optString("n")).append("  ").append(b.optString("a"));}
   rv.setTextViewText(R.id.wbills,sb.toString());}}catch(Exception e){}
  rv.setOnClickPendingIntent(R.id.wroot,PendingIntent.getActivity(c,5,new Intent(c,MainActivity.class),PendingIntent.FLAG_IMMUTABLE|PendingIntent.FLAG_UPDATE_CURRENT));
  return rv;}
 static void refresh(Context c){AppWidgetManager m=AppWidgetManager.getInstance(c);int[] ids=m.getAppWidgetIds(new ComponentName(c,WidgetProvider.class));for(int id:ids)m.updateAppWidget(id,build(c));}
}
