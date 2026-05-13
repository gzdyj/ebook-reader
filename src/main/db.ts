import initSqlJs, { Database as SqlJsDatabase } from 'sql.js'
import path from 'path'
import fs from 'fs'
import { app } from 'electron'
import { logger } from './logger'

let db: SqlJsDatabase | null = null

export function getDbPath(): string {
  const userDataPath = app.getPath('userData')
  const dbDir = path.join(userDataPath, 'data')
  if (!fs.existsSync(dbDir)) {
    fs.mkdirSync(dbDir, { recursive: true })
  }
  return path.join(dbDir, 'ebook-reader.db')
}

export async function initDatabase(): Promise<SqlJsDatabase> {
  const dbPath = getDbPath()
  logger.info(`初始化数据库: ${dbPath}`)

  const SQL = await initSqlJs({
    locateFile: (file: string) => {
      // 开发环境: out/main/ -> node_modules/sql.js/dist/
      // 打包后: app root -> node_modules/sql.js/dist/
      const tryPaths = [
        path.join(__dirname, '../../node_modules/sql.js/dist/', file),
        path.join(__dirname, '../node_modules/sql.js/dist/', file),
        path.join(process.resourcesPath || '', 'node_modules/sql.js/dist/', file)
      ]
      for (const p of tryPaths) {
        if (fs.existsSync(p)) return p
      }
      // 兜底: 走资源路径
      return path.join(__dirname, '../../node_modules/sql.js/dist/', file)
    }
  })

  // 如果数据库文件存在则加载
  let buffer: Buffer | null = null
  if (fs.existsSync(dbPath)) {
    buffer = fs.readFileSync(dbPath)
    logger.info('加载已有数据库文件')
  }

  db = new SQL.Database(buffer)
  db.run('PRAGMA foreign_keys = ON')

  createTables(db)

  // 立即保存初始数据结构
  saveDatabase()

  return db
}

function createTables(db: SqlJsDatabase): void {
  db.run(`
    CREATE TABLE IF NOT EXISTS books (
      id TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      author TEXT DEFAULT '未知作者',
      cover TEXT,
      format TEXT NOT NULL CHECK(format IN ('pdf','epub','txt')),
      file_path TEXT NOT NULL UNIQUE,
      file_size INTEGER DEFAULT 0,
      category_id TEXT,
      description TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now','localtime')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now','localtime')),
      last_read_at TEXT,
      current_chapter_index INTEGER DEFAULT 0,
      current_chapter_title TEXT DEFAULT '',
      current_offset TEXT DEFAULT '',
      current_percentage REAL DEFAULT 0,
      progress REAL DEFAULT 0 CHECK(progress >= 0 AND progress <= 100),
      FOREIGN KEY (category_id) REFERENCES categories(id) ON DELETE SET NULL
    );

    CREATE TABLE IF NOT EXISTS categories (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL UNIQUE,
      description TEXT,
      color TEXT DEFAULT '#1890ff',
      sort_order INTEGER DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now','localtime'))
    );

    CREATE TABLE IF NOT EXISTS bookmarks (
      id TEXT PRIMARY KEY,
      book_id TEXT NOT NULL,
      chapter_index INTEGER DEFAULT 0,
      chapter_title TEXT DEFAULT '',
      location TEXT NOT NULL,
      text TEXT DEFAULT '',
      note TEXT,
      color TEXT DEFAULT '#ffd666',
      created_at TEXT NOT NULL DEFAULT (datetime('now','localtime')),
      FOREIGN KEY (book_id) REFERENCES books(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS annotations (
      id TEXT PRIMARY KEY,
      book_id TEXT NOT NULL,
      type TEXT NOT NULL CHECK(type IN ('highlight','note','underline')),
      chapter_index INTEGER DEFAULT 0,
      chapter_title TEXT DEFAULT '',
      selected_text TEXT DEFAULT '',
      location TEXT NOT NULL,
      content TEXT DEFAULT '',
      color TEXT DEFAULT '#ffd666',
      created_at TEXT NOT NULL DEFAULT (datetime('now','localtime')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now','localtime')),
      FOREIGN KEY (book_id) REFERENCES books(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS reading_progress (
      id TEXT PRIMARY KEY,
      book_id TEXT NOT NULL UNIQUE,
      chapter_index INTEGER DEFAULT 0,
      chapter_title TEXT DEFAULT '',
      offset TEXT DEFAULT '',
      percentage REAL DEFAULT 0,
      progress REAL DEFAULT 0 CHECK(progress >= 0 AND progress <= 100),
      reading_time INTEGER DEFAULT 0,
      updated_at TEXT NOT NULL DEFAULT (datetime('now','localtime')),
      FOREIGN KEY (book_id) REFERENCES books(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS settings (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL
    );
  `)

  // 插入默认分类
  const catCount = db.exec('SELECT COUNT(*) as c FROM categories')
  if (!catCount.length || catCount[0].values[0][0] === 0) {
    db.run(`INSERT INTO categories (id, name, color, sort_order) VALUES
      ('cat-all', '全部图书', '#1890ff', 0),
      ('cat-favorites', '收藏夹', '#f5222d', 1),
      ('cat-reading', '正在阅读', '#52c41a', 2),
      ('cat-finished', '已读完', '#722ed1', 3)`)
  }

  // 插入默认设置
  const settingCount = db.exec('SELECT COUNT(*) as c FROM settings')
  if (!settingCount.length || settingCount[0].values[0][0] === 0) {
    db.run(`INSERT INTO settings (key, value) VALUES
      ('theme', '"light"'),
      ('fontSize', '16'),
      ('fontFamily', '"default"'),
      ('lineHeight', '1.8'),
      ('pageWidth', '"medium"')`)
  }

  logger.info('数据库表创建完成')
}

/** 将数据库持久化到文件 */
export function saveDatabase(): void {
  if (!db) return
  try {
    const dbPath = getDbPath()
    const data = db.export()
    const buffer = Buffer.from(data)
    fs.writeFileSync(dbPath, buffer)
  } catch (e: any) {
    logger.error('数据库持久化失败', { error: e.message })
  }
}

export function getDatabase(): SqlJsDatabase {
  if (!db) {
    throw new Error('数据库未初始化')
  }
  return db
}

export function closeDatabase(): void {
  if (db) {
    saveDatabase()
    db.close()
    db = null
    logger.info('数据库连接已关闭')
  }
}
