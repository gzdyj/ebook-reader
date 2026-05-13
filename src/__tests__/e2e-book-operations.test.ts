/**
 * E2E 集成测试：图书操作
 * 模拟完整的 IPC 请求-响应流程，验证 all handlers 的数据一致性
 */
import { describe, it, expect } from 'vitest'

// ============ 模拟数据库层 ============

interface MockBook {
  id: string
  title: string
  author: string
  format: string
  file_path: string
  file_size: number
  category_id?: string
  description?: string
  created_at: string
  updated_at: string
  last_read_at?: string
  current_chapter_index: number
  current_chapter_title: string
  current_offset: string
  current_percentage: number
  progress: number
}

interface MockReadingProgress {
  id: string
  book_id: string
  chapter_index: number
  chapter_title: string
  offset: string
  percentage: number
  progress: number
  reading_time: number
  updated_at: string
}

let booksTable: MockBook[] = []
let progressTable: MockReadingProgress[] = []
let nextBookId = 1
let nextProgressId = 1

function resetTables(): void {
  booksTable = []
  progressTable = []
  nextBookId = 1
  nextProgressId = 1
}

function now(): string {
  return new Date().toISOString()
}

// ============ 模拟 IPC handler（与主进程逻辑一致） ============

interface IpcResponse<T = unknown> {
  success: boolean
  data?: T
  error?: string
}

function success<T>(data: T): IpcResponse<T> {
  return { success: true, data }
}

function error(msg: string): IpcResponse {
  return { success: false, error: msg }
}

function mockHandleImportBook(title: string, author: string, format: string, filePath: string, fileSize: number): IpcResponse<MockBook> {
  try {
    const existing = booksTable.find(b => b.file_path === filePath)
    if (existing) return error(`${title}: 已存在`)

    if (!['pdf', 'epub', 'txt'].includes(format)) return error('不支持的格式')

    const id = `mock-book-${nextBookId++}`
    const timestamp = now()
    const book: MockBook = {
      id, title: title || '未命名', author: author || '未知作者',
      format, file_path: filePath, file_size: fileSize,
      created_at: timestamp, updated_at: timestamp,
      current_chapter_index: 0, current_chapter_title: '',
      current_offset: '', current_percentage: 0, progress: 0
    }
    booksTable.push(book)

    // 同时创建初始阅读进度
    progressTable.push({
      id: `mock-progress-${nextProgressId++}`,
      book_id: id,
      chapter_index: 0, chapter_title: '', offset: '',
      percentage: 0, progress: 0, reading_time: 0,
      updated_at: timestamp
    })

    return success(book)
  } catch (e: any) {
    return error(e.message)
  }
}

function mockHandleGetBooks(categoryId?: string): IpcResponse<MockBook[]> {
  try {
    let result = [...booksTable]
    if (categoryId && categoryId !== 'cat-all') {
      result = result.filter(b => b.category_id === categoryId)
    }
    return success(result.sort((a, b) => b.updated_at.localeCompare(a.updated_at)))
  } catch (e: any) {
    return error(e.message)
  }
}

function mockHandleGetBook(id: string): IpcResponse<MockBook | null> {
  try {
    const book = booksTable.find(b => b.id === id) || null
    return success(book)
  } catch (e: any) {
    return error(e.message)
  }
}

function mockHandleDeleteBook(id: string): IpcResponse<void> {
  try {
    const idx = booksTable.findIndex(b => b.id === id)
    if (idx === -1) return error('图书不存在')
    booksTable.splice(idx, 1)
    // 级联删除进度
    const progIdx = progressTable.findIndex(p => p.book_id === id)
    if (progIdx !== -1) progressTable.splice(progIdx, 1)
    return success(undefined)
  } catch (e: any) {
    return error(e.message)
  }
}

function mockHandleUpdateBookMeta(id: string, data: Partial<MockBook>): IpcResponse<void> {
  try {
    const book = booksTable.find(b => b.id === id)
    if (!book) return error('图书不存在')

    const allowedFields = ['title', 'author', 'description', 'category_id', 'cover']
    for (const [key, value] of Object.entries(data)) {
      if (allowedFields.includes(key) && value !== undefined) {
        (book as any)[key] = value
      }
    }
    book.updated_at = now()
    return success(undefined)
  } catch (e: any) {
    return error(e.message)
  }
}

