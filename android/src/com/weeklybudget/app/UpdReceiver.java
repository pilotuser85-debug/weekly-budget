package com.weeklybudget.app;
import android.content.*;import android.content.pm.PackageInstaller;import android.widget.Toast;
public class UpdReceiver extends BroadcastReceiver{
 public void onReceive(Context c,Intent i){int st=i.getIntExtra(PackageInstaller.EXTRA_STATUS,-1);
  if(st==PackageInstaller.STATUS_PENDING_USER_ACTION){Intent n=(Intent)i.getParcelableExtra(Intent.EXTRA_INTENT);if(n!=null){n.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);c.startActivity(n);}}
  else if(st!=PackageInstaller.STATUS_SUCCESS){String m=i.getStringExtra(PackageInstaller.EXTRA_STATUS_MESSAGE);Toast.makeText(c,"Update not installed: "+(m==null?"unknown error":m),Toast.LENGTH_LONG).show();}}
}
