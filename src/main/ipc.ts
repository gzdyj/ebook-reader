import { ipcMain, dialog, app, BrowserWindow } from 'electron'
import { v4 as uuidv4 } from 'uuid'
import path from 'path'
import fs from 'fs'
import AdmZip from 'adm-zip'
import { getDatabase, saveDatabase, getDbPath } from './db'
import { logger } from './logger'
import type { IpcResponse, Book, Bookmark, Annotation, AppSettings, ReadingProgress, TocEntry, SearchResult } from '../shared/types'

// ============ 通用辅助函数 ============

function success<T>(data: T): IpcResponse<T> {
  return { success: true, data }
}

function error(msg: string): IpcResponse {
  return { success: false, error: msg }
}

/** sql.js exec 结果转对象数组 */
function rowsToObjects<T>(result: { columns: string[]; values: any[][] } | undefined): T[] {
  if (!result || !result.values || result.values.length === 0) return []
  return result.values.map(row => {
    const obj: any = {}
    result.columns.forEach((col, i) => { obj[col] = row[i] })
    return obj as T
  })
}

/** 获取单行结果 */
function firstRow<T>(result: { columns: string[]; values: any[][] } | undefined): T | null {
  const rows = rowsToObjects<T>(result)
  return rows.length > 0 ? rows[0] : null
}

/** 执行查询并返回对象数组 */
function queryAll<T>(sql: string, params?: any[]): T[] {
  const db = getDatabase()
  if (params && params.length > 0) {
    const stmt = db.prepare(sql)
    stmt.bind(params)
    const results: T[] = []
    while (stmt.step()) {
      results.push(stmt.getAsObject() as T)
    }
    stmt.free()
    return results
  }
  return rowsToObjects<T>(db.exec(sql)[0])
}

/** 执行查询并返回单行 */
function queryOne<T>(sql: string, params?: any[]): T | null {
  const rows = queryAll<T>(sql, params)
  return rows.length > 0 ? rows[0] : null
}

/** 执行修改语句 */
function execute(sql: string, params?: any[]): void {
  const db = getDatabase()
  db.run(sql, params)
  saveDatabase()
}

function bookRowToBook(r: any): Book {
  return {
    id: r.id,
    title: r.title,
    author: r.author,
    cover: r.cover || undefined,
    format: r.format,
    filePath: r.file_path,
    fileSize: r.file_size,
    category: r.category_id || undefined,
    description: r.description || undefined,
    createdAt: r.created_at,
    updatedAt: r.updated_at,
    lastReadAt: r.last_read_at || undefined,
    currentPosition: {
      chapterIndex: r.current_chapter_index || 0,
      chapterTitle: r.current_chapter_title || '',
      offset: r.current_offset || '',
      percentage: r.current_percentage || 0
    },
    progress: r.progress || 0
  }
}

// ============ IPC 处理器 ============

