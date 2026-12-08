const {app, BrowserWindow, session} = require('electron');
const path = require('node:path');

app.whenReady().then(() => {
  session.defaultSession.setPermissionRequestHandler((_contents, permission, callback) => {
    callback(permission === 'pointerLock');
  });
  session.defaultSession.webRequest.onBeforeRequest({urls:['http://*/*','https://*/*','ws://*/*','wss://*/*']}, (_details, callback) => callback({cancel:true}));
  const win = new BrowserWindow({
    title:'PlantDoctor · Shift Operator', width:1360, height:870, minWidth:850, minHeight:640,
    show:false, backgroundColor:'#131c18', autoHideMenuBar:true,
    webPreferences:{sandbox:true, contextIsolation:true, nodeIntegration:false, webSecurity:true}
  });
  win.webContents.setWindowOpenHandler(() => ({action:'deny'}));
  win.webContents.on('will-navigate', e => e.preventDefault());
  win.once('ready-to-show', () => win.show());
  win.loadFile(path.join(__dirname,'../dist/index.html'), {query:{desktop:'1'}});
});
app.on('window-all-closed', () => app.quit());
