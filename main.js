const {app,BrowserWindow,Menu,ipcMain,dialog,Tray,nativeImage,screen,Notification}=require('electron');
const fs=require('fs');const path=require('path');
const gotLock=app.requestSingleInstanceLock();if(!gotLock){app.quit()}
app.setAppUserModelId('com.weeklybudget.app');
let win=null,tray=null,quitting=false;
const cfgPath=()=>path.join(app.getPath('userData'),'config.json');
const defDir=()=>path.join(app.getPath('documents'),'Weekly Budget Backups');
function loadCfg(){const c={autoBackup:true,backupDir:defDir(),keep:30,mirrorDir:'',closeToTray:false,startup:false};try{Object.assign(c,JSON.parse(fs.readFileSync(cfgPath(),'utf8')))}catch(e){}return c}
function saveCfg(c){fs.mkdirSync(path.dirname(cfgPath()),{recursive:true});fs.writeFileSync(cfgPath(),JSON.stringify(c))}
async function doBackup(){
 const c=loadCfg();
 const data=await win.webContents.executeJavaScript("localStorage.getItem('weeklyBudget.v1')");
 if(!data)return null;
 /* an empty or sample budget must not overwrite today's good backup */
 try{const o=JSON.parse(data);if(!o.enc&&(o.sample||!((o.accounts||[]).length||(o.bills||[]).length)))return null}catch(e){return null}
 fs.mkdirSync(c.backupDir,{recursive:true});
 const d=new Date(),p=n=>String(n).padStart(2,'0');
 const name=`weekly-budget-${d.getFullYear()}-${p(d.getMonth()+1)}-${p(d.getDate())}.json`;
 fs.writeFileSync(path.join(c.backupDir,name),data);
 if(c.mirrorDir){try{fs.mkdirSync(c.mirrorDir,{recursive:true});fs.writeFileSync(path.join(c.mirrorDir,name),data)}catch(e){}}
 const files=fs.readdirSync(c.backupDir).filter(f=>/^weekly-budget-\d{4}-\d{2}-\d{2}\.json$/.test(f)).sort();
 while(files.length>c.keep)fs.unlinkSync(path.join(c.backupDir,files.shift()));
 return path.join(c.backupDir,name);
}
function savedBounds(){const b=loadCfg().win;if(!b||!b.width||!b.height)return{};
 const ok=screen.getAllDisplays().some(d=>{const a=d.workArea;return b.x!==undefined&&b.x+b.width>a.x+60&&b.x<a.x+a.width-60&&b.y>=a.y-10&&b.y<a.y+a.height-60});
 return ok?{x:b.x,y:b.y,width:b.width,height:b.height}:{width:b.width,height:b.height}}
function keepBounds(){if(!win||win.isDestroyed()||win.isMinimized()||win.isFullScreen())return;
 const c=loadCfg(),max=win.isMaximized();const prev=c.win||{};const nb=max?Object.assign({},prev,{max:true}):Object.assign({},win.getBounds(),{max:false});
 try{saveCfg(Object.assign(c,{win:nb}))}catch(e){}}
function create(){
 const sb=savedBounds();
 win=new BrowserWindow(Object.assign({width:1400,height:900},sb,{title:'Weekly Budget',icon:path.join(__dirname,'icon.png'),autoHideMenuBar:true,webPreferences:{backgroundThrottling:false,contextIsolation:true,preload:path.join(__dirname,'preload.js')}}));
 if(loadCfg().win&&loadCfg().win.max)win.maximize();
 let tm=null;const later=()=>{clearTimeout(tm);tm=setTimeout(keepBounds,500)};
 ['resize','move','maximize','unmaximize'].forEach(ev=>win.on(ev,later));
 win.webContents.on('will-navigate',e=>e.preventDefault());win.webContents.setWindowOpenHandler(()=>({action:'deny'}));
 Menu.setApplicationMenu(null);win.loadFile('index.html');
 let closing=false;
 win.on('close',async e=>{
  keepBounds();
  if(closing)return;
  const c=loadCfg();
  if(c.closeToTray&&!quitting){e.preventDefault();if(c.autoBackup)try{await doBackup()}catch(x){}win.hide();win.webContents.executeJavaScript('lockNow()').catch(()=>{});return}
  closing=true;
  if(c.autoBackup){e.preventDefault();try{await doBackup()}catch(x){}}
  win.destroy();
 });
}
ipcMain.handle('cfg:get',()=>loadCfg());
ipcMain.handle('sync:info',()=>loadCfg().syncFile||'');
ipcMain.handle('sync:pick',async()=>{const r=await dialog.showOpenDialog(win,{title:'Choose a folder inside Google Drive',properties:['openDirectory','createDirectory']});if(r.canceled||!r.filePaths[0])return '';const f=path.join(r.filePaths[0],'WeeklyBudget-sync.wbsync');const n=Object.assign(loadCfg(),{syncFile:f});saveCfg(n);return f});
ipcMain.handle('sync:read',()=>{const f=loadCfg().syncFile;if(!f)return null;try{return fs.existsSync(f)?fs.readFileSync(f,'utf8'):null}catch(e){throw new Error('Could not read the sync file. Is Google Drive running?')}});
ipcMain.handle('sync:write',(e,t)=>{const f=loadCfg().syncFile;if(!f)throw new Error('No sync file chosen');try{fs.writeFileSync(f,t,'utf8');return true}catch(x){throw new Error('Could not write the sync file. Is the folder available?')}});
ipcMain.handle('sync:clear',()=>{const n=loadCfg();delete n.syncFile;saveCfg(n);return true});
ipcMain.handle('cfg:set',(e,c)=>{const n=Object.assign(loadCfg(),c);saveCfg(n);applyCfg();return n});
ipcMain.handle('cfg:pick',async()=>{const r=await dialog.showOpenDialog(win,{properties:['openDirectory','createDirectory']});if(!r.canceled&&r.filePaths[0]){const n=Object.assign(loadCfg(),{backupDir:r.filePaths[0]});saveCfg(n);return n}return loadCfg()});
ipcMain.handle('backup:now',()=>doBackup());
ipcMain.handle('tracker:pay',()=>{try{const f=path.join(app.getPath('appData'),'Pay Tracker','weekly-pay.json');return fs.existsSync(f)?fs.readFileSync(f,'utf8'):''}catch(e){return ''}});
ipcMain.handle('tracker:open',async()=>{const {shell}=require('electron');const exe=path.join(process.env.LOCALAPPDATA||'','Programs','Pay Tracker','Pay Tracker.exe');if(!fs.existsSync(exe))return false;return (await shell.openPath(exe))===''});
ipcMain.handle('backup:latest',()=>{const c=loadCfg();try{const f=fs.readdirSync(c.backupDir).filter(f=>/^weekly-budget-\d{4}-\d{2}-\d{2}\.json$/.test(f)).sort().pop();return f?fs.readFileSync(path.join(c.backupDir,f),'utf8'):null}catch(e){return null}});
function mkTray(){if(tray)return;try{tray=new Tray(nativeImage.createFromPath(path.join(__dirname,'icon.png')).resize({width:16,height:16}));tray.setToolTip('Weekly Budget');
 const show=()=>{win.show();win.focus()};tray.on('click',show);
 tray.setContextMenu(Menu.buildFromTemplate([{label:'Open Weekly Budget',click:show},{label:'Quit',click:()=>{quitting=true;app.quit()}}]))}catch(e){}}
