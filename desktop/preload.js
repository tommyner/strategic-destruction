// The only door from the game page to the window: is it full screen, and switch it
const {contextBridge, ipcRenderer} = require('electron');
let full = ipcRenderer.sendSync('full?'); ipcRenderer.on('full', (e, on) => { full = !!on; dispatchEvent(new Event('sd-full')); });
contextBridge.exposeInMainWorld('SD_DESK', {isFull: () => full, setFull: on => ipcRenderer.send('full', !!on)});