async function handleImportBooks(): Promise<IpcResponse<Book[]>> {
  try {
    const result = await dialog.showOpenDialog({
      title: '选择电子书文件',
      filters: [
        { name: '电子书', extensions: ['pdf', 'epub', 'txt'] },
        { name: 'PDF', extensions: ['pdf'] },
        { name: 'EPUB', extensions: ['epub'] },
        { name: '文本文件', extensions: ['txt'] }
      ],
      properties: ['openFile', 'multiSelections']
    })

    if (result.canceled || result.filePaths.length === 0) {
      return success([])
    }

    const imported: Book[] = []
    const errors: string[] = []

    for (const filePath of result.filePaths) {
      try {
        const stats = fs.statSync(filePath)
        const ext = path.extname(filePath).toLowerCase().replace('.', '')
        if (!['pdf', 'epub', 'txt'].includes(ext)) continue

        const existing = queryOne<{ id: string }>('SELECT id FROM books WHERE file_path = ?', [filePath])
        if (existing) {
          errors.push(`${path.basename(filePath)}: 已存在`)
          continue
        }

        const id = uuidv4()
        const title = path.basename(filePath, path.extname(filePath))
        const now = new Date().toISOString()

        execute(
          `INSERT INTO books (id, title, author, format, file_path, file_size, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
          [id, title, '未知作者', ext, filePath, stats.size, now, now]
        )
        execute(
          `INSERT OR IGNORE INTO reading_progress (id, book_id, chapter_index, chapter_title, offset, percentage, progress, reading_time, updated_at)
           VALUES (?, ?, 0, '', '', 0, 0, 0, ?)`,
          [uuidv4(), id, now]
        )

        imported.push({
          id, title, author: '未知作者',
          format: ext as Book['format'],
          filePath, fileSize: stats.size,
          createdAt: now, updatedAt: now, progress: 0
        })
      } catch (e: any) {
        errors.push(`${path.basename(filePath)}: ${e.message}`)
        logger.error(`导入失败: ${filePath}`, { error: e.message })
      }
    }

    logger.info(`导入完成: ${imported.length} 成功, ${errors.length} 失败`)
    return success(imported)
  } catch (e: any) {
    logger.error('导入异常', { error: e.message })
    return error(e.message)
  }
}

function handleGetBooks(categoryId?: string): IpcResponse<Book[]> {
  try {
    let rows: Book[]
    if (categoryId && categoryId !== 'cat-all') {
      rows = queryAll<any>(
        'SELECT * FROM books WHERE category_id = ? ORDER BY updated_at DESC',
        [categoryId]
      )
    } else {
      rows = queryAll<any>('SELECT * FROM books ORDER BY updated_at DESC')
    }
    return success(rows.map(bookRowToBook))
  } catch (e: any) {
    return error(e.message)
  }
}

function handleGetBook(id: string): IpcResponse<Book | null> {
  try {
    const row = queryOne<any>('SELECT * FROM books WHERE id = ?', [id])
    return success(row ? bookRowToBook(row) : null)
  } catch (e: any) {
    return error(e.message)
  }
}

function handleDeleteBook(id: string): IpcResponse<void> {
  try {
    execute('DELETE FROM books WHERE id = ?', [id])
    logger.info(`删除图书: ${id}`)
    return success(undefined)
  } catch (e: any) {
    return error(e.message)
  }
}

function handleUpdateBookMeta(id: string, data: Partial<Book>): IpcResponse<void> {
  try {
    const updates: string[] = []
    const params: any[] = []

    if (data.title !== undefined) { updates.push('title = ?'); params.push(data.title) }
    if (data.author !== undefined) { updates.push('author = ?'); params.push(data.author) }
    if (data.description !== undefined) { updates.push('description = ?'); params.push(data.description) }
    if (data.category !== undefined) { updates.push('category_id = ?'); params.push(data.category) }
    if (data.cover !== undefined) { updates.push('cover = ?'); params.push(data.cover) }
    updates.push("updated_at = datetime('now','localtime')")

    if (updates.length > 1) {
      execute(`UPDATE books SET ${updates.join(', ')} WHERE id = ?`, [...params, id])
      logger.info(`更新元数据: ${id}`)
    }
    return success(undefined)
  } catch (e: any) {
    return error(e.message)
  }
}

function handleGetBookFilePath(id: string): IpcResponse<string | null> {
  try {
    const row = queryOne<{ file_path: string }>('SELECT file_path FROM books WHERE id = ?', [id])
    return success(row?.file_path || null)
  } catch (e: any) {
    return error(e.message)
  }
}

// --- 阅读进度 ---

function handleSaveProgress(bookId: string, progress: ReadingProgress): IpcResponse<void> {
  try {
    execute(
      `UPDATE reading_progress SET chapter_index=?, chapter_title=?, offset=?,
       percentage=?, progress=?, reading_time=?, updated_at=datetime('now','localtime')
       WHERE book_id=?`,
      [progress.position.chapterIndex, progress.position.chapterTitle,
       progress.position.offset, progress.position.percentage,
       progress.progress, progress.readingTime, bookId]
    )
    execute(
      `UPDATE books SET current_chapter_index=?, current_chapter_title=?,
       current_offset=?, current_percentage=?, progress=?,
       last_read_at=datetime('now','localtime'), updated_at=datetime('now','localtime')
       WHERE id=?`,
      [progress.position.chapterIndex, progress.position.chapterTitle,
       progress.position.offset, progress.position.percentage,
       progress.progress, bookId]
    )
    return success(undefined)
  } catch (e: any) {
    return error(e.message)
  }
}

function handleGetProgress(bookId: string): IpcResponse<ReadingProgress | null> {
  try {
    const row = queryOne<any>('SELECT * FROM reading_progress WHERE book_id = ?', [bookId])
    if (!row) return success(null)
    return success({
      id: row.id,
      bookId: row.book_id,
      position: {
        chapterIndex: row.chapter_index,
        chapterTitle: row.chapter_title,
        offset: row.offset,
        percentage: row.percentage
      },
      progress: row.progress,
      readingTime: row.reading_time,
      updatedAt: row.updated_at
    })
  } catch (e: any) {
    return error(e.message)
  }
}

// --- 书签 ---

function handleAddBookmark(bookmark: Omit<Bookmark, 'id' | 'createdAt'>): IpcResponse<Bookmark> {
  try {
    const id = uuidv4()
    const now = new Date().toISOString()
    execute(
      `INSERT INTO bookmarks (id, book_id, chapter_index, chapter_title, location, text, note, color, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [id, bookmark.bookId, bookmark.chapterIndex, bookmark.chapterTitle,
       bookmark.location, bookmark.text, bookmark.note || null, bookmark.color, now]
    )
    return success({ ...bookmark, id, createdAt: now })
  } catch (e: any) {
    return error(e.message)
  }
}

function handleGetBookmarks(bookId: string): IpcResponse<Bookmark[]> {
  try {
    const rows = queryAll<any>(
      'SELECT * FROM bookmarks WHERE book_id = ? ORDER BY created_at DESC', [bookId]
    )
    return success(rows.map(r => ({
      id: r.id, bookId: r.book_id, chapterIndex: r.chapter_index,
      chapterTitle: r.chapter_title, location: r.location, text: r.text,
      note: r.note || undefined, color: r.color, createdAt: r.created_at
    })))
  } catch (e: any) {
    return error(e.message)
  }
}

function handleDeleteBookmark(id: string): IpcResponse<void> {
  try {
    execute('DELETE FROM bookmarks WHERE id = ?', [id])
    return success(undefined)
  } catch (e: any) {
    return error(e.message)
  }
}

// --- 笔记/批注 ---

function handleAddAnnotation(a: Omit<Annotation, 'id' | 'createdAt' | 'updatedAt'>): IpcResponse<Annotation> {
  try {
    const id = uuidv4()
    const now = new Date().toISOString()
    execute(
      `INSERT INTO annotations (id, book_id, type, chapter_index, chapter_title, selected_text, location, content, color, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [id, a.bookId, a.type, a.chapterIndex, a.chapterTitle, a.selectedText,
       a.location, a.content, a.color, now, now]
    )
    return success({ ...a, id, createdAt: now, updatedAt: now })
  } catch (e: any) {
    return error(e.message)
  }
}

function handleGetAnnotations(bookId: string): IpcResponse<Annotation[]> {
  try {
    const rows = queryAll<any>(
      'SELECT * FROM annotations WHERE book_id = ? ORDER BY created_at DESC', [bookId]
    )
    return success(rows.map(r => ({
      id: r.id, bookId: r.book_id, type: r.type, chapterIndex: r.chapter_index,
      chapterTitle: r.chapter_title, selectedText: r.selected_text,
      location: r.location, content: r.content, color: r.color,
      createdAt: r.created_at, updatedAt: r.updated_at
    })))
  } catch (e: any) {
    return error(e.message)
  }
}

function handleDeleteAnnotation(id: string): IpcResponse<void> {
  try {
    execute('DELETE FROM annotations WHERE id = ?', [id])
    return success(undefined)
  } catch (e: any) {
    return error(e.message)
  }
}

// --- 分类 ---

function handleGetCategories(): IpcResponse<any[]> {
  try {
    const rows = queryAll<any>('SELECT * FROM categories ORDER BY sort_order ASC')
    return success(rows.map(r => ({
      id: r.id, name: r.name,
      description: r.description || undefined,
      color: r.color, sortOrder: r.sort_order, createdAt: r.created_at
    })))
  } catch (e: any) {
    return error(e.message)
  }
}

function handleAddCategory(name: string, color?: string): IpcResponse<any> {
  try {
    const id = uuidv4()
    const maxRow = queryOne<{ m: number }>('SELECT MAX(sort_order) as m FROM categories')
    const sortOrder = (maxRow?.m ?? 0) + 1
    execute('INSERT INTO categories (id, name, color, sort_order) VALUES (?, ?, ?, ?)',
      [id, name, color || '#1890ff', sortOrder])
    return success({
      id, name, color: color || '#1890ff', sortOrder,
      createdAt: new Date().toISOString()
    })
  } catch (e: any) {
    return error(e.message)
  }
}

function handleDeleteCategory(id: string): IpcResponse<void> {
  try {
    execute('DELETE FROM categories WHERE id = ?', [id])
    return success(undefined)
  } catch (e: any) {
    return error(e.message)
  }
}

// --- 设置 ---

function handleGetSettings(): IpcResponse<AppSettings> {
  try {
    const rows = queryAll<{ key: string; value: string }>('SELECT key, value FROM settings')
    const settings: any = {}
    for (const row of rows) {
      try { settings[row.key] = JSON.parse(row.value) }
      catch { settings[row.key] = row.value }
    }
    return success(settings as AppSettings)
  } catch (e: any) {
    return error(e.message)
  }
}

function handleSaveSetting(key: string, value: any): IpcResponse<void> {
  try {
    const strValue = typeof value === 'string' ? value : JSON.stringify(value)
    execute('INSERT OR REPLACE INTO settings (key, value) VALUES (?, ?)', [key, strValue])
    return success(undefined)
  } catch (e: any) {
    return error(e.message)
  }
}

// --- 数据导入导出 ---

function handleExportData(): IpcResponse<string> {
  try {
    const result = dialog.showSaveDialogSync({
      title: '导出阅读数据',
      defaultPath: `ebook-reader-backup-${Date.now()}.json`,
      filters: [{ name: 'JSON 文件', extensions: ['json'] }]
    })
    if (!result) return success('')

    const data = {
      version: '1.0',
      exportedAt: new Date().toISOString(),
      books: queryAll('SELECT * FROM books'),
      bookmarks: queryAll('SELECT * FROM bookmarks'),
      annotations: queryAll('SELECT * FROM annotations'),
      progress: queryAll('SELECT * FROM reading_progress'),
      categories: queryAll('SELECT * FROM categories'),
      settings: queryAll('SELECT key, value FROM settings')
    }

    fs.writeFileSync(result, JSON.stringify(data, null, 2), 'utf-8')
    logger.info(`数据导出: ${result}`)
    return success(result)
  } catch (e: any) {
    return error(e.message)
  }
}

function handleImportData(): IpcResponse<number> {
  try {
    const result = dialog.showOpenDialogSync({
      title: '导入阅读数据',
      filters: [{ name: 'JSON 文件', extensions: ['json'] }],
      properties: ['openFile']
    })
    if (!result || result.length === 0) return success(0)

    const raw = fs.readFileSync(result[0], 'utf-8')
    const data = JSON.parse(raw)
    let count = 0

    // 导入分类
    if (data.categories) {
      for (const c of data.categories) {
        try {
          execute(
            'INSERT OR IGNORE INTO categories (id, name, description, color, sort_order, created_at) VALUES (?, ?, ?, ?, ?, ?)',
            [c.id, c.name, c.description, c.color, c.sort_order, c.created_at]
          )
          count++
        } catch { /* ignore */ }
      }
    }
    // 导入图书
    if (data.books) {
      for (const b of data.books) {
        try {
          execute(
            `INSERT OR IGNORE INTO books (id, title, author, cover, format, file_path, file_size, category_id, description, created_at, updated_at, last_read_at, current_chapter_index, current_chapter_title, current_offset, current_percentage, progress) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            [b.id, b.title, b.author, b.cover, b.format, b.file_path, b.file_size, b.category_id, b.description, b.created_at, b.updated_at, b.last_read_at, b.current_chapter_index, b.current_chapter_title, b.current_offset, b.current_percentage, b.progress]
          )
          count++
        } catch { /* ignore */ }
      }
    }
    // 导入书签、笔记、进度
    for (const [table, items] of Object.entries({ bookmarks: data.bookmarks, annotations: data.annotations, reading_progress: data.progress })) {
      if (items) {
        for (const item of items as any[]) {
          try {
            const keys = Object.keys(item)
            const vals = Object.values(item)
            const placeholders = keys.map(() => '?').join(', ')
            execute(`INSERT OR IGNORE INTO ${table} (${keys.join(', ')}) VALUES (${placeholders})`, vals)
            count++
          } catch { /* ignore */ }
        }
      }
    }

    logger.info(`数据导入: ${count} 条`)
    return success(count)
  } catch (e: any) {
    return error(e.message)
  }
}

