package com.weeklybudget.app;
import android.app.Activity;import android.content.*;import android.net.Uri;import android.os.*;import android.view.*;import android.webkit.*;import android.widget.Toast;import java.io.*;
public class MainActivity extends Activity{
 static volatile boolean vis=false;WebView wv;ValueCallback<Uri[]> cb;String pendName,pendTxt;
 public void onCreate(Bundle b){super.onCreate(b);
  getWindow().setStatusBarColor(0xFF1F6F5C);
  try{android.app.job.JobScheduler js=(android.app.job.JobScheduler)getSystemService(Context.JOB_SCHEDULER_SERVICE);if(js.getPendingJob(77)==null)js.schedule(new android.app.job.JobInfo.Builder(77,new ComponentName(this,SyncJob.class)).setPeriodic(30*60*1000L).setPersisted(true).setRequiredNetworkType(android.app.job.JobInfo.NETWORK_TYPE_ANY).build());}catch(Throwable e){}
  wv=new WebView(this);android.widget.FrameLayout root=new android.widget.FrameLayout(this);root.addView(wv);
  ov=new android.widget.LinearLayout(this);ov.setOrientation(android.widget.LinearLayout.VERTICAL);ov.setGravity(Gravity.CENTER);ov.setBackgroundColor(0xFFF4F2EE);ov.setVisibility(View.GONE);
  android.widget.TextView tv=new android.widget.TextView(this);tv.setText("Weekly Budget is locked");tv.setTextSize(20);tv.setPadding(40,0,40,24);ov.addView(tv);
  ovMsg=new android.widget.TextView(this);ovMsg.setPadding(40,0,40,24);ovMsg.setGravity(Gravity.CENTER);ov.addView(ovMsg);
  android.widget.Button ub=new android.widget.Button(this);ub.setText("Unlock");ub.setOnClickListener(v->{if(!prompting)lockNow();});ov.addView(ub);
  root.addView(ov,new android.widget.FrameLayout.LayoutParams(-1,-1));setContentView(root);
  WebSettings s=wv.getSettings();s.setJavaScriptEnabled(true);s.setDomStorageEnabled(true);s.setAllowFileAccess(true);s.setBuiltInZoomControls(false);
  wv.addJavascriptInterface(new Object(){
   @JavascriptInterface public String syncInfo(){return getSharedPreferences("wb",0).getString("syncUri","");}
   @JavascriptInterface public void syncClear(){getSharedPreferences("wb",0).edit().remove("syncUri").apply();}
   @JavascriptInterface public void syncPickFile(boolean create){runOnUiThread(()->{Intent i=new Intent(create?Intent.ACTION_CREATE_DOCUMENT:Intent.ACTION_OPEN_DOCUMENT);i.addCategory(Intent.CATEGORY_OPENABLE);i.setType("*/*");if(create)i.putExtra(Intent.EXTRA_TITLE,"WeeklyBudget-sync.wbsync");i.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION|Intent.FLAG_GRANT_WRITE_URI_PERMISSION|Intent.FLAG_GRANT_PERSISTABLE_URI_PERMISSION);startActivityForResult(i,3);});}
   @JavascriptInterface public String syncRead(){try{String u=syncInfo();if(u.isEmpty())return "";InputStream in=getContentResolver().openInputStream(Uri.parse(u));if(in==null)return "";ByteArrayOutputStream b=new ByteArrayOutputStream();byte[] buf=new byte[8192];int n;while((n=in.read(buf))>0)b.write(buf,0,n);in.close();return b.toString("UTF-8");}catch(Exception e){return "ERR:Could not read the sync file. Check that Google Drive is available.";}}
   @JavascriptInterface public String syncWrite(String t){try{String u=syncInfo();if(u.isEmpty())return "ERR:No sync file chosen";OutputStream o=getContentResolver().openOutputStream(Uri.parse(u),"wt");if(o==null)return "ERR:Could not open the sync file";o.write(t.getBytes("UTF-8"));o.close();return "ok";}catch(Exception e){return "ERR:Could not write the sync file. Check that Google Drive is available.";}}
   @JavascriptInterface public String trackerPay(){try{android.database.Cursor c=getContentResolver().query(Uri.parse("content://com.paytracker.app.pay/weekly"),null,null,null,null);if(c==null)return "";try{return c.moveToFirst()?c.getString(0):"";}finally{c.close();}}catch(Throwable e){return "";}}
   @JavascriptInterface public boolean openTracker(){try{Intent i=getPackageManager().getLaunchIntentForPackage("com.paytracker.app");if(i==null)return false;i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);startActivity(i);return true;}catch(Throwable e){return false;}}
   @JavascriptInterface public boolean autoBackup(String name,String txt,boolean downloads){return Bk.save(MainActivity.this,name,txt,downloads);}
   @JavascriptInterface public String listBackups(){return Bk.list(MainActivity.this);}
   @JavascriptInterface public String readBackup(String n){return Bk.read(MainActivity.this,n);}
   @JavascriptInterface public String appVersion(){return Upd.cur(MainActivity.this);}
   @JavascriptInterface public void updateCheck(){Upd.check(MainActivity.this);}
   @JavascriptInterface public void updateInstall(String u){Upd.install(MainActivity.this,u);}
   @JavascriptInterface public void setReminders(String j){Rem.channel(MainActivity.this);Rem.schedule(MainActivity.this,j);}
   @JavascriptInterface public void setWidget(String j){getSharedPreferences("wb",0).edit().putString("widget",j).apply();WidgetProvider.refresh(MainActivity.this);}
   @JavascriptInterface public String takePaid(){SharedPreferences sp=getSharedPreferences("wb",0);String v=sp.getString("pendPaid","[]");sp.edit().remove("pendPaid").apply();return v;}
   @JavascriptInterface public void askNotif(){runOnUiThread(()->{if(Build.VERSION.SDK_INT>=33&&checkSelfPermission("android.permission.POST_NOTIFICATIONS")!=android.content.pm.PackageManager.PERMISSION_GRANTED)requestPermissions(new String[]{"android.permission.POST_NOTIFICATIONS"},9);});}
   @JavascriptInterface public boolean bioAvail(){android.app.KeyguardManager k=(android.app.KeyguardManager)getSystemService(Context.KEYGUARD_SERVICE);return Build.VERSION.SDK_INT>=28&&k!=null&&k.isDeviceSecure();}
   @JavascriptInterface public boolean bioGet(){return getSharedPreferences("wb",0).getBoolean("bio",false);}
   @JavascriptInterface public void bioSet(boolean on){getSharedPreferences("wb",0).edit().putBoolean("bio",on).apply();runOnUiThread(()->{if(on)getWindow().addFlags(WindowManager.LayoutParams.FLAG_SECURE);else getWindow().clearFlags(WindowManager.LayoutParams.FLAG_SECURE);});}
   @JavascriptInterface public void save(String name,String txt){pendName=name;pendTxt=txt;runOnUiThread(()->{Intent i=new Intent(Intent.ACTION_CREATE_DOCUMENT);i.addCategory(Intent.CATEGORY_OPENABLE);i.setType("*/*");i.putExtra(Intent.EXTRA_TITLE,name);startActivityForResult(i,2);});}
  },"AndroidBridge");
  wv.setWebViewClient(new WebViewClient());
  wv.setWebChromeClient(new WebChromeClient(){
   public boolean onShowFileChooser(WebView w,ValueCallback<Uri[]> c,FileChooserParams p){if(cb!=null){cb.onReceiveValue(null);}cb=c;try{startActivityForResult(p.createIntent(),1);}catch(Exception e){cb=null;return false;}return true;}
   public boolean onJsConfirm(WebView w,String u,String m,JsResult r){new android.app.AlertDialog.Builder(MainActivity.this).setMessage(m).setPositiveButton("OK",(d,i)->r.confirm()).setNegativeButton("Cancel",(d,i)->r.cancel()).setOnCancelListener(d->r.cancel()).show();return true;}
  });
  if(bio())getWindow().addFlags(WindowManager.LayoutParams.FLAG_SECURE);needLock=true;
  wv.loadUrl("file:///android_asset/index.html");}
 protected void onActivityResult(int rq,int rs,Intent d){
  if(rq==1&&cb!=null){cb.onReceiveValue(rs==RESULT_OK&&d!=null?WebChromeClient.FileChooserParams.parseResult(rs,d):null);cb=null;}
  if(rq==3&&rs==RESULT_OK&&d!=null&&d.getData()!=null){try{getContentResolver().takePersistableUriPermission(d.getData(),Intent.FLAG_GRANT_READ_URI_PERMISSION|Intent.FLAG_GRANT_WRITE_URI_PERMISSION);}catch(Exception e){}getSharedPreferences("wb",0).edit().putString("syncUri",d.getData().toString()).apply();wv.evaluateJavascript("window.__syncPicked&&window.__syncPicked()",null);}
  if(rq==2&&rs==RESULT_OK&&d!=null&&pendTxt!=null){try{OutputStream o=getContentResolver().openOutputStream(d.getData());o.write(pendTxt.getBytes("UTF-8"));o.close();Toast.makeText(this,"Saved",Toast.LENGTH_SHORT).show();}catch(Exception e){Toast.makeText(this,"Could not save",Toast.LENGTH_SHORT).show();}}}
 boolean needLock=false,prompting=false;long leftAt=0;android.widget.LinearLayout ov;android.widget.TextView ovMsg;
 boolean bio(){return getSharedPreferences("wb",0).getBoolean("bio",false)&&Build.VERSION.SDK_INT>=28;}
 protected void onStop(){super.onStop();vis=false;leftAt=System.currentTimeMillis();}
 protected void onStart(){super.onStart();vis=true;if(bio()&&leftAt>0&&System.currentTimeMillis()-leftAt>30000)needLock=true;}
 protected void onResume(){super.onResume();if(bio()&&needLock){ov.setVisibility(View.VISIBLE);if(!prompting)getWindow().getDecorView().postDelayed(()->{if(needLock&&!prompting)lockNow();},400);}else ov.setVisibility(View.GONE);}
 void unlockOff(String why){getSharedPreferences("wb",0).edit().putBoolean("bio",false).apply();getWindow().clearFlags(WindowManager.LayoutParams.FLAG_SECURE);needLock=false;prompting=false;ov.setVisibility(View.GONE);Toast.makeText(this,why,Toast.LENGTH_LONG).show();}
 void lockNow(){
  if(Build.VERSION.SDK_INT<28){unlockOff("App lock is not supported on this phone");return;}
  try{prompting=true;ovMsg.setText("");ov.setVisibility(View.VISIBLE);
   android.hardware.biometrics.BiometricPrompt.Builder b=new android.hardware.biometrics.BiometricPrompt.Builder(this).setTitle("Unlock Weekly Budget");
   if(Build.VERSION.SDK_INT>=30)b.setAllowedAuthenticators(android.hardware.biometrics.BiometricManager.Authenticators.BIOMETRIC_WEAK|android.hardware.biometrics.BiometricManager.Authenticators.DEVICE_CREDENTIAL);else b.setDeviceCredentialAllowed(true);
   b.build().authenticate(new android.os.CancellationSignal(),getMainExecutor(),new android.hardware.biometrics.BiometricPrompt.AuthenticationCallback(){
    public void onAuthenticationSucceeded(android.hardware.biometrics.BiometricPrompt.AuthenticationResult r){prompting=false;needLock=false;ov.setVisibility(View.GONE);}
    public void onAuthenticationError(int c,CharSequence m){prompting=false;if(c==11||c==12||c==14||c==1){unlockOff("App lock turned off: "+m);}else ovMsg.setText(String.valueOf(m));}
   });
  }catch(Throwable e){unlockOff("App lock turned off: "+e.getClass().getSimpleName());}}
 public void onBackPressed(){wv.evaluateJavascript("(function(){return window.__back?window.__back():false})()",v->{if(!"true".equals(v))moveTaskToBack(true);});}
}
