package com.weeklybudget.app;
import android.content.*;import android.database.Cursor;import android.net.Uri;import android.os.Build;import android.provider.MediaStore;import java.io.*;import java.util.*;
/* Automatic backups: a private copy in the app, and optionally one in Downloads/Weekly Budget Backups. */
class Bk{
 static final String PAT="weekly-budget-\\d{4}-\\d{2}-\\d{2}\\.json";
 static File dir(Context c){File d=new File(c.getFilesDir(),"backups");d.mkdirs();return d;}
 static String[] names(Context c){String[] a=dir(c).list((d,n)->n.matches(PAT));if(a==null)a=new String[0];Arrays.sort(a,Collections.reverseOrder());return a;}
 static boolean save(Context c,String name,String txt,boolean downloads){
  if(!name.matches(PAT))return false;
  try{byte[] b=txt.getBytes("UTF-8");OutputStream o=new FileOutputStream(new File(dir(c),name));o.write(b);o.close();
   String[] a=names(c);for(int i=30;i<a.length;i++)new File(dir(c),a[i]).delete();
   if(downloads&&Build.VERSION.SDK_INT>=29){try{toDownloads(c,name,b);}catch(Exception e){return false;}}
   return true;}catch(Exception e){return false;}}
 static void toDownloads(Context c,String name,byte[] b)throws Exception{
  ContentResolver r=c.getContentResolver();Uri base=MediaStore.Downloads.EXTERNAL_CONTENT_URI,u=null;
  Cursor q=r.query(base,new String[]{"_id"},"_display_name=?",new String[]{name},null);
  if(q!=null){if(q.moveToFirst())u=ContentUris.withAppendedId(base,q.getLong(0));q.close();}
  if(u==null){ContentValues v=new ContentValues();v.put("_display_name",name);v.put("mime_type","application/json");v.put("relative_path","Download/Weekly Budget Backups");u=r.insert(base,v);}
  OutputStream o=r.openOutputStream(u,"wt");o.write(b);o.close();}
 static String list(Context c){StringBuilder s=new StringBuilder("[");for(String n:names(c)){if(s.length()>1)s.append(',');s.append('"').append(n).append('"');}return s.append(']').toString();}
 static String read(Context c,String n){if(!n.matches(PAT))return "";try{InputStream in=new FileInputStream(new File(dir(c),n));ByteArrayOutputStream b=new ByteArrayOutputStream();byte[] buf=new byte[8192];int k;while((k=in.read(buf))>0)b.write(buf,0,k);in.close();return b.toString("UTF-8");}catch(Exception e){return "";}}
}
