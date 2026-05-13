// ============ 图书相关 ============

export interface Book {
  id: string
  title: string
  author: string
  cover?: string        // base64 或文件路径
  format: BookFormat
  filePath: string
  fileSize: number
  category?: string
  description?: string
  createdAt: string
  updatedAt: string
  lastReadAt?: string
  currentPosition?: BookPosition
  progress: number       // 0-100
}

export enum BookFormat {
  PDF = 'pdf',
  EPUB = 'epub',
  TXT = 'txt'
}

export interface BookPosition {
  chapterIndex: number
  chapterTitle: string
  /** PDF 用 pageNumber, EPUB 用 cfi, TXT 用字符偏移 */
  offset: string
  percentage: number    // 0-100
}

// ============ 书签相关 ============

export interface Bookmark {
  id: string
  bookId: string
  chapterIndex: number
  chapterTitle: string
  /** 定位信息 (PDF:页码, EPUB:cfi, TXT:字符偏移) */
  location: string
  text: string          // 书签所在位置的文字摘录
  note?: string         // 备注
  color: string         // 标记颜色
  createdAt: string
}

// ============ 笔记/批注 ============

export interface Annotation {
  id: string
  bookId: string
  type: AnnotationType
  chapterIndex: number
  chapterTitle: string
  /** 选中文本 */
  selectedText: string
  /** 定位信息 */
  location: string
  content: string       // 笔记内容
  color: string
  createdAt: string
  updatedAt: string
}

export enum AnnotationType {
  HIGHLIGHT = 'highlight',
  NOTE = 'note',
  UNDERLINE = 'underline'
}

// ============ 分类 ============

export interface Category {
  id: string
  name: string
  description?: string
  color?: string
  sortOrder: number
  createdAt: string
}

// ============ 阅读进度 ============

export interface ReadingProgress {
  id: string
  bookId: string
  position: BookPosition
  progress: number       // 0-100
  readingTime: number    // 累计阅读秒数
  updatedAt: string
}

// ============ 目录条目 ============

export interface TocEntry {
  id: string
  label: string
  href: string
  /** 子章节 */
  subitems?: TocEntry[]
}

// ============ 搜索结果 ============

export interface SearchResult {
  /** 匹配段落上下文 */
  context: string
  /** 在全文中的字符偏移（TXT 用） */
  offset: number
  /** 页码（PDF 用） */
  pageNumber?: number
  /** EPUB 章节索引 */
  chapterIndex?: number
  /** EPUB CFI（可定位跳转） */
  cfi?: string
  /** 匹配词附近的原文 */
  matchText: string
  /** 书本 ID */
  bookId: string
  /** 书名 */
  bookTitle: string
}

// ============ 设置 ============

export interface AppSettings {
  theme: 'light' | 'dark' | 'sepia'
  fontSize: number
  fontFamily: string
  lineHeight: number
  pageWidth: 'full' | 'narrow' | 'medium'
  /** 背景亮度 0.6~1.0（仅护眼模式生效） */
  backgroundBrightness: number
  autoScrollSpeed: number   // 0 为关闭
  language: 'zh-CN' | 'en'
  exportPath: string
}

// ============ IPC 通信类型 ============

export interface IpcResponse<T = unknown> {
  success: boolean
  data?: T
  error?: string
}

// ============ 导入结果 ============

export interface ImportResult {
  success: boolean
  bookId?: string
  title?: string
  error?: string
  format?: string
}
