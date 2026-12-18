package com.weeklybudget.app;
import android.app.PendingIntent;import android.content.*;import android.content.pm.PackageInstaller;import android.net.Uri;import android.os.Build;import android.provider.Settings;
import java.io.*;import java.net.HttpURLConnection;import java.net.URL;import java.util.regex.*;
import org.json.*;
public class Upd{
 static final String API="https://api.github.com/repos/pilotuser85-debug/weekly-budget/releases/latest";
 static String cur(Context c){try{return c.getPackageManager().getPackageInfo(c.getPackageName(),0).versionName;}catch(Exception e){return "0";}}
 static int cmp(String a,String b){String[] x=a.split("\\."),y=b.split("\\.");for(int i=0;i<Math.max(x.length,y.length);i++){int p=i<x.length?pi(x[i]):0,q=i<y.length?pi(y[i]):0;if(p!=q)return p<q?-1:1;}return 0;}
 static int pi(String s){try{return Integer.parseInt(s.replaceAll("\\D",""));}catch(Exception e){return 0;}}
 static void js(final MainActivity a,final String code){a.runOnUiThread(new Runnable(){public void run(){a.wv.evaluateJavascript(code,null);}});}
 static HttpURLConnection open(String u)throws Exception{HttpURLConnection h=(HttpURLConnection)new URL(u).openConnection();h.setConnectTimeout(15000);h.setReadTimeout(30000);h.setRequestProperty("User-Agent","WeeklyBudget");h.setRequestProperty("Accept","application/vnd.github+json");return h;}
 static void check(final MainActivity a){new Thread(new Runnable(){public void run(){
  JSONObject r=new JSONObject();
  try{r.put("cur",cur(a));HttpURLConnection h=open(API);int code=h.getResponseCode();
   if(code!=200){r.put("err","GitHub answered "+code+". Try again later.");}
   else{BufferedReader br=new BufferedReader(new InputStreamReader(h.getInputStream(),"UTF-8"));StringBuilder sb=new StringBuilder();String l;while((l=br.readLine())!=null)sb.append(l);br.close();
    JSONObject j=new JSONObject(sb.toString());JSONArray as=j.optJSONArray("assets");String best=null,url=null;
    if(as!=null)for(int i=0;i<as.length();i++){JSONObject x=as.getJSONObject(i);String n=x.optString("name");Matcher m=Pattern.compile("(\\d+\\.\\d+\\.\\d+)\\.apk$").matcher(n);if(m.find()){String v=m.group(1);if(best==null||cmp(best,v)<0){best=v;url=x.optString("browser_download_url");}}}
    r.put("tag",j.optString("tag_name"));
    if(best==null)r.put("err","The latest GitHub release has no Android file attached yet.");
    else{r.put("latest",best);r.put("url",url);r.put("newer",cmp(cur(a),best)<0);}}
  }catch(Exception e){try{r.put("err","Could not reach GitHub. Check your internet connection.");}catch(Exception x){}}
  js(a,"window.__updRes&&window.__updRes("+r.toString()+")");}}).start();}
 static void install(final MainActivity a,final String url){
  if(Build.VERSION.SDK_INT>=26&&!a.getPackageManager().canRequestPackageInstalls()){
   a.runOnUiThread(new Runnable(){public void run(){try{a.startActivity(new Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES,Uri.parse("package:"+a.getPackageName())));}catch(Exception e){}}});
   js(a,"window.__updErr&&window.__updErr('Turn on Allow from this source for Weekly Budget, then come back and tap Install again.')");return;}
  new Thread(new Runnable(){public void run(){
   try{if(!url.startsWith("https://github.com/pilotuser85-debug/weekly-budget/"))throw new Exception("bad");
    HttpURLConnection h=open(url);h.setRequestProperty("Accept","application/octet-stream");h.setInstanceFollowRedirects(true);
    if(h.getResponseCode()!=200)throw new Exception("http "+h.getResponseCode());
    long len=h.getContentLength();PackageInstaller pi=a.getPackageManager().getPackageInstaller();
    PackageInstaller.SessionParams sp=new PackageInstaller.SessionParams(PackageInstaller.SessionParams.MODE_FULL_INSTALL);
    int id=pi.createSession(sp);PackageInstaller.Session s=pi.openSession(id);
    OutputStream o=s.openWrite("wb.apk",0,len>0?len:-1);InputStream in=h.getInputStream();byte[] buf=new byte[65536];int n;long got=0;int last=-1;
    while((n=in.read(buf))>0){o.write(buf,0,n);got+=n;if(len>0){int p=(int)(got*100/len);if(p!=last&&p%5==0){last=p;js(a,"window.__updProg&&window.__updProg("+p+")");}}}
    s.fsync(o);o.close();in.close();
    int fl=PendingIntent.FLAG_UPDATE_CURRENT|(Build.VERSION.SDK_INT>=31?PendingIntent.FLAG_MUTABLE:0);
    PendingIntent pe=PendingIntent.getBroadcast(a,id,new Intent(a,UpdReceiver.class),fl);
    s.commit(pe.getIntentSender());s.close();
    js(a,"window.__updProg&&window.__updProg(100)");
   }catch(Exception e){js(a,"window.__updErr&&window.__updErr('Download failed. Check your internet connection and try again.')");}}}).start();}
}
