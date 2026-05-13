/**
 * IPC 辅助函数单元测试
 * 测试 IPC 层通用辅助函数的正确性
 */
import { describe, it, expect } from 'vitest'

// ============ 模拟 IPC 辅助函数 ============

function rowsToObjects<T>(result: { columns: string[]; values: any[][] } | undefined): T[] {
  if (!result || !result.values || result.values.length === 0) return []
  return result.values.map(row => {
    const obj: any = {}
    result.columns.forEach((col, i) => { obj[col] = row[i] })
    return obj as T
  })
}

function firstRow<T>(result: { columns: string[]; values: any[][] } | undefined): T | null {
  const rows = rowsToObjects<T>(result)
  return rows.length > 0 ? rows[0] : null
}

// ============ 测试 ============

describe('rowsToObjects', () => {
  it('应正确转换 sql.js exec 输出为对象数组', () => {
    const result = {
      columns: ['id', 'name', 'age'],
      values: [
        ['1', '张三', 25],
        ['2', '李四', 30]
      ]
    }
    const objects = rowsToObjects<any>(result)
    expect(objects).toHaveLength(2)
    expect(objects[0]).toEqual({ id: '1', name: '张三', age: 25 })
    expect(objects[1]).toEqual({ id: '2', name: '李四', age: 30 })
  })

  it('空结果应返回空数组', () => {
    expect(rowsToObjects(undefined)).toEqual([])
    expect(rowsToObjects({ columns: ['id'], values: [] })).toEqual([])
  })
})

describe('firstRow', () => {
  it('应返回第一行', () => {
    const result = {
      columns: ['count'],
      values: [[42]]
    }
    expect(firstRow<{ count: number }>(result)).toEqual({ count: 42 })
  })

  it('空结果应返回 null', () => {
    expect(firstRow(undefined)).toBeNull()
    expect(firstRow({ columns: ['id'], values: [] })).toBeNull()
  })
})

describe('文件大小格式化', () => {
  function formatFileSize(bytes: number): string {
    if (bytes < 1024) return `${bytes} B`
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
    return `${(bytes / 1024 / 1024).toFixed(1)} MB`
  }

  it('小于 1KB 显示为字节', () => {
    expect(formatFileSize(500)).toBe('500 B')
    expect(formatFileSize(0)).toBe('0 B')
    expect(formatFileSize(1023)).toBe('1023 B')
  })

  it('1KB~1MB 显示为 KB', () => {
    expect(formatFileSize(1024)).toBe('1.0 KB')
    expect(formatFileSize(1536)).toBe('1.5 KB')
    expect(formatFileSize(1048575)).toBe('1024.0 KB')
  })

  it('大于 1MB 显示为 MB', () => {
    expect(formatFileSize(1048576)).toBe('1.0 MB')
    expect(formatFileSize(5242880)).toBe('5.0 MB')
    expect(formatFileSize(1073741824)).toBe('1024.0 MB')
  })
})

describe('阅读时间格式化', () => {
  function formatReadingTime(seconds: number): string {
    if (seconds < 60) return `${seconds} 秒`
    const mins = Math.floor(seconds / 60)
    if (mins < 60) return `${mins} 分钟`
    const hours = Math.floor(mins / 60)
    const remainMins = mins % 60
    return `${hours} 小时 ${remainMins} 分钟`
  }

  it('小于 60 秒', () => {
    expect(formatReadingTime(0)).toBe('0 秒')
    expect(formatReadingTime(30)).toBe('30 秒')
    expect(formatReadingTime(59)).toBe('59 秒')
  })

  it('1 分钟 ~ 1 小时', () => {
    expect(formatReadingTime(60)).toBe('1 分钟')
    expect(formatReadingTime(3600)).toBe('1 小时 0 分钟')
  })

  it('大于 1 小时', () => {
    expect(formatReadingTime(3660)).toBe('1 小时 1 分钟')
    expect(formatReadingTime(7200)).toBe('2 小时 0 分钟')
    expect(formatReadingTime(7380)).toBe('2 小时 3 分钟')
  })
})

describe('编码检测逻辑', () => {
  function detectEncoding(buffer: Uint8Array): string {
    // 模拟 IPC 中 UTF-8 → GBK 的编码检测
    try {
      const decoder = new TextDecoder('utf-8', { fatal: true })
      decoder.decode(buffer)
      return 'utf-8'
    } catch {
      try {
        const decoder = new TextDecoder('gbk')
        decoder.decode(buffer)
        return 'gbk'
      } catch {
        return 'unknown'
      }
    }
  }

  it('有效 UTF-8 应检测为 utf-8', () => {
    const encoder = new TextEncoder()
    const buffer = encoder.encode('这是一段中文文本')
    expect(detectEncoding(buffer)).toBe('utf-8')
  })

  it('ASCII 文本应检测为 utf-8', () => {
    const encoder = new TextEncoder()
    const buffer = encoder.encode('Hello World')
    expect(detectEncoding(buffer)).toBe('utf-8')
  })
})

describe('数据统计计算', () => {
  function calculateStats(data: {
    books: any[]
    bookmarks: any[]
    annotations: any[]
    progress: any[]
    categories: any[]
  }) {
    const totalReadingTime = data.progress.reduce((sum: number, p: any) => sum + (p.reading_time || 0), 0)
    return {
      books: data.books.length,
      bookmarks: data.bookmarks.length,
      annotations: data.annotations.length,
      categories: data.categories.length,
      totalReadingTime
    }
  }

  it('应正确统计数据', () => {
    const stats = calculateStats({
      books: [{ id: '1' }, { id: '2' }],
      bookmarks: [{ id: 'b1' }],
      annotations: [{ id: 'a1' }, { id: 'a2' }, { id: 'a3' }],
      progress: [{ reading_time: 3600 }, { reading_time: 1800 }],
      categories: [{ id: 'c1' }]
    })
    expect(stats.books).toBe(2)
    expect(stats.bookmarks).toBe(1)
    expect(stats.annotations).toBe(3)
    expect(stats.categories).toBe(1)
    expect(stats.totalReadingTime).toBe(5400)
  })

  it('空数据应返回零值', () => {
    const stats = calculateStats({
      books: [],
      bookmarks: [],
      annotations: [],
      progress: [],
      categories: []
    })
    expect(stats.books).toBe(0)
    expect(stats.bookmarks).toBe(0)
    expect(stats.annotations).toBe(0)
    expect(stats.categories).toBe(0)
    expect(stats.totalReadingTime).toBe(0)
  })
})

describe('搜索关键词匹配', () => {
  function searchInText(text: string, keyword: string): { line: number; content: string }[] {
    const results: { line: number; content: string }[] = []
    const lowerKeyword = keyword.toLowerCase()
    const lines = text.split('\n')

    lines.forEach((line, idx) => {
      if (line.toLowerCase().includes(lowerKeyword)) {
        results.push({ line: idx + 1, content: line.substring(0, 100) })
      }
    })

    return results
  }

  it('应找到所有匹配行', () => {
    const text = '第一行内容\n第二行包含关键词\n第三行\n第四行也有关键词'
    const results = searchInText(text, '关键词')
    expect(results).toHaveLength(2)
    expect(results[0].line).toBe(2)
    expect(results[1].line).toBe(4)
  })

  it('不区分大小写搜索', () => {
    const text = 'Hello World\nhello everyone'
    const results = searchInText(text, 'hello')
    expect(results).toHaveLength(2)
  })

  it('无匹配时返回空数组', () => {
    const text = '一行\n二行\n三行'
    const results = searchInText(text, '不存在')
    expect(results).toHaveLength(0)
  })
})
