/**
 * Ponte segura entre o shell Electron e a interface.
 * Só expõe o necessário: identificação da plataforma, pacotes locais e ações
 * de sistema permitidas. Nada de acesso a Node ou ao sistema de arquivos.
 */
const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('clickjogos', {
  platform: 'electron',
  localGameBase: 'cjgame://local/',
  getLocalGames: () => ipcRenderer.invoke('games:list'),
  getAppInfo: () => ipcRenderer.invoke('app:info'),
  openGamesFolder: () => ipcRenderer.invoke('games:open-folder'),
  openExternal: (url) => ipcRenderer.invoke('shell:open-external', url),
});
