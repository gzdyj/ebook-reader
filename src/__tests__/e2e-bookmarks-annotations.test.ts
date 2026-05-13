/**
 * E2E 集成测试：书签与批注 CRUD + 导出
 * 验证完整的数据操作流程和 Markdown/JSON 导出格式
 */
import { describe, it, expect } from 'vitest'

interface MockBookmark {
  id: string; book_id: string; chapter_index: number
  chapter_title: string; location: string; text: string
  note?: string; color: string; created_at: string
}

interface MockAnnotation {
  id: string; book_id: string; type: string
  chapter_index: number; chapter_title: string
  selected_text: string; location: string
  content: string; color: string
  created_at: string; updated_at: string
}

let bookmarksTable: MockBookmark[] = []
let annotationsTable: MockAnnotation[] = []
let bmIdCounter = 1
let annIdCounter = 1

function resetBM(): void {
  bookmarksTable = []; annotationsTable = []; bmIdCounter = 1; annIdCounter = 1
}

interface IpcRes<T = unknown> { success: boolean; data?: T; error?: string }
function ok<T>(d: T): IpcRes<T> { return { success: true, data: d } }
function fail(m: string): IpcRes { return { success: false, error: m } }

// ======== 书签操作 ========
function addBM(d: { bookId: string; location: string; text: string; note?: string; color?: string }): IpcRes<MockBookmark> {
  if (!d.bookId) return fail('bookId 不能为空')
  if (!d.location) return fail('location 不能为空')
  const id = `bm-${bmIdCounter++}`
  const bm: MockBookmark = { id, book_id: d.bookId, chapter_index: 0, chapter_title: '', location: d.location, text: d.text, note: d.note, color: d.color || '#ffd666', created_at: new Date().toISOString() }
  bookmarksTable.push(bm); return ok(bm)
}

function listBM(bookId: string): IpcRes<MockBookmark[]> {
  return ok(bookmarksTable.filter(b => b.book_id === bookId).sort((a, b) => b.created_at.localeCompare(a.created_at)))
}

function delBM(id: string): IpcRes<void> {
  const idx = bookmarksTable.findIndex(b => b.id === id)
  if (idx === -1) return fail('书签不存在')
  bookmarksTable.splice(idx, 1); return ok(undefined)
}

function exportBMMD(bookId: string): IpcRes<string> {
  const rows = bookmarksTable.filter(b => b.book_id === bookId).sort((a, b) => a.created_at.localeCompare(b.created_at))
  if (!rows.length) return fail('暂无书签')
  let md = `# 书签导出\n\n导出时间: ${new Date().toLocaleString('zh-CN')}\n\n| # | 摘录 | 备注 | 位置 | 创建时间 |\n|---|---|---|---|---|\n`
  rows.forEach((r, i) => {
    const text = (r.text || '').replace(/\|/g, '\\|').substring(0, 60)
    const note = (r.note || '').replace(/\|/g, '\\|').substring(0, 40)
    md += `| ${i + 1} | ${text} | ${note || '-'} | ${r.location || '-'} | ${r.created_at} |\n`
  })
  return ok(md)
}

// ======== 批注操作 ========
function addAnn(d: { bookId: string; type: string; selectedText: string; location: string; content?: string; color?: string }): IpcRes<MockAnnotation> {
  if (!d.bookId) return fail('bookId 不能为空')
  if (!['highlight', 'note', 'underline'].includes(d.type)) return fail('不支持的批注类型')
  if (!d.location) return fail('location 不能为空')
  const id = `ann-${annIdCounter++}`
  const now = new Date().toISOString()
  const a: MockAnnotation = { id, book_id: d.bookId, type: d.type, chapter_index: 0, chapter_title: '', selected_text: d.selectedText, location: d.location, content: d.content || '', color: d.color || '#ffd666', created_at: now, updated_at: now }
  annotationsTable.push(a); return ok(a)
}

