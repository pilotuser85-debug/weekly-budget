package com.weeklybudget.app;
import android.content.*;
public class BootReceiver extends BroadcastReceiver{
 public void onReceive(Context c,Intent i){String j=c.getSharedPreferences("wb",0).getString("rem","");if(!j.isEmpty())Rem.schedule(c,j);}
}
