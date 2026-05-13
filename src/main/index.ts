import { app, BrowserWindow, shell } from 'electron'
import path from 'path'
import { initDatabase, closeDatabase } from './db'
import { registerIpcHandlers } from './ipc'
import { logger } from './logger'

let mainWindow: BrowserWindow | null = null

function createWindow(): void {
  mainWindow = new BrowserWindow({
    title: '图书阅读器',
    width: 1280,
    height: 800,
    minWidth: 900,
    minHeight: 600,
    webPreferences: {
      preload: path.join(__dirname, '../preload/index.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false
    },
    show: false,
    icon: path.join(__dirname, '../../resources/icon.png')
  })

  // 窗口准备好后再显示，避免白屏闪烁
  mainWindow.once('ready-to-show', () => {
    mainWindow?.show()
  })

  mainWindow.on('closed', () => {
    mainWindow = null
  })

  // 外部链接用默认浏览器打开
  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    shell.openExternal(url)
    return { action: 'deny' }
  })

  // 开发模式加载 dev server，生产模式加载构建产物
  if (process.env.ELECTRON_RENDERER_URL) {
    mainWindow.loadURL(process.env.ELECTRON_RENDERER_URL)
  } else {
    mainWindow.loadFile(path.join(__dirname, '../renderer/index.html'))
  }

  logger.info('主窗口创建完成')
}

// ============ 应用生命周期 ============

app.whenReady().then(async () => {
  logger.info('应用启动')

  // 初始化数据库（异步加载 WASM）
  try {
    await initDatabase()
    logger.info('数据库初始化成功')
  } catch (e: any) {
    logger.error('数据库初始化失败', { error: e.message })
    // 即使数据库初始化失败也继续启动，用户可以看到错误信息
  }

  // 注册 IPC 处理器
  registerIpcHandlers()

  // 创建主窗口
  createWindow()

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow()
    }
  })
})

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit()
  }
})

app.on('will-quit', () => {
  closeDatabase()
  logger.info('应用退出')
})
