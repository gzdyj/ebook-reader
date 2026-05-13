# 📚 图书阅读器 (E-Book Reader)

> 多功能 Windows 桌面电子书阅读器，支持 PDF / EPUB / TXT 三大格式，提供沉浸式阅读体验。

[![License](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)
[![Electron](https://img.shields.io/badge/Electron-33.x-47848F?logo=electron)](https://www.electronjs.org/)
[![React](https://img.shields.io/badge/React-18.x-61DAFB?logo=react)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.x-3178C6?logo=typescript)](https://www.typescriptlang.org/)
[![Ant Design](https://img.shields.io/badge/Ant%20Design-5.x-0170FE?logo=antdesign)](https://ant.design/)

---

## ✨ 核心功能

### 📖 多格式阅读引擎
| 格式 | 引擎 | 特性 |
|------|------|------|
| **PDF** | pdfjs-dist 4.x | 缩放 (50%~300%)、页码跳转、Canvas 渲染 |
| **EPUB** | epubjs 0.3.x | 流式排版、目录导航、字号/主题同步 |
| **TXT** | 原生 + 编码检测 | UTF-8/GBK 自动识别、分页/滚动双模式 |

### 📚 图书管理（书架）
- 🎯 **拖拽导入**：直接拖拽电子书到窗口即可导入
- 📁 **文件选择器**：通过系统对话框批量选择导入
- 🗂️ **分类管理**：自定义分类标签，支持增删改
- 🔄 **网格/列表视图**：一键切换图书展示方式
- ✏️ **元数据编辑**：封面、书名、作者、分类自由编辑
- 💾 **数据导入导出**：全量 JSON 备份与恢复

### 🎨 阅读体验
- 🌗 **三主题切换**：浅色 / 深色 / 护眼（Sepia）模式
- 🔤 **字体自定义**：字体族、字号、行高、页面宽度自由调节
- ☀️ **背景亮度**：护眼模式下独立亮度滑块
- 📜 **自动滚动**：0~10 级可调速度自动滚动

### 🔖 书签与笔记
- 📌 **书签管理**：添加/删除/列表，支持位置跳转
- ✍️ **批注系统**：高亮、下划线、笔记三种批注类型
- 🎨 **颜色标记**：五色标记选择
- 📤 **多格式导出**：书签/批注支持 JSON 和 Markdown 导出

### 🔍 全文搜索
- 实时搜索，300ms 防抖
- 关键词高亮显示
- 搜索结果点击跳转到原文位置
- 支持 EPUB 和 TXT 格式

### ⚙️ 其他特性
- 🕐 **阅读进度**：自动保存，30 秒间隔 + 离开时保存
- 📊 **数据统计**：图书/书签/批注/总阅读时长概览
- 🧹 **缓存清理**：一键清理临时文件 + 数据库 VACUUM 压缩
- 🐛 **调试模式**：系统信息、DevTools、日志查看器
- 📝 **断线重连**：进度记录到本地，异常断开后可恢复

---

## 🏗️ 技术架构

```
┌─────────────────────────────────────────────┐
│              主进程 (Main Process)             │
│  ┌─────────┐  ┌──────────┐  ┌────────────┐  │
│  │ SQLite  │  │ 文件 I/O  │  │ 日志系统   │  │
│  │(sql.js) │  │          │  │(winston)   │  │
│  └────┬────┘  └────┬─────┘  └─────┬──────┘  │
│       └─────────────┼──────────────┘         │
│                     │ IPC (ipcMain)           │
├─────────────────────┼────────────────────────┤
│                     │ Preload (contextBridge) │
├─────────────────────┼────────────────────────┤
│              渲染进程 (Renderer Process)       │
│  ┌──────────┐  ┌────────────┐  ┌──────────┐ │
│  │ React 18 │  │ Ant Design │  │ Zustand  │ │
│  │  + TS    │  │     5      │  │  Store   │ │
│  └──────────┘  └────────────┘  └──────────┘ │
│  ┌──────────────────────────────────────────┐│
│  │        渲染引擎 (pdfjs/epubjs/TXT)        ││
│  └──────────────────────────────────────────┘│
└─────────────────────────────────────────────┘
```

### 技术栈

| 层次 | 技术 | 版本 |
|------|------|------|
| 桌面框架 | Electron | 33.x |
| 前端框架 | React + TypeScript | 18.x / 5.x |
| 构建工具 | Vite + electron-vite | 5.x / 2.x |
| UI 组件库 | Ant Design | 5.22 |
| 状态管理 | Zustand | 5.x |
| 路由 | React Router | 6.x |
| 数据库 | sql.js (SQLite WASM) | 1.11 |
| 日志 | Winston | 3.17 |
| 测试 | Vitest | 2.1 |

### 数据库表结构

```
books              → 图书信息（title, author, cover, format, filePath）
categories         → 分类管理（name, parentId, sortOrder）
reading_progress   → 阅读进度（bookId, chapterIndex, percentage, readingTime）
bookmarks          → 书签（bookId, cfi, pageNumber, title, note）
annotations        → 批注笔记（bookId, cfi, type, text, content, color）
settings           → 应用设置（key-value 存储）
```

---

## 🚀 快速开始

### 环境要求

- **Node.js** ≥ 18.x
- **npm** ≥ 9.x
- **Windows 10/11**（当前仅支持 Windows 平台）

### 安装依赖

```bash
git clone https://github.com/SmithGz/ebook-reader.git
cd ebook-reader
npm install
```

### 开发模式

```bash
npm run dev
```

启动后自动打开 Electron 窗口，支持 HMR 热更新。

### 构建生产版本

```bash
# 编译代码
npm run build

# 打包为 Windows 安装包 (NSIS)
npm run package
```

构建输出位于 `release/` 目录，包含 `.exe` 安装程序和 `win-unpacked/` 解压版。

### 运行测试

```bash
# 运行全部测试
npm test

# 监听模式
npm run test:watch

# 覆盖率报告
npm run test:coverage
```

测试覆盖 129 个用例，7 个测试文件全绿通过。

---

## 📁 项目结构

```
ebook-reader/
├── src/
│   ├── main/                    # Electron 主进程
│   │   ├── index.ts             # 应用入口，窗口管理
│   │   ├── preload.ts           # contextBridge 安全桥接
│   │   ├── db.ts                # SQLite 数据库（sql.js WASM）
│   │   ├── ipc.ts               # IPC 通信处理器（19+ handler）
│   │   └── logger.ts            # Winston 日志系统
│   ├── renderer/                # 渲染进程（React SPA）
│   │   ├── index.html           # HTML 入口
│   │   └── src/
│   │       ├── main.tsx         # React 入口
│   │       ├── App.tsx          # 根组件 + 路由 + 布局
│   │       ├── store/           # Zustand 状态管理
│   │       ├── pages/           # 页面组件
│   │       │   ├── BookshelfPage.tsx  # 书架首页
│   │       │   ├── ReaderPage.tsx     # 阅读器核心（30KB+）
│   │       │   └── SettingsPage.tsx   # 设置页面
│   │       ├── components/      # 可复用组件
│   │       │   ├── Bookshelf/   # BookCard / BookGrid / BookList / ImportDialog
│   │       │   └── Reader/      # SearchPanel / TOCPanel
│   │       └── styles/          # 全局样式 + 主题变量
│   ├── shared/                  # 共享类型定义
│   │   └── types.ts             # Book, Bookmark, Annotation, IpcResponse 等
│   └── __tests__/               # 测试套件（7 文件 / 129 用例）
│       ├── shared-types.test.ts
│       ├── utils.test.ts
│       ├── e2e-book-operations.test.ts
│       ├── e2e-bookmarks-annotations.test.ts
│       ├── e2e-settings-data.test.ts
│       ├── error-handling.test.ts
│       └── reconnection.test.ts
├── resources/                   # 图标等静态资源
├── electron.vite.config.ts      # electron-vite 构建配置
├── package.json                 # 项目清单
├── tsconfig.json                # TypeScript 配置
├── vitest.config.ts             # 测试配置
├── progress.md                  # 开发进度文档
└── errors.md                    # 错误记录文档
```

---

## 🎮 使用说明

### 导入图书
1. 点击左侧「📥 导入图书」
2. 选择本地 PDF / EPUB / TXT 文件
3. 或直接拖拽文件到书架窗口

### 阅读图书
1. 点击图书卡片「打开」按钮
2. 阅读工具栏：返回 / 缩放 / 主题切换 / 字号 / 搜索 / 目录
3. 底部进度条 + 翻页按钮（上一页/下一页/百分比）
4. 阅读进度自动保存，下次打开自动恢复

### 书签与笔记
1. 阅读页右侧「🔖」按钮打开书签面板
2. 选中文本 → 右键菜单添加批注
3. 支持导出为 Markdown 文件

### 设置与数据管理
1. 左侧菜单「⚙️ 设置」
2. 调整主题、字体、阅读偏好
3. 数据导入导出、缓存清理、查看统计

---

## 📝 开发进度

详细开发进度见 [progress.md](progress.md)。

- ✅ 阶段 1：项目初始化（数据库、IPC、日志、类型定义）
- ✅ 阶段 2：书架模块（图书导入、网格/列表视图、分类管理）
- ✅ 阶段 3：阅读器核心（PDF/EPUB/TXT 渲染、翻页、进度保存）
- ✅ 阶段 4：书签/笔记/搜索/主题
- ✅ 阶段 5：设置/数据管理/测试（129 用例全绿）

---

## 📄 License

MIT © 2026

---

## 🔒 安全提醒

- 应用数据存储在 `%APPDATA%/ebook-reader/` 目录下
- 不收集任何用户数据，所有数据完全本地化
- 日志文件仅存储在本地，不进行网络传输