function listAnn(bookId: string): IpcRes<MockAnnotation[]> {
  return ok(annotationsTable.filter(a => a.book_id === bookId).sort((a, b) => b.created_at.localeCompare(a.created_at)))
}

function delAnn(id: string): IpcRes<void> {
  const idx = annotationsTable.findIndex(a => a.id === id)
  if (idx === -1) return fail('批注不存在')
  annotationsTable.splice(idx, 1); return ok(undefined)
}

function exportAnn(bookId: string): IpcRes<string> {
  const rows = annotationsTable.filter(a => a.book_id === bookId).sort((a, b) => b.created_at.localeCompare(a.created_at))
  return ok(JSON.stringify(rows.map(r => ({ selectedText: r.selected_text, content: r.content, color: r.color, chapterTitle: r.chapter_title, location: r.location, createdAt: r.created_at })), null, 2))
}

function exportAnnMD(bookId: string): IpcRes<string> {
  const rows = annotationsTable.filter(a => a.book_id === bookId).sort((a, b) => a.created_at.localeCompare(b.created_at))
  if (!rows.length) return fail('暂无批注')
  let md = `# 批注导出\n\n导出时间: ${new Date().toLocaleString('zh-CN')}\n\n## 批注列表\n\n`
  rows.forEach((r, i) => {
    md += `### ${i + 1}. ${r.selected_text || '（无摘录）'}\n\n`
    md += `- **类型**: ${r.type === 'highlight' ? '高亮' : r.type === 'note' ? '笔记' : '下划线'}\n`
    md += `- **颜色**: ${r.color || '#ffd666'}\n- **位置**: ${r.location || '-'}\n- **创建时间**: ${r.created_at}\n`
    if (r.content) md += `- **备注**: ${r.content}\n`
    md += `\n---\n\n`
  })
  return ok(md)
}

const BID = 'test-book-001'

describe('E2E: 书签 CRUD', () => {
  beforeEach(() => resetBM())

  it('添加书签', () => {
    const r = addBM({ bookId: BID, location: 'page=42', text: '重要段落' })
    expect(r.success).toBe(true); expect(r.data!.text).toBe('重要段落')
  })

  it('bookId 为空时报错', () => {
    expect(addBM({ bookId: '', location: 'p1', text: 'x' }).success).toBe(false)
  })

  it('获取书签列表', () => {
    addBM({ bookId: BID, location: 'p1', text: '一' })
    addBM({ bookId: BID, location: 'p2', text: '二' })
    expect(listBM(BID).data).toHaveLength(2)
  })

  it('不同图书书签隔离', () => {
    addBM({ bookId: BID, location: 'p1', text: 'A' })
    addBM({ bookId: 'other', location: 'p1', text: 'B' })
    expect(listBM(BID).data).toHaveLength(1)
    expect(listBM('other').data).toHaveLength(1)
  })

  it('删除书签', () => {
    const r = addBM({ bookId: BID, location: 'p5', text: '待删' })
    expect(listBM(BID).data).toHaveLength(1)
    delBM(r.data!.id)
    expect(listBM(BID).data).toHaveLength(0)
  })

  it('删除不存在的书签报错', () => {
    expect(delBM('non-existent').success).toBe(false)
  })
})

describe('E2E: 书签 Markdown 导出', () => {
  beforeEach(() => resetBM())

  it('导出的表头正确', () => {
    addBM({ bookId: BID, location: 'p1', text: '文本', note: '备注' })
    const r = exportBMMD(BID)
    expect(r.data).toContain('# 书签导出')
    expect(r.data).toContain('| # | 摘录 | 备注 | 位置 |')
  })

  it('无书签时导出报错', () => {
    expect(exportBMMD(BID).success).toBe(false)
  })

  it('竖线应被转义', () => {
    addBM({ bookId: BID, location: 'p1', text: '包含|竖线|' })
    expect(exportBMMD(BID).data).toContain('包含\\|竖线\\|')
  })
})