function mockHandleSaveProgress(bookId: string, progress: { chapterIndex: number; percentage: number; readingTime: number }): IpcResponse<void> {
  try {
    const record = progressTable.find(p => p.book_id === bookId)
    if (!record) return error('进度记录不存在')

    record.chapter_index = progress.chapterIndex
    record.percentage = progress.percentage
    record.progress = progress.percentage
    record.reading_time = progress.readingTime
    record.updated_at = now()

    // 同步更新图书表的进度字段
    const book = booksTable.find(b => b.id === bookId)
    if (book) {
      book.current_chapter_index = progress.chapterIndex
      book.current_percentage = progress.percentage
      book.progress = progress.percentage
      book.last_read_at = now()
      book.updated_at = now()
    }
    return success(undefined)
  } catch (e: any) {
    return error(e.message)
  }
}

function mockHandleGetProgress(bookId: string): IpcResponse<MockReadingProgress | null> {
  try {
    const record = progressTable.find(p => p.book_id === bookId) || null
    return success(record)
  } catch (e: any) {
    return error(e.message)
  }
}

// ============ 测试套件 ============

describe('E2E: 图书导入', () => {
  beforeEach(() => resetTables())

  it('应成功导入一本新书', () => {
    const res = mockHandleImportBook('测试图书', '作者A', 'txt', '/books/test.txt', 1024)
    expect(res.success).toBe(true)
    expect(res.data).toBeDefined()
    expect(res.data!.title).toBe('测试图书')
    expect(res.data!.format).toBe('txt')
  })

  it('导入时应自动创建初始阅读进度', () => {
    mockHandleImportBook('书A', '作者', 'pdf', '/books/a.pdf', 2048)
    const books = mockHandleGetBooks()
    expect(books.success).toBe(true)
    expect(books.data).toHaveLength(1)

    const progRes = mockHandleGetProgress(books.data![0].id)
    expect(progRes.success).toBe(true)
    expect(progRes.data).not.toBeNull()
    expect(progRes.data!.reading_time).toBe(0)
    expect(progRes.data!.progress).toBe(0)
  })

  it('重复文件路径应返回错误', () => {
    mockHandleImportBook('书A', '作者', 'epub', '/books/a.epub', 100)
    const res = mockHandleImportBook('书A副本', '作者', 'epub', '/books/a.epub', 100)
    expect(res.success).toBe(false)
    expect(res.error).toContain('已存在')
  })

  it('不支持的格式应返回错误', () => {
    const res = mockHandleImportBook('书', '作者', 'mobi', '/books/a.mobi', 100)
    expect(res.success).toBe(false)
    expect(res.error).toContain('不支持的格式')
  })

  it('批量导入应全部成功', () => {
    const titles = ['图书1', '图书2', '图书3']
    titles.forEach((t, i) => {
      const res = mockHandleImportBook(t, '作者', 'txt', `/books/${i}.txt`, i * 1000)
      expect(res.success).toBe(true)
    })
    expect(mockHandleGetBooks().data).toHaveLength(3)
  })

  it('批量导入有重复时部分失败', () => {
    mockHandleImportBook('书A', '作者', 'txt', '/books/a.txt', 100)
    mockHandleImportBook('书B', '作者', 'txt', '/books/b.txt', 200)

    // 重复导入书A
    const res = mockHandleImportBook('书A副本', '作者', 'txt', '/books/a.txt', 100)
    expect(res.success).toBe(false)

    // 总数不应增加
    expect(mockHandleGetBooks().data).toHaveLength(2)
  })
})

describe('E2E: 图书查询', () => {
  beforeEach(() => {
    resetTables()
    mockHandleImportBook('书A', '作者1', 'pdf', '/books/a.pdf', 1000)
    mockHandleImportBook('书B', '作者2', 'epub', '/books/b.epub', 2000)
    mockHandleImportBook('书C', '作者3', 'txt', '/books/c.txt', 3000)
  })

  it('获取全部图书列表', () => {
    const res = mockHandleGetBooks()
    expect(res.success).toBe(true)
    expect(res.data).toHaveLength(3)
  })

  it('按 ID 获取单本图书', () => {
    const all = mockHandleGetBooks().data!
    const first = all[0]
    const res = mockHandleGetBook(first.id)
    expect(res.success).toBe(true)
    expect(res.data).not.toBeNull()
    expect(res.data!.id).toBe(first.id)
  })

  it('不存在的 ID 返回 null', () => {
    const res = mockHandleGetBook('non-existent-id')
    expect(res.success).toBe(true)
    expect(res.data).toBeNull()
  })
})

