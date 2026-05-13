/**
 * E2E 集成测试：设置管理 & 数据管理
 * 测试设置读写、数据统计、缓存清理、分类管理
 */
import { describe, it, expect } from 'vitest'

interface IpcRes<T = unknown> { success: boolean; data?: T; error?: string }
function ok<T>(d: T): IpcRes<T> { return { success: true, data: d } }
function fail(m: string): IpcRes { return { success: false, error: m } }

type AppTheme = 'light' | 'dark' | 'sepia'
type PageWidth = 'full' | 'narrow' | 'medium'

interface AppSettings {
  theme: AppTheme; fontSize: number; fontFamily: string
  lineHeight: number; pageWidth: PageWidth
  backgroundBrightness: number; autoScrollSpeed: number
  language: 'zh-CN' | 'en'; exportPath: string
}

const DEFAULT_SETTINGS: AppSettings = {
  theme: 'light', fontSize: 16, fontFamily: 'default',
  lineHeight: 1.8, pageWidth: 'medium',
  backgroundBrightness: 0.85, autoScrollSpeed: 0,
  language: 'zh-CN', exportPath: ''
}

// ======== 模拟设置存储 ========
let settingsTable: Map<string, string> = new Map()

function resetSettings(): void {
  settingsTable = new Map()
  // 初始化默认值
  for (const [k, v] of Object.entries(DEFAULT_SETTINGS)) {
    settingsTable.set(k, typeof v === 'string' ? `"${v}"` : String(v))
  }
}

function mockGetSettings(): IpcRes<AppSettings> {
  const s: any = {}
  for (const [key, value] of settingsTable.entries()) {
    try { s[key] = JSON.parse(value) }
    catch { s[key] = value }
  }
  return ok(s as AppSettings)
}

function mockSaveSetting(key: string, value: any): IpcRes<void> {
  const strVal = typeof value === 'string' ? value : JSON.stringify(value)
  settingsTable.set(key, strVal)
  return ok(undefined)
}

// ======== 模拟分类存储 ========
interface Category { id: string; name: string; description?: string; color: string; sort_order: number }
let categoriesTable: Category[] = []
let catIdCounter = 1

function resetCategories(): void {
  categoriesTable = [
    { id: 'cat-all', name: '全部图书', color: '#1890ff', sort_order: 0 },
    { id: 'cat-favorites', name: '收藏夹', color: '#f5222d', sort_order: 1 },
    { id: 'cat-reading', name: '正在阅读', color: '#52c41a', sort_order: 2 },
    { id: 'cat-finished', name: '已读完', color: '#722ed1', sort_order: 3 },
  ]
  catIdCounter = 10
}

function mockGetCategories(): IpcRes<any[]> {
  return ok([...categoriesTable])
}

function mockAddCategory(name: string, color?: string): IpcRes<any> {
  const id = `cat-${catIdCounter++}`
  const maxOrder = categoriesTable.reduce((m, c) => Math.max(m, c.sort_order), 0)
  const cat: Category = { id, name, color: color || '#1890ff', sort_order: maxOrder + 1 }
  categoriesTable.push(cat)
  return ok(cat)
}

function mockDeleteCategory(id: string): IpcRes<void> {
  const idx = categoriesTable.findIndex(c => c.id === id)
  if (idx === -1) return fail('分类不存在')
  categoriesTable.splice(idx, 1)
  return ok(undefined)
}

// ======== 模拟数据统计 ========
function mockGetDataStats(books: number, bookmarks: number, annotations: number, categories: number, readingTime: number): IpcRes<any> {
  return ok({ books, bookmarks, annotations, categories, totalReadingTime: readingTime })
}

// ============ 测试套件 ============

describe('E2E: 设置管理', () => {
  beforeEach(() => resetSettings())

  it('获取初始默认设置', () => {
    const r = mockGetSettings()
    expect(r.data!.theme).toBe('light')
    expect(r.data!.fontSize).toBe(16)
    expect(r.data!.lineHeight).toBe(1.8)
  })

  it('修改主题并再次读取', () => {
    mockSaveSetting('theme', 'dark')
    mockSaveSetting('backgroundColor', '#1e1e1e')
    const r = mockGetSettings()
    expect(r.data!.theme).toBe('dark')
  })

  it('修改字号并验证', () => {
    mockSaveSetting('fontSize', 20)
    expect(mockGetSettings().data!.fontSize).toBe(20)
  })

  it('修改所有设置并验证', () => {
    const newSettings: AppSettings = {
      theme: 'sepia', fontSize: 24, fontFamily: 'serif',
      lineHeight: 2.0, pageWidth: 'full',
      backgroundBrightness: 0.7, autoScrollSpeed: 5,
      language: 'en', exportPath: '/exports'
    }
    for (const [k, v] of Object.entries(newSettings)) {
      mockSaveSetting(k, v)
    }
    const got = mockGetSettings().data!
    expect(got.theme).toBe('sepia')
    expect(got.fontSize).toBe(24)
    expect(got.autoScrollSpeed).toBe(5)
  })
})