// --- 拖拽导入（接收文件路径列表） ---

async function handleImportFiles(filePaths: string[]): Promise<IpcResponse<Book[]>> {
  try {
    const imported: Book[] = []
    const errors: string[] = []

    for (const filePath of filePaths) {
      try {
        if (!fs.existsSync(filePath)) {
          errors.push(`${path.basename(filePath)}: 文件不存在`)
          continue
        }
        const stats = fs.statSync(filePath)
        const ext = path.extname(filePath).toLowerCase().replace('.', '')
        if (!['pdf', 'epub', 'txt'].includes(ext)) continue

        const existing = queryOne<{ id: string }>('SELECT id FROM books WHERE file_path = ?', [filePath])
        if (existing) {
          errors.push(`${path.basename(filePath)}: 已存在`)
          continue
        }

        const id = uuidv4()
        const title = path.basename(filePath, path.extname(filePath))
        const now = new Date().toISOString()

        execute(
          `INSERT INTO books (id, title, author, format, file_path, file_size, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
          [id, title, '未知作者', ext, filePath, stats.size, now, now]
        )
        execute(
          `INSERT OR IGNORE INTO reading_progress (id, book_id, chapter_index, chapter_title, offset, percentage, progress, reading_time, updated_at)
           VALUES (?, ?, 0, '', '', 0, 0, 0, ?)`,
          [uuidv4(), id, now]
        )

        imported.push({
          id, title, author: '未知作者',
          format: ext as Book['format'],
          filePath, fileSize: stats.size,
          createdAt: now, updatedAt: now, progress: 0
        })
      } catch (e: any) {
        errors.push(`${path.basename(filePath)}: ${e.message}`)
        logger.error(`拖拽导入失败: ${filePath}`, { error: e.message })
      }
    }

    logger.info(`拖拽导入完成: ${imported.length} 成功, ${errors.length} 失败`)
    return success(imported)
  } catch (e: any) {
    logger.error('拖拽导入异常', { error: e.message })
    return error(e.message)
  }
}

// --- 读取文件内容（支持编码自动检测） ---

async function handleReadFile(filePath: string): Promise<IpcResponse<string>> {
  try {
    if (!fs.existsSync(filePath)) {
      return error('文件不存在')
    }
    const buffer = fs.readFileSync(filePath)
    // 尝试 UTF-8（fatal 模式：遇到无效字节抛错）
    try {
      const decoder = new TextDecoder('utf-8', { fatal: true })
      return success(decoder.decode(buffer))
    } catch {
      // UTF-8 解码失败，回退到 GBK
      try {
        const decoder = new TextDecoder('gbk')
        return success(decoder.decode(buffer))
      } catch {
        return error('无法识别文件编码')
      }
    }
  } catch (e: any) {
    logger.error('读取文件失败', { error: e.message })
    return error(e.message)
  }
}

// --- EPUB 目录解析 ---

function parseEpubTocInternal(filePath: string): TocEntry[] {
  try {
    const zip = new AdmZip(filePath)
    // 读取 container.xml
    const containerXml = zip.readAsText('META-INF/container.xml')
    if (!containerXml) return []
    
    // 提取 OPF 路径（支持双引号和单引号）
    const opfMatch = containerXml.match(/full-path\s*=\s*["']([^"']+)["']/)
    if (!opfMatch) return []
    const opfPath = opfMatch[1]

    // 读取 OPF 文件
    const opfXml = zip.readAsText(opfPath)
    if (!opfXml) return []
    const opfDir = path.dirname(opfPath)

    // ----- 查找 nav 文件 (EPUB 3) -----
    let navHref = ''

    // 方式1: 根据 properties="nav" 查找（EPUB 3 标准方式）
    const propMatch = opfXml.match(/<item\s[^>]*properties\s*=\s*["']([^"']*nav[^"']*)["'][^>]*href\s*=\s*["']([^"']+)["']/i)
    if (propMatch) {
      navHref = propMatch[2]
    }

    // 方式2: id 包含 nav 或 toc（兼容常见命名）
    if (!navHref) {
      const idMatch = opfXml.match(/<item\s[^>]*id\s*=\s*["'][^"']*(?:nav|toc)[^"']*["'][^>]*href\s*=\s*["']([^"']+)["']/i)
      if (idMatch) {
        navHref = idMatch[1]
      }
    }

    // 方式3: href 路径包含 nav（宽松匹配）
    if (!navHref) {
      const hrefMatch = opfXml.match(/<item\s[^>]*href\s*=\s*["']([^"']*nav[^"']*\.(?:xhtml|html))["']/i)
      if (hrefMatch) {
        navHref = hrefMatch[1]
      }
    }

    if (navHref) {
      const navPath = path.posix.join(opfDir.replace(/\\/g, '/'), navHref).replace(/\\/g, '/')
      const navXml = zip.readAsText(navPath)
      if (navXml) {
        return parseNavXml(navXml)
      }
    }

    // ----- 尝试 ncx (EPUB 2) -----
    const ncxMatch = opfXml.match(/<item\s[^>]*href\s*=\s*["']([^"']+\.ncx)["']/i)
    if (ncxMatch) {
      const ncxPath = path.posix.join(opfDir.replace(/\\/g, '/'), ncxMatch[1]).replace(/\\/g, '/')
      const ncxXml = zip.readAsText(ncxPath)
      if (ncxXml) {
        return parseNcxXml(ncxXml)
      }
    }

    return []
  } catch (e: any) {
    logger.error('解析 EPUB 目录失败', { error: e.message })
    return []
  }
}

function parseNavXml(xml: string): TocEntry[] {
  const entries: TocEntry[] = []
  const addedHrefs = new Set<string>()  // 去重

  // 尝试从 <nav> 标签内提取 <ol>/<li> 结构
  const navMatch = xml.match(/<nav[^>]*epub:type\s*=\s*["']toc["'][^>]*>([\s\S]*?)<\/nav>/i)
  const navContent = navMatch ? navMatch[1] : xml

  // 递归提取 li 中的条目
  const liRegex = /<li[^>]*>([\s\S]*?)<\/li>/gi
  let match: RegExpExecArray | null

  while ((match = liRegex.exec(navContent)) !== null) {
    const liContent = match[1]
    // 支持双引号和单引号的 href
    const aMatch = liContent.match(/<a\s[^>]*href\s*=\s*["']([^"']+)["'][^>]*>([\s\S]*?)<\/a>/i)
    if (aMatch) {
      const rawHref = aMatch[1].replace(/&amp;/g, '&')
      const href = rawHref.split('#')[0] // 去掉锚点
      const label = aMatch[2].replace(/<[^>]*>/g, '').trim()
      if (label && href && !addedHrefs.has(href)) {
        addedHrefs.add(href)
        entries.push({ id: `toc-${entries.length}`, label, href })
      }
    }
  }

  // 如果上面没匹配到，尝试更宽松的匹配（搜索文档中的所有 <a> 链接）
  if (entries.length === 0) {
    const aRegex = /<a\s[^>]*href\s*=\s*["']([^"']+)["'][^>]*>([\s\S]*?)<\/a>/gi
    while ((match = aRegex.exec(xml)) !== null) {
      const rawHref = match[1].replace(/&amp;/g, '&')
      const href = rawHref.split('#')[0]
      const label = match[2].replace(/<[^>]*>/g, '').trim()
      if (label && href && !href.startsWith('#') && !href.startsWith('http') && !addedHrefs.has(href)) {
        addedHrefs.add(href)
        entries.push({ id: `toc-${entries.length}`, label, href })
      }
    }
  }

  return entries
}

function parseNcxXml(xml: string): TocEntry[] {
  const entries: TocEntry[] = []
  const addedHrefs = new Set<string>()
  const navPointRegex = /<navPoint[^>]*>([\s\S]*?)<\/navPoint>/gi
  let match: RegExpExecArray | null

  while ((match = navPointRegex.exec(xml)) !== null) {
    const npContent = match[1]
    const textMatch = npContent.match(/<text>([\s\S]*?)<\/text>/i)
    const srcMatch = npContent.match(/<content\s[^>]*src\s*=\s*["']([^"']+)["']/i)
    if (textMatch && srcMatch) {
      const label = textMatch[1].trim()
      const rawHref = srcMatch[1].replace(/&amp;/g, '&')
      const href = rawHref.split('#')[0]
      if (label && href && !addedHrefs.has(href)) {
        addedHrefs.add(href)
        entries.push({ id: `toc-${entries.length}`, label, href })
      }
    }
  }

  // 如果 navPoint 没匹配到，尝试查找 docTitle 备用
  if (entries.length === 0) {
    const docTitleMatch = xml.match(/<docTitle>([\s\S]*?)<\/docTitle>/i)
    if (docTitleMatch) {
      const title = docTitleMatch[1].replace(/<[^>]*>/g, '').trim()
      if (title) {
        entries.push({ id: 'toc-0', label: title, href: '' })
      }
    }
  }

  return entries
}

function handleParseEpubToc(filePath: string): IpcResponse<TocEntry[]> {
  try {
    if (!fs.existsSync(filePath)) {
      return error('文件不存在')
    }
    const toc = parseEpubTocInternal(filePath)
    return success(toc)
  } catch (e: any) {
    logger.error('解析 EPUB 目录失败', { error: e.message })
    return error(e.message)
  }
}

// --- EPUB 全文文本提取（用于搜索）---

function handleExtractEpubText(filePath: string): IpcResponse<string> {
  try {
    if (!fs.existsSync(filePath)) return error('文件不存在')
    const zip = new AdmZip(filePath)
    // 获取所有 XHTML/HTML 文件内容
    const entries = zip.getEntries()
    let fullText = ''
    for (const entry of entries) {
      const name = entry.entryName.toLowerCase()
      if (name.endsWith('.xhtml') || name.endsWith('.html') || name.endsWith('.htm')) {
        const content = entry.getData().toString('utf-8')
        // 剥离 HTML 标签
        const text = content.replace(/<[^>]*>/g, ' ')
          .replace(/&nbsp;/g, ' ')
          .replace(/&amp;/g, '&')
          .replace(/&lt;/g, '<')
          .replace(/&gt;/g, '>')
          .replace(/&quot;/g, '"')
          .replace(/\s+/g, ' ')
          .trim()
        if (text) {
          fullText += text + '\n\n'
        }
      }
    }
    return success(fullText.trim())
  } catch (e: any) {
    logger.error('提取 EPUB 文本失败', { error: e.message })
    return error(e.message)
  }
}

// --- 全文搜索 ---

function handleSearchText(filePath: string, keyword: string, format: string): IpcResponse<SearchResult[]> {
  try {
    if (!fs.existsSync(filePath)) return error('文件不存在')
    const results: SearchResult[] = []
    const lowerKeyword = keyword.toLowerCase()

    if (format === 'txt') {
      const buffer = fs.readFileSync(filePath)
      let text: string
      try {
        text = new TextDecoder('utf-8', { fatal: true }).decode(buffer)
      } catch {
        text = new TextDecoder('gbk').decode(buffer)
      }
      const lines = text.split('\n')
      lines.forEach((line, idx) => {
        const lowerLine = line.toLowerCase()
        if (lowerLine.includes(lowerKeyword)) {
          results.push({
            context: line.substring(0, 200),
            offset: idx,
            matchText: line.substring(0, 100),
            bookId: '',
            bookTitle: ''
          })
        }
      })
    } else if (format === 'epub') {
      const fullText = handleExtractEpubText(filePath)
      if (fullText.success && fullText.data) {
        const paragraphs = fullText.data.split('\n\n')
        paragraphs.forEach((para, idx) => {
          if (para.toLowerCase().includes(lowerKeyword)) {
            results.push({
              context: para.substring(0, 300),
              offset: idx,
              chapterIndex: idx,
              matchText: para.substring(0, 100),
              bookId: '',
              bookTitle: ''
            })
          }
        })
      }
    }

    // 最多返回 100 条
    return success(results.slice(0, 100))
  } catch (e: any) {
    logger.error('全文搜索失败', { error: e.message })
    return error(e.message)
  }
}

// --- 批注导出 ---

function handleExportAnnotations(bookId: string): IpcResponse<string> {
  try {
    const rows = queryAll<any>('SELECT * FROM annotations WHERE book_id = ? ORDER BY created_at DESC', [bookId])
    const annotations = rows.map(r => ({
      selectedText: r.selected_text,
      content: r.content,
      color: r.color,
      chapterTitle: r.chapter_title,
      location: r.location,
      createdAt: r.created_at
    }))

    const result = dialog.showSaveDialogSync({
      title: '导出批注',
      defaultPath: `annotations-${bookId.slice(0, 8)}.json`,
      filters: [{ name: 'JSON 文件', extensions: ['json'] }]
    })
    if (!result) return success('')

    fs.writeFileSync(result, JSON.stringify(annotations, null, 2), 'utf-8')
    logger.info(`批注导出: ${result}`)
    return success(result)
  } catch (e: any) {
    return error(e.message)
  }
}

// --- 书签导出为 Markdown ---

function handleExportBookmarksMarkdown(bookId: string): IpcResponse<string> {
  try {
    const rows = queryAll<any>('SELECT * FROM bookmarks WHERE book_id = ? ORDER BY created_at ASC', [bookId])
    if (rows.length === 0) {
      return error('暂无书签')
    }

    let md = `# 书签导出\n\n导出时间: ${new Date().toLocaleString('zh-CN')}\n\n`
    md += `| # | 摘录 | 备注 | 位置 | 创建时间 |\n`
    md += `|---|---|---|---|---|\n`

    rows.forEach((r, idx) => {
      const text = (r.text || '').replace(/\|/g, '\\|').substring(0, 60)
      const note = (r.note || '').replace(/\|/g, '\\|').substring(0, 40)
      md += `| ${idx + 1} | ${text} | ${note || '-'} | ${r.location || '-'} | ${r.created_at} |\n`
    })

    const result = dialog.showSaveDialogSync({
      title: '导出书签 (Markdown)',
      defaultPath: `bookmarks-${bookId.slice(0, 8)}.md`,
      filters: [{ name: 'Markdown 文件', extensions: ['md'] }]
    })
    if (!result) return success('')

    fs.writeFileSync(result, md, 'utf-8')
    logger.info(`书签 Markdown 导出: ${result}`)
    return success(result)
  } catch (e: any) {
    return error(e.message)
  }
}

// --- 批注导出为 Markdown ---

function handleExportAnnotationsMarkdown(bookId: string): IpcResponse<string> {
  try {
    const rows = queryAll<any>('SELECT * FROM annotations WHERE book_id = ? ORDER BY created_at ASC', [bookId])
    if (rows.length === 0) {
      return error('暂无批注')
    }

    let md = `# 批注导出\n\n导出时间: ${new Date().toLocaleString('zh-CN')}\n\n`
    md += `## 批注列表\n\n`

    rows.forEach((r, idx) => {
      md += `### ${idx + 1}. ${r.selected_text || '（无摘录）'}\n\n`
      md += `- **类型**: ${r.type === 'highlight' ? '高亮' : r.type === 'note' ? '笔记' : '下划线'}\n`
      md += `- **颜色**: ${r.color || '#ffd666'}\n`
      md += `- **位置**: ${r.location || '-'}\n`
      md += `- **创建时间**: ${r.created_at}\n`
      if (r.content) {
        md += `- **备注**: ${r.content}\n`
      }
      md += `\n---\n\n`
    })

    const result = dialog.showSaveDialogSync({
      title: '导出批注 (Markdown)',
      defaultPath: `annotations-${bookId.slice(0, 8)}.md`,
      filters: [{ name: 'Markdown 文件', extensions: ['md'] }]
    })
    if (!result) return success('')

    fs.writeFileSync(result, md, 'utf-8')
    logger.info(`批注 Markdown 导出: ${result}`)
    return success(result)
  } catch (e: any) {
    return error(e.message)
  }
}

// --- 数据统计 ---

function handleGetDataStats(): IpcResponse<any> {
  try {
    const db = getDatabase()
    const bookCount = db.exec("SELECT COUNT(*) as c FROM books")[0]?.values[0]?.[0] || 0
    const bookmarkCount = db.exec("SELECT COUNT(*) as c FROM bookmarks")[0]?.values[0]?.[0] || 0
    const annotationCount = db.exec("SELECT COUNT(*) as c FROM annotations")[0]?.values[0]?.[0] || 0
    const categoryCount = db.exec("SELECT COUNT(*) as c FROM categories")[0]?.values[0]?.[0] || 0
    const totalReadingTime = db.exec("SELECT COALESCE(SUM(reading_time), 0) as t FROM reading_progress")[0]?.values[0]?.[0] || 0

    return success({
      books: bookCount,
      bookmarks: bookmarkCount,
      annotations: annotationCount,
      categories: categoryCount,
      totalReadingTime
    })
  } catch (e: any) {
    return error(e.message)
  }
}

// --- 清除缓存 ---

function handleClearCache(): IpcResponse<string> {
  try {
    // 清理未引用的封面图片等
    const dbDir = path.dirname(getDbPath())
    const cacheDir = path.join(path.dirname(dbDir), 'cache')
    if (fs.existsSync(cacheDir)) {
      fs.rmSync(cacheDir, { recursive: true, force: true })
    }
    // 清理日志中的旧文件（保留最近的）
    const logDir = path.join(app.getPath('userData'), 'logs')
    if (fs.existsSync(logDir)) {
      const files = fs.readdirSync(logDir)
        .map(f => ({ name: f, time: fs.statSync(path.join(logDir, f)).mtimeMs }))
        .sort((a, b) => b.time - a.time)
      // 保留最新的 10 个日志文件
      for (let i = 10; i < files.length; i++) {
        fs.unlinkSync(path.join(logDir, files[i].name))
      }
    }
    // 压缩数据库（VACUUM）
    const db = getDatabase()
    db.run('VACUUM')
    saveDatabase()

    logger.info('缓存已清理')
    return success('缓存清理完成，数据库已压缩。')
  } catch (e: any) {
    return error(e.message)
  }
}

// --- 调试信息 ---

function handleGetDebugInfo(): IpcResponse<any> {
  try {
    const info = {
      version: app.getVersion(),
      electronVersion: process.versions.electron,
      nodeVersion: process.versions.node,
      chromeVersion: process.versions.chrome,
      platform: process.platform,
      arch: process.arch,
      userDataPath: app.getPath('userData'),
      appDataPath: app.getPath('appData'),
      dbPath: getDbPath(),
      logDir: path.join(app.getPath('userData'), 'logs')
    }
    return success(info)
  } catch (e: any) {
    return error(e.message)
  }
}

// --- 读取日志 ---

function handleGetLogs(): IpcResponse<string> {
  try {
    const logDir = path.join(app.getPath('userData'), 'logs')
    const combinedPath = path.join(logDir, 'combined.log')
    if (!fs.existsSync(combinedPath)) {
      return success('暂无日志')
    }
    const content = fs.readFileSync(combinedPath, 'utf-8')
    // 只返回最后 300 行
    const lines = content.split('\n')
    const tail = lines.slice(-300).join('\n')
    return success(tail)
  } catch (e: any) {
    return error(e.message)
  }
}

// --- 打开 DevTools ---

function handleOpenDevTools(): IpcResponse<void> {
  try {
    const win = BrowserWindow.getAllWindows()[0]
    if (win) {
      win.webContents.openDevTools()
    }
    return success(undefined)
  } catch (e: any) {
    return error(e.message)
  }
}

// ============ 注册所有 IPC ============

export function registerIpcHandlers(): void {
  ipcMain.handle('book:import', handleImportBooks)
  ipcMain.handle('book:importFiles', (_e, filePaths: string[]) => handleImportFiles(filePaths))
  ipcMain.handle('book:list', (_e, categoryId?: string) => handleGetBooks(categoryId))
  ipcMain.handle('book:get', (_e, id: string) => handleGetBook(id))
  ipcMain.handle('book:delete', (_e, id: string) => handleDeleteBook(id))
  ipcMain.handle('book:updateMeta', (_e, id: string, data: Partial<Book>) => handleUpdateBookMeta(id, data))
  ipcMain.handle('book:getFilePath', (_e, id: string) => handleGetBookFilePath(id))
  ipcMain.handle('book:readFile', (_e, filePath: string) => handleReadFile(filePath))
  ipcMain.handle('book:parseEpubToc', (_e, filePath: string) => handleParseEpubToc(filePath))
  ipcMain.handle('book:extractEpubText', (_e, filePath: string) => handleExtractEpubText(filePath))
  ipcMain.handle('book:search', (_e, filePath: string, keyword: string, format: string) => handleSearchText(filePath, keyword, format))

  ipcMain.handle('progress:save', (_e, bookId: string, progress: ReadingProgress) => handleSaveProgress(bookId, progress))
  ipcMain.handle('progress:get', (_e, bookId: string) => handleGetProgress(bookId))

  ipcMain.handle('bookmark:add', (_e, bookmark: Omit<Bookmark, 'id' | 'createdAt'>) => handleAddBookmark(bookmark))
  ipcMain.handle('bookmark:list', (_e, bookId: string) => handleGetBookmarks(bookId))
  ipcMain.handle('bookmark:delete', (_e, id: string) => handleDeleteBookmark(id))

  ipcMain.handle('annotation:add', (_e, annotation: Omit<Annotation, 'id' | 'createdAt' | 'updatedAt'>) => handleAddAnnotation(annotation))
  ipcMain.handle('annotation:list', (_e, bookId: string) => handleGetAnnotations(bookId))
  ipcMain.handle('annotation:delete', (_e, id: string) => handleDeleteAnnotation(id))
  ipcMain.handle('annotation:export', (_e, bookId: string) => handleExportAnnotations(bookId))

  ipcMain.handle('category:list', handleGetCategories)
  ipcMain.handle('category:add', (_e, name: string, color?: string) => handleAddCategory(name, color))
  ipcMain.handle('category:delete', (_e, id: string) => handleDeleteCategory(id))

  ipcMain.handle('settings:get', handleGetSettings)
  ipcMain.handle('settings:save', (_e, key: string, value: any) => handleSaveSetting(key, value))

  ipcMain.handle('data:export', handleExportData)
  ipcMain.handle('data:import', handleImportData)
  ipcMain.handle('data:getStats', handleGetDataStats)
  ipcMain.handle('data:clearCache', handleClearCache)

  ipcMain.handle('bookmark:exportMarkdown', (_e, bookId: string) => handleExportBookmarksMarkdown(bookId))
  ipcMain.handle('annotation:exportMarkdown', (_e, bookId: string) => handleExportAnnotationsMarkdown(bookId))

  ipcMain.handle('debug:getInfo', handleGetDebugInfo)
  ipcMain.handle('debug:getLogs', handleGetLogs)
  ipcMain.handle('debug:openDevTools', handleOpenDevTools)

  logger.info('IPC 处理器注册完成')
}
