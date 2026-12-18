package com.weeklybudget.app;
import android.app.job.*;import android.content.*;import android.net.Uri;import android.os.*;import android.webkit.*;import java.io.*;
public class SyncJob extends JobService{
 WebView wv;Handler h=new Handler(Looper.getMainLooper());JobParameters jp;boolean done=true;
 String info(){return getSharedPreferences("wb",0).getString("syncUri","");}
 public boolean onStartJob(JobParameters p){
  if(MainActivity.vis||info().isEmpty())return false;
  jp=p;done=false;
  try{wv=new WebView(getApplicationContext());WebSettings s=wv.getSettings();s.setJavaScriptEnabled(true);s.setDomStorageEnabled(true);s.setAllowFileAccess(true);
   wv.addJavascriptInterface(new Bg(),"AndroidBridge");wv.loadUrl("file:///android_asset/index.html?bgsync=1");
   h.postDelayed(new Runnable(){public void run(){finishJob();}},90000);
  }catch(Throwable e){done=true;return false;}
  return true;}
 void finishJob(){if(done)return;done=true;try{if(wv!=null){wv.stopLoading();wv.destroy();wv=null;}}catch(Throwable e){}jobFinished(jp,false);}
 public boolean onStopJob(JobParameters p){done=true;try{if(wv!=null){wv.destroy();wv=null;}}catch(Throwable e){}return false;}
 class Bg{
  @JavascriptInterface public String syncInfo(){return info();}
  @JavascriptInterface public String syncRead(){try{String u=info();if(u.isEmpty())return "";InputStream in=getContentResolver().openInputStream(Uri.parse(u));if(in==null)return "";ByteArrayOutputStream b=new ByteArrayOutputStream();byte[] buf=new byte[8192];int n;while((n=in.read(buf))>0)b.write(buf,0,n);in.close();return b.toString("UTF-8");}catch(Exception e){return "ERR:Could not read the sync file.";}}
  @JavascriptInterface public String syncWrite(String t){try{String u=info();if(u.isEmpty())return "ERR:No sync file chosen";OutputStream o=getContentResolver().openOutputStream(Uri.parse(u),"wt");if(o==null)return "ERR:Could not open the sync file";o.write(t.getBytes("UTF-8"));o.close();return "ok";}catch(Exception e){return "ERR:Could not write the sync file.";}}
  @JavascriptInterface public void setReminders(String j){Rem.channel(SyncJob.this);Rem.schedule(SyncJob.this,j);}
  @JavascriptInterface public void setWidget(String j){getSharedPreferences("wb",0).edit().putString("widget",j).apply();WidgetProvider.refresh(SyncJob.this);}
  @JavascriptInterface public String takePaid(){return "[]";}
  @JavascriptInterface public void askNotif(){}
  @JavascriptInterface public boolean bioAvail(){return false;}
  @JavascriptInterface public boolean bioGet(){return false;}
  @JavascriptInterface public void bioSet(boolean b){}
  @JavascriptInterface public void save(String a,String b){}
  @JavascriptInterface public void syncPickFile(boolean c){}
  @JavascriptInterface public void syncClear(){}
  @JavascriptInterface public void bgDone(){h.post(new Runnable(){public void run(){finishJob();}});}
 }
}