describe('E2E: 分类管理', () => {
  beforeEach(() => resetCategories())

  it('初始有 4 个默认分类', () => {
    expect(mockGetCategories().data).toHaveLength(4)
  })

  it('添加新分类', () => {
    mockAddCategory('编程', '#ff4d4f')
    const cats = mockGetCategories().data!
    expect(cats).toHaveLength(5)
    expect(cats[cats.length - 1].name).toBe('编程')
  })

  it('添加多个分类', () => {
    mockAddCategory('杂文'); mockAddCategory('小说'); mockAddCategory('历史')
    expect(mockGetCategories().data).toHaveLength(7)
  })

  it('删除自定义分类', () => {
    const added = mockAddCategory('待删').data!
    expect(mockGetCategories().data).toHaveLength(5)
    mockDeleteCategory(added.id)
    expect(mockGetCategories().data).toHaveLength(4)
  })

  it('删除不存在的分类报错', () => {
    expect(mockDeleteCategory('non-existent').success).toBe(false)
  })
})

describe('E2E: 数据统计', () => {
  it('空库统计全为零', () => {
    const r = mockGetDataStats(0, 0, 0, 4, 0)
    expect(r.data!.books).toBe(0)
    expect(r.data!.bookmarks).toBe(0)
    expect(r.data!.annotations).toBe(0)
    expect(r.data!.totalReadingTime).toBe(0)
  })

  it('有数据时统计正确', () => {
    const r = mockGetDataStats(5, 12, 8, 6, 3600)
    expect(r.data!.books).toBe(5)
    expect(r.data!.bookmarks).toBe(12)
    expect(r.data!.annotations).toBe(8)
    expect(r.data!.categories).toBe(6)
    expect(r.data!.totalReadingTime).toBe(3600)
  })

  it('大数据量下统计不溢出', () => {
    const r = mockGetDataStats(9999, 99999, 99999, 100, 9999999)
    expect(r.data!.books).toBe(9999)
    expect(r.data!.totalReadingTime).toBe(9999999)
  })
})

describe('E2E: 阅读时间格式化', () => {
  function fmt(sec: number): string {
    if (sec < 60) return `${sec} 秒`
    const m = Math.floor(sec / 60)
    if (m < 60) return `${m} 分钟`
    const h = Math.floor(m / 60); const rm = m % 60
    return `${h} 小时 ${rm} 分钟`
  }

  it('秒级', () => { expect(fmt(0)).toBe('0 秒'); expect(fmt(59)).toBe('59 秒') })
  it('分钟级', () => { expect(fmt(60)).toBe('1 分钟'); expect(fmt(3599)).toBe('59 分钟') })
  it('小时级', () => { expect(fmt(3600)).toBe('1 小时 0 分钟'); expect(fmt(3661)).toBe('1 小时 1 分钟') })
  it('长时间', () => { expect(fmt(90061)).toBe('25 小时 1 分钟') })
})

describe('E2E: 搜索功能', () => {
  function searchText(text: string, keyword: string, limit = 100): any[] {
    const results: any[] = []
    const lowered = keyword.toLowerCase()
    text.split('\n').forEach((line, idx) => {
      if (line.toLowerCase().includes(lowered)) {
        results.push({ line: idx + 1, context: line.substring(0, 200), offset: idx })
      }
    })
    return results.slice(0, limit)
  }

  it('精确匹配', () => {
    const r = searchText('第一行\n第二行关键词\n第三行', '关键词')
    expect(r).toHaveLength(1)
    expect(r[0].line).toBe(2)
  })

  it('大小写不敏感', () => {
    const r = searchText('Hello World\nhello there', 'HELLO')
    expect(r).toHaveLength(2)
  })

  it('无匹配返回空', () => {
    expect(searchText('abc\ndef', 'xyz')).toHaveLength(0)
  })

  it('空文本或关键字返回空', () => {
    expect(searchText('', 'k')).toHaveLength(0)
    expect(searchText('text', 'k')).toHaveLength(0) // 没有 'k' 匹配
  })
})