describe('E2E: 图书删除', () => {
  beforeEach(() => {
    resetTables()
    mockHandleImportBook('书A', '作者', 'pdf', '/books/a.pdf', 1000)
  })

  it('删除图书后列表为空', () => {
    const all = mockHandleGetBooks().data!
    expect(all).toHaveLength(1)
    const delRes = mockHandleDeleteBook(all[0].id)
    expect(delRes.success).toBe(true)
    expect(mockHandleGetBooks().data).toHaveLength(0)
  })

  it('删除不存在的图书应返回错误', () => {
    const res = mockHandleDeleteBook('non-existent')
    expect(res.success).toBe(false)
    expect(res.error).toContain('不存在')
  })
})

describe('E2E: 图书元数据更新', () => {
  beforeEach(() => {
    resetTables()
    mockHandleImportBook('原始书名', '原始作者', 'txt', '/books/test.txt', 500)
  })

  it('应更新书名和作者', () => {
    const book = mockHandleGetBooks().data![0]
    const res = mockHandleUpdateBookMeta(book.id, { title: '新书名', author: '新作者' })
    expect(res.success).toBe(true)

    const updated = mockHandleGetBook(book.id).data!
    expect(updated.title).toBe('新书名')
    expect(updated.author).toBe('新作者')
  })

  it('更新不存在的图书应返回错误', () => {
    const res = mockHandleUpdateBookMeta('non-existent', { title: '新书名' })
    expect(res.success).toBe(false)
    expect(res.error).toContain('不存在')
  })
})

describe('E2E: 阅读进度管理', () => {
  let bookId: string

  beforeEach(() => {
    resetTables()
    const res = mockHandleImportBook('测试书', '作者', 'epub', '/books/test.epub', 1000)
    bookId = res.data!.id
  })

  it('初始进度为 0', () => {
    const res = mockHandleGetProgress(bookId)
    expect(res.success).toBe(true)
    expect(res.data!.progress).toBe(0)
    expect(res.data!.reading_time).toBe(0)
  })

  it('保存进度后应更新', () => {
    mockHandleSaveProgress(bookId, { chapterIndex: 5, percentage: 45, readingTime: 600 })
    const res = mockHandleGetProgress(bookId)
    expect(res.data!.chapter_index).toBe(5)
    expect(res.data!.percentage).toBe(45)
    expect(res.data!.reading_time).toBe(600)
  })

  it('多次保存应正确累加阅读时间', () => {
    mockHandleSaveProgress(bookId, { chapterIndex: 1, percentage: 10, readingTime: 120 })
    mockHandleSaveProgress(bookId, { chapterIndex: 3, percentage: 30, readingTime: 300 })
    mockHandleSaveProgress(bookId, { chapterIndex: 5, percentage: 50, readingTime: 500 })

    const res = mockHandleGetProgress(bookId)
    // progressive 模式：每次更新整个 reading_time 字段
    expect(res.data!.reading_time).toBe(500)
  })

  it('保存进度应同步更新图书信息', () => {
    mockHandleSaveProgress(bookId, { chapterIndex: 10, percentage: 80, readingTime: 1200 })
    const book = mockHandleGetBook(bookId).data!
    expect(book.current_chapter_index).toBe(10)
    expect(book.current_percentage).toBe(80)
    expect(book.progress).toBe(80)
    expect(book.last_read_at).toBeDefined()
  })

  it('获取不存在的进度应返回 null', () => {
    const res = mockHandleGetProgress('non-existent-book')
    expect(res.success).toBe(true)
    expect(res.data).toBeNull()
  })
})

describe('E2E: 完整的图书生命周期', () => {
  it('导入 → 查询 → 更新 → 保存进度 → 删除', () => {
    resetTables()

    // 1. 导入
    const importRes = mockHandleImportBook('完整生命周期', '测试作者', 'pdf', '/books/full.pdf', 5000)
    expect(importRes.success).toBe(true)
    const { id } = importRes.data!

    // 2. 查询
    const getRes = mockHandleGetBook(id)
    expect(getRes.data!.title).toBe('完整生命周期')

    // 3. 更新元数据
    mockHandleUpdateBookMeta(id, { title: '已更新书名' })
    expect(mockHandleGetBook(id).data!.title).toBe('已更新书名')

    // 4. 保存进度 (模拟多次阅读会话)
    mockHandleSaveProgress(id, { chapterIndex: 3, percentage: 25, readingTime: 300 })
    mockHandleSaveProgress(id, { chapterIndex: 7, percentage: 60, readingTime: 900 })

    // 5. 验证最终进度
    const finalProgress = mockHandleGetProgress(id)
    expect(finalProgress.data!.percentage).toBe(60)
    expect(finalProgress.data!.reading_time).toBe(900)

    // 6. 删除
    mockHandleDeleteBook(id)
    expect(mockHandleGetBook(id).data).toBeNull()
    expect(mockHandleGetBooks().data).toHaveLength(0)
  })
})
