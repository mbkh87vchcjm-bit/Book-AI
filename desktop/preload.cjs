'use strict';

const {contextBridge, ipcRenderer} = require('electron');

contextBridge.exposeInMainWorld('midadCyber', Object.freeze({
  chooseProject: () => ipcRenderer.invoke('cyber:choose-project'),
  getPolicy: () => ipcRenderer.invoke('cyber:get-policy'),
  savePolicy: (policy) => ipcRenderer.invoke('cyber:save-policy', policy),
  scanProject: () => ipcRenderer.invoke('cyber:scan-project'),
  exportReport: () => ipcRenderer.invoke('cyber:export-report'),
  exportSbom: () => ipcRenderer.invoke('cyber:export-sbom'),
  listToolCategories: () => ipcRenderer.invoke('cyber:list-tool-categories'),
  searchTools: (query) => ipcRenderer.invoke('cyber:search-tools', query),
  getEngineStatus: () => ipcRenderer.invoke('cyber:engine-status'),
  askEngine: (input) => ipcRenderer.invoke('cyber:ask-engine', input),
  clearAssistantConversation: () => ipcRenderer.invoke('cyber:clear-assistant-conversation'),
  listChatSessions: (input) => ipcRenderer.invoke('universal-chat:list-sessions', input),
  getChatSession: (input) => ipcRenderer.invoke('universal-chat:get-session', input),
  createChatSession: (input) => ipcRenderer.invoke('universal-chat:create-session', input),
  renameChatSession: (input) => ipcRenderer.invoke('universal-chat:rename-session', input),
  deleteChatSession: (input) => ipcRenderer.invoke('universal-chat:delete-session', input),
  migrateLegacyChatSessions: (input) => ipcRenderer.invoke('universal-chat:migrate-legacy-sessions', input),
  sendChatMessage: (input) => ipcRenderer.invoke('universal-chat:send-message', input),
  rateChatMessage: (input) => ipcRenderer.invoke('universal-chat:rate-message', input),
  chooseChatAttachments: (input) => ipcRenderer.invoke('universal-chat:choose-attachments', input),
  removeChatAttachment: (input) => ipcRenderer.invoke('universal-chat:remove-attachment', input),
  listChatSources: () => ipcRenderer.invoke('universal-chat:list-sources'),
  addChatSourceFolder: () => ipcRenderer.invoke('universal-chat:add-source-folder'),
  refreshChatSource: (input) => ipcRenderer.invoke('universal-chat:refresh-source', input),
  refreshChatSources: () => ipcRenderer.invoke('universal-chat:refresh-sources'),
  removeChatSource: (input) => ipcRenderer.invoke('universal-chat:remove-source', input),
  openChatSource: (input) => ipcRenderer.invoke('universal-chat:open-source', input)
}));
