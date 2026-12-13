const {contextBridge,ipcRenderer}=require('electron');
contextBridge.exposeInMainWorld('api',{
 getConfig:()=>ipcRenderer.invoke('cfg:get'),
 setConfig:c=>ipcRenderer.invoke('cfg:set',c),
 pickDir:()=>ipcRenderer.invoke('cfg:pick'),
 backupNow:()=>ipcRenderer.invoke('backup:now'),
 latestBackup:()=>ipcRenderer.invoke('backup:latest'),
 listBackups:()=>ipcRenderer.invoke('backup:list'),
 readBackup:f=>ipcRenderer.invoke('backup:read',f),
 pickMirror:()=>ipcRenderer.invoke('cfg:mirror'),
 updStatus:()=>ipcRenderer.invoke('upd:status'),
 updCheck:()=>ipcRenderer.invoke('upd:check'),
 updInstall:()=>ipcRenderer.invoke('upd:install'),
 savePdf:()=>ipcRenderer.invoke('pdf:save')
});