function applyCfg(){const c=loadCfg();try{app.setLoginItemSettings({openAtLogin:!!c.startup})}catch(e){}if(c.closeToTray)mkTray();else if(tray){tray.destroy();tray=null}}
const listBk=()=>{const c=loadCfg();try{return fs.readdirSync(c.backupDir).filter(f=>/^weekly-budget-\d{4}-\d{2}-\d{2}\.json$/.test(f)).sort().reverse()}catch(e){return[]}};
ipcMain.handle('backup:list',()=>listBk());
ipcMain.handle('backup:read',(e,f)=>{if(!listBk().includes(f))return null;return fs.readFileSync(path.join(loadCfg().backupDir,f),'utf8')});
ipcMain.handle('cfg:mirror',async()=>{const r=await dialog.showOpenDialog(win,{properties:['openDirectory','createDirectory']});if(!r.canceled&&r.filePaths[0]){const n=Object.assign(loadCfg(),{mirrorDir:r.filePaths[0]});saveCfg(n);return n}return loadCfg()});
let remList=[],remTimers=[];
function schedRem(){remTimers.forEach(clearTimeout);remTimers=[];const now=Date.now();remList.forEach(r=>{const d=r.t-now;if(d>0&&d<20*864e5)remTimers.push(setTimeout(()=>{try{const n=new Notification({title:r.title,body:r.text,icon:path.join(__dirname,'icon.png')});n.on('click',()=>{if(win){win.show();win.focus()}});n.show()}catch(e){}},d))})}
ipcMain.handle('rem:set',(e,j)=>{try{remList=JSON.parse(j)}catch(x){remList=[]}schedRem();return true});
setInterval(schedRem,3*3600*1000);
ipcMain.handle('pdf:save',async()=>{const r=await dialog.showSaveDialog(win,{defaultPath:path.join(app.getPath('documents'),'weekly-budget.pdf'),filters:[{name:'PDF',extensions:['pdf']}]});if(r.canceled||!r.filePath)return null;
 const buf=await win.webContents.printToPDF({landscape:true,printBackground:true,preferCSSPageSize:true});fs.writeFileSync(r.filePath,buf);return r.filePath});
let upd={state:'idle',msg:''};
function initUpdater(){if(!app.isPackaged)return;try{const {autoUpdater}=require('electron-updater');autoUpdater.autoDownload=true;autoUpdater.autoInstallOnAppQuit=true;
 autoUpdater.on('checking-for-update',()=>upd={state:'checking',msg:'Checking for updates'});
 autoUpdater.on('update-available',i=>upd={state:'downloading',msg:'Version '+i.version+' found, downloading'});
 autoUpdater.on('update-not-available',()=>upd={state:'none',msg:'You have the latest version ('+app.getVersion()+')'});
 autoUpdater.on('update-downloaded',i=>upd={state:'ready',msg:'Version '+i.version+' is ready. It installs when you close the app, or restart now.'});
 autoUpdater.on('error',e=>upd={state:'error',msg:'Update check failed: '+(e&&e.message?e.message.split('\n')[0]:'unknown error')});
 ipcMain.handle('upd:check',async()=>{try{await autoUpdater.checkForUpdates()}catch(e){upd={state:'error',msg:'Update check failed'}}return upd});
 ipcMain.handle('upd:install',()=>{quitting=true;autoUpdater.quitAndInstall(true,true)});
 setTimeout(()=>autoUpdater.checkForUpdates().catch(()=>{}),8000)}catch(e){}}
ipcMain.handle('upd:status',()=>Object.assign({version:app.getVersion(),packaged:app.isPackaged},upd));
app.whenReady().then(()=>{if(!gotLock)return;create();applyCfg();initUpdater();setInterval(()=>{if(loadCfg().autoBackup&&win&&!win.isDestroyed())doBackup().catch(()=>{})},3600000)});
app.on('second-instance',()=>{if(win){if(win.isMinimized())win.restore();win.show();win.focus()}});
app.on('before-quit',()=>{quitting=true});
app.on('window-all-closed',()=>app.quit());
