import { contextBridge, ipcRenderer } from 'electron'
import type { Book, Bookmark, Annotation, ReadingProgress, AppSettings, IpcResponse, TocEntry, SearchResult } from '../shared/types'

const api = {
  // 调试
  getDebugInfo: (): Promise<IpcResponse<any>> => ipcRenderer.invoke('debug:getInfo'),
  getLogs: (): Promise<IpcResponse<string>> => ipcRenderer.invoke('debug:getLogs'),
  openDevTools: (): Promise<IpcResponse<void>> => ipcRenderer.invoke('debug:openDevTools'),
  // 图书管理
  importBooks: (): Promise<IpcResponse<Book[]>> => ipcRenderer.invoke('book:import'),
  importFiles: (filePaths: string[]): Promise<IpcResponse<Book[]>> => ipcRenderer.invoke('book:importFiles', filePaths),
  getBooks: (categoryId?: string): Promise<IpcResponse<Book[]>> => ipcRenderer.invoke('book:list', categoryId),
  getBook: (id: string): Promise<IpcResponse<Book | null>> => ipcRenderer.invoke('book:get', id),
  deleteBook: (id: string): Promise<IpcResponse<void>> => ipcRenderer.invoke('book:delete', id),
  updateBookMeta: (id: string, data: Partial<Book>): Promise<IpcResponse<void>> => ipcRenderer.invoke('book:updateMeta', id, data),
  getBookFilePath: (id: string): Promise<IpcResponse<string | null>> => ipcRenderer.invoke('book:getFilePath', id),

  // 阅读进度
  saveProgress: (bookId: string, progress: ReadingProgress): Promise<IpcResponse<void>> => ipcRenderer.invoke('progress:save', bookId, progress),
  getProgress: (bookId: string): Promise<IpcResponse<ReadingProgress | null>> => ipcRenderer.invoke('progress:get', bookId),

  // 书签
  addBookmark: (bookmark: Omit<Bookmark, 'id' | 'createdAt'>): Promise<IpcResponse<Bookmark>> => ipcRenderer.invoke('bookmark:add', bookmark),
  getBookmarks: (bookId: string): Promise<IpcResponse<Bookmark[]>> => ipcRenderer.invoke('bookmark:list', bookId),
  deleteBookmark: (id: string): Promise<IpcResponse<void>> => ipcRenderer.invoke('bookmark:delete', id),

  // 笔记
  addAnnotation: (annotation: Omit<Annotation, 'id' | 'createdAt' | 'updatedAt'>): Promise<IpcResponse<Annotation>> => ipcRenderer.invoke('annotation:add', annotation),
  getAnnotations: (bookId: string): Promise<IpcResponse<Annotation[]>> => ipcRenderer.invoke('annotation:list', bookId),
  deleteAnnotation: (id: string): Promise<IpcResponse<void>> => ipcRenderer.invoke('annotation:delete', id),
  exportAnnotations: (bookId: string): Promise<IpcResponse<string>> => ipcRenderer.invoke('annotation:export', bookId),

  // 分类
  getCategories: (): Promise<IpcResponse<any[]>> => ipcRenderer.invoke('category:list'),
  addCategory: (name: string, color?: string): Promise<IpcResponse<any>> => ipcRenderer.invoke('category:add', name, color),
  deleteCategory: (id: string): Promise<IpcResponse<void>> => ipcRenderer.invoke('category:delete', id),

  // 设置
  getSettings: (): Promise<IpcResponse<AppSettings>> => ipcRenderer.invoke('settings:get'),
  saveSetting: (key: string, value: any): Promise<IpcResponse<void>> => ipcRenderer.invoke('settings:save', key, value),

  // 图书高级功能
  readFile: (filePath: string): Promise<IpcResponse<string>> => ipcRenderer.invoke('book:readFile', filePath),
  parseEpubToc: (filePath: string): Promise<IpcResponse<TocEntry[]>> => ipcRenderer.invoke('book:parseEpubToc', filePath),
  extractEpubText: (filePath: string): Promise<IpcResponse<string>> => ipcRenderer.invoke('book:extractEpubText', filePath),
  searchBook: (filePath: string, keyword: string, format: string): Promise<IpcResponse<SearchResult[]>> => ipcRenderer.invoke('book:search', filePath, keyword, format),

  // 数据导入导出
  exportData: (): Promise<IpcResponse<string>> => ipcRenderer.invoke('data:export'),
  importData: (): Promise<IpcResponse<number>> => ipcRenderer.invoke('data:import'),
  getDataStats: (): Promise<IpcResponse<any>> => ipcRenderer.invoke('data:getStats'),
  clearCache: (): Promise<IpcResponse<string>> => ipcRenderer.invoke('data:clearCache'),

  // Markdown 导出
  exportBookmarksMarkdown: (bookId: string): Promise<IpcResponse<string>> => ipcRenderer.invoke('bookmark:exportMarkdown', bookId),
  exportAnnotationsMarkdown: (bookId: string): Promise<IpcResponse<string>> => ipcRenderer.invoke('annotation:exportMarkdown', bookId)
}

contextBridge.exposeInMainWorld('electronAPI', api)

export type ElectronAPI = typeof api
