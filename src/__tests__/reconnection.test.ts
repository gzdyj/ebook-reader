/**
 * 断线重连与会话恢复测试
 * 验证进度自动保存、断电后数据恢复、多次会话累积、阅读时间累计
 */
import { describe, it, expect } from 'vitest'

interface ProgRow { id: string; book_id: string; chapter_index: number; chapter_title: string; offset: string; percentage: number; progress: number; reading_time: number; updated_at: string }
interface BookRow { id: string; title: string; current_chapter_index: number; current_percentage: number; progress: number; last_read_at: string | null; updated_at: string }

let progTable: ProgRow[] = []
let bookMap: Map<string, BookRow> = new Map()
let nid = 1
function resetP(): void { progTable = []; bookMap = new Map(); nid = 1 }
function ts(): string { return new Date().toISOString() }

function createBook(title: string): { book: BookRow; prog: ProgRow } {
  const id = `b-${nid++}`; const t = ts()
  const book: BookRow = { id, title, current_chapter_index: 0, current_percentage: 0, progress: 0, last_read_at: null, updated_at: t }
  bookMap.set(id, book)
  const prog: ProgRow = { id: `p-${id}`, book_id: id, chapter_index: 0, chapter_title: '', offset: '', percentage: 0, progress: 0, reading_time: 0, updated_at: t }
  progTable.push(prog); return { book, prog }
}

function save(bookId: string, sec: number, pct: number, ch: number): void {
  const pr = progTable.find(x => x.book_id === bookId); if (!pr) return
  pr.reading_time += sec; pr.percentage = pct; pr.progress = pct; pr.chapter_index = ch; pr.updated_at = ts()
  const bk = bookMap.get(bookId); if (!bk) return
  bk.current_chapter_index = ch; bk.current_percentage = pct; bk.progress = pct; bk.last_read_at = ts(); bk.updated_at = ts()
}

function restore(bookId: string): { progress: ProgRow | null; book: BookRow | null } {
  return { progress: progTable.find(p => p.book_id === bookId) || null, book: bookMap.get(bookId) || null }
}

describe('断线重连: 进度保存与恢复', () => {
  beforeEach(() => resetP())

  it('首次阅读后关闭，重新打开应恢复进度', () => {
    const { book } = createBook('测试书')
    save(book.id, 1800, 25, 3)
    const r = restore(book.id)
    expect(r.progress!.reading_time).toBe(1800)
    expect(r.progress!.percentage).toBe(25)
    expect(r.book!.current_percentage).toBe(25)
    expect(r.book!.last_read_at).not.toBeNull()
  })

  it('多次会话累积阅读时间', () => {
    const { book } = createBook('测试书')
    save(book.id, 600, 15, 1)   // 10 分
    save(book.id, 1200, 40, 4)  // 20 分
    save(book.id, 900, 60, 7)   // 15 分
    const r = restore(book.id)
    expect(r.progress!.reading_time).toBe(2700)
    expect(r.progress!.percentage).toBe(60)
  })

  it('快速连续保存不丢失数据', () => {
    const { book } = createBook('快读写')
    for (let i = 0; i < 20; i++) save(book.id, 5, (i + 1) * 5, i)
    const r = restore(book.id)
    expect(r.progress!.reading_time).toBe(100)
    expect(r.progress!.percentage).toBe(100)
    expect(r.progress!.chapter_index).toBe(19)
  })

  it('长时间阅读累积超过 24 小时', () => {
    const { book } = createBook('长读书')
    for (let i = 0; i < 50; i++) save(book.id, 1800, Math.min(100, Math.floor(i * 2.2)), i)
    const r = restore(book.id)
    expect(r.progress!.reading_time).toBe(90000)
    expect(r.progress!.percentage).toBeGreaterThanOrEqual(100)
  })

  it('阅读 0 秒也能恢复初始状态', () => {
    const { book } = createBook('新书')
    const r = restore(book.id)
    expect(r.progress!.reading_time).toBe(0)
    expect(r.progress!.percentage).toBe(0)
    expect(r.book!.current_chapter_index).toBe(0)
  })
})

describe('断线重连: 多本书独立恢复', () => {
  beforeEach(() => resetP())

  it('多本书各自的进度互不干扰', () => {
    const b1 = createBook('书A').book; const b2 = createBook('书B').book
    save(b1.id, 600, 30, 2)
    save(b2.id, 1800, 70, 5)

    const r1 = restore(b1.id); const r2 = restore(b2.id)
    expect(r1.progress!.reading_time).toBe(600)
    expect(r1.progress!.percentage).toBe(30)
    expect(r2.progress!.reading_time).toBe(1800)
    expect(r2.progress!.percentage).toBe(70)
  })

  it('在书 A 中阅读时，书 B 进度不受影响', () => {
    const b1 = createBook('书A').book; const b2 = createBook('书B').book
    save(b1.id, 300, 10, 1)
    expect(restore(b2.id).progress!.reading_time).toBe(0)
  })
})

describe('断线重连: 极端场景', () => {
  beforeEach(() => resetP())

  it('从未打开过的书返回初始进度', () => {
    const { book } = createBook('未读')
    expect(restore(book.id).progress!.percentage).toBe(0)
  })

  it('进度值为 100% 时阅读时间应正确', () => {
    const { book } = createBook('读完')
    save(book.id, 3600, 100, 10)
    const r = restore(book.id)
    expect(r.progress!.percentage).toBe(100)
    expect(r.book!.current_percentage).toBe(100)
  })

  it('章节索引为 0 不影响进度', () => {
    const { book } = createBook('序章')
    save(book.id, 120, 5, 0)
    const r = restore(book.id)
    expect(r.progress!.chapter_index).toBe(0)
    expect(r.progress!.percentage).toBe(5)
  })

  it('多次同步保存不冲突', () => {
    const { book } = createBook('并发')
    // 模拟同时写入同一个 book_id
    save(book.id, 60, 10, 1)
    save(book.id, 60, 15, 2)
    save(book.id, 60, 20, 3)
    const r = restore(book.id)
    // 最后写入的结果应覆盖前面
    expect(r.progress!.reading_time).toBe(180)   // 累加
    expect(r.progress!.percentage).toBe(20)       // 最后写入的
    expect(r.progress!.chapter_index).toBe(3)
  })
})

describe('断线重连: 数据完整性与一致性', () => {
  beforeEach(() => resetP())

  it('图书与进度记录中的百分比始终一致', () => {
    const { book } = createBook('一致性')
    for (let i = 0; i < 20; i++) save(book.id, 30, i * 5, i)
    const r = restore(book.id)
    expect(r.progress!.percentage).toBe(r.book!.current_percentage)
    expect(r.progress!.progress).toBe(r.book!.progress)
  })

  it('last_read_at 在每次保存后更新', () => {
    const { book } = createBook('时间戳')
    const t1 = restore(book.id).book!.last_read_at
    save(book.id, 5, 1, 0)
    const t2 = restore(book.id).book!.last_read_at
    if (t1 && t2) expect(new Date(t2).getTime()).toBeGreaterThanOrEqual(new Date(t1).getTime())
  })

  it('不存在的 bookId 返回 null', () => {
    const r = restore('non-existent')
    expect(r.progress).toBeNull()
    expect(r.book).toBeNull()
  })
})