describe('E2E: 批注 CRUD', () => {
  beforeEach(() => resetBM())

  it('添加高亮批注', () => {
    const r = addAnn({ bookId: BID, type: 'highlight', selectedText: '重要段落', location: 'page=10' })
    expect(r.success).toBe(true); expect(r.data!.type).toBe('highlight')
  })

  it('添加笔记批注（含内容）', () => {
    const r = addAnn({ bookId: BID, type: 'note', selectedText: '思考', location: 'cfi:/6/4', content: '我的理解' })
    expect(r.data!.content).toBe('我的理解')
  })

  it('不支持的批注类型报错', () => {
    expect(addAnn({ bookId: BID, type: 'strikethrough', selectedText: 'x', location: 'p1' }).success).toBe(false)
  })

  it('三种类型均合法', () => {
    ['highlight', 'note', 'underline'].forEach(t => {
      expect(addAnn({ bookId: BID, type: t, selectedText: `t${t}`, location: `l${t}` }).success).toBe(true)
    })
  })

  it('获取批注列表', () => {
    addAnn({ bookId: BID, type: 'highlight', selectedText: 'A', location: 'p1' })
    addAnn({ bookId: BID, type: 'note', selectedText: 'B', location: 'p2', content: 'C' })
    expect(listAnn(BID).data).toHaveLength(2)
  })

  it('删除批注', () => {
    const r = addAnn({ bookId: BID, type: 'highlight', selectedText: '待删', location: 'p5' })
    delAnn(r.data!.id)
    expect(listAnn(BID).data).toHaveLength(0)
  })

  it('删除不存在批注报错', () => {
    expect(delAnn('non-existent').success).toBe(false)
  })
})

describe('E2E: 批注导出格式', () => {
  beforeEach(() => {
    resetBM()
    addAnn({ bookId: BID, type: 'highlight', selectedText: '高亮', location: 'p5', color: '#ffd666' })
    addAnn({ bookId: BID, type: 'note', selectedText: '笔记', location: 'p10', content: '备注内容', color: '#91d5ff' })
  })

  it('JSON 导出可解析', () => {
    const r = exportAnn(BID)
    const parsed = JSON.parse(r.data!)
    expect(parsed).toHaveLength(2)
    expect(parsed[0].selectedText).toBeDefined()
  })

  it('Markdown 导出格式', () => {
    const r = exportAnnMD(BID)
    expect(r.data).toContain('# 批注导出')
    expect(r.data).toContain('高亮')
    expect(r.data).toContain('备注内容')
    expect(r.data).toContain('---')
  })

  it('无批注导出报错', () => {
    expect(exportAnnMD('empty').success).toBe(false)
  })
})

describe('E2E: 书签 & 批注完整生命周期', () => {
  it('添加 → 查询 → 导出 → 删除', () => {
    resetBM()

    const bm1 = addBM({ bookId: BID, location: 'p1', text: '第一章重点', note: '重要' }).data!
    addBM({ bookId: BID, location: 'p10', text: '第二章重点' })
    expect(listBM(BID).data).toHaveLength(2)

    const ann1 = addAnn({ bookId: BID, type: 'highlight', selectedText: '关键段落', location: 'p5', content: '笔记' }).data!
    addAnn({ bookId: BID, type: 'underline', selectedText: '划线部分', location: 'p8' })
    expect(listAnn(BID).data).toHaveLength(2)

    // 导出验证
    const bmMd = exportBMMD(BID)
    expect(bmMd.data).toContain('第一章重点')
    const annMd = exportAnnMD(BID)
    expect(annMd.data).toContain('关键段落')
    const annJson = exportAnn(BID)
    expect(JSON.parse(annJson.data!).length).toBe(2)

    // 删除一个书签和一个批注
    delBM(bm1.id)
    delAnn(ann1.id)
    expect(listBM(BID).data).toHaveLength(1)
    expect(listAnn(BID).data).toHaveLength(1)
  })
})
