// Runs main.js with a stand-in for Electron, to check backups and the window guards.
const Module=require('module'),fs=require('fs'),os=require('os'),path=require('path'),assert=require('assert');
const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'wb-'));
const handlers={},events={};let openHandler=null,stored='';
class BrowserWindow{constructor(){this.webContents={executeJavaScript:async()=>stored,on:(n,f)=>events[n]=f,setWindowOpenHandler:f=>openHandler=f}}
 on(){} loadFile(){} maximize(){} isDestroyed(){return false} isMinimized(){return false}}
const electron={BrowserWindow,Menu:{setApplicationMenu(){},buildFromTemplate:x=>x},Tray:class{},nativeImage:{},screen:{getAllDisplays:()=>[]},Notification:class{},dialog:{},
 ipcMain:{handle:(n,f)=>handlers[n]=f},
 app:{requestSingleInstanceLock:()=>true,setAppUserModelId(){},getPath:()=>tmp,whenReady:()=>Promise.resolve(),on(){},quit(){},isPackaged:false,getVersion:()=>'test',setLoginItemSettings(){}}};
const load=Module._load;Module._load=function(r,...a){return r==='electron'?electron:load.call(this,r,...a)};
global.setInterval=()=>0;
require('../main.js');
(async()=>{await new Promise(r=>setImmediate(r));
 const full=JSON.stringify({accounts:[{id:'a'}],bills:[]});
 stored=full;const file=await handlers['backup:now']();assert.strictEqual(fs.readFileSync(file,'utf8'),full);
 for(const bad of [JSON.stringify({accounts:[],bills:[]}),JSON.stringify({sample:true,accounts:[{id:'s'}],bills:[]}),'not json']){
  stored=bad;assert.strictEqual(await handlers['backup:now'](),null);assert.strictEqual(fs.readFileSync(file,'utf8'),full)}
 stored=JSON.stringify({enc:1,ct:'x'});assert.ok(await handlers['backup:now'](),'a password-protected backup is still saved');
 let stopped=false;events['will-navigate']({preventDefault:()=>stopped=true});assert.ok(stopped);
 assert.deepStrictEqual(openHandler(),{action:'deny'});
 fs.rmSync(tmp,{recursive:true,force:true});console.log('main.js: ok')})().catch(e=>{console.error(e);process.exit(1)});
