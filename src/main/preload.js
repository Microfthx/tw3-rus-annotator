'use strict';

const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('tw3rusAPI', {
  getState: () => ipcRenderer.invoke('rus:get-state'),
  loadDefaults: () => ipcRenderer.invoke('rus:load-defaults'),
  importExcel: (payload) => ipcRenderer.invoke('rus:import-excel', payload),
  convertExcel: () => ipcRenderer.invoke('rus:convert-excel'),
  convertDicom: () => ipcRenderer.invoke('rus:convert-dicom'),
  downloadTemplate: () => ipcRenderer.invoke('rus:download-template'),
  openAnnotatorWindow: () => ipcRenderer.invoke('rus:open-annotator-window'),
  chooseImageProject: () => ipcRenderer.invoke('rus:choose-image-project'),
  openRecentImageProject: () => ipcRenderer.invoke('rus:open-recent-image-project'),
  saveImageProject: (payload) => ipcRenderer.invoke('rus:save-image-project', payload),
  exportImageProjectExcel: (payload) => ipcRenderer.invoke('rus:export-image-project-excel', payload),
  getGradeOptions: () => ipcRenderer.invoke('rus:get-grade-options'),
  saveState: (payload) => ipcRenderer.invoke('rus:save-state', payload),
  openDataDir: () => ipcRenderer.invoke('rus:open-data-dir'),
  onStateUpdated: (handler) => {
    ipcRenderer.removeAllListeners('rus:state-updated');
    ipcRenderer.on('rus:state-updated', (_event, tables) => handler(tables));
  },
  onConversionCompleted: (handler) => {
    ipcRenderer.removeAllListeners('rus:conversion-complete');
    ipcRenderer.on('rus:conversion-complete', (_event, summary) => handler(summary));
  },
  onDicomProgress: (handler) => {
    ipcRenderer.removeAllListeners('rus:dicom-progress');
    ipcRenderer.on('rus:dicom-progress', (_event, payload) => handler(payload));
  },
});
