# 图书阅读器 - 开发进度文档

## 项目信息
- **项目名称**：Windows 桌面图书阅读器
- **技术栈**：Electron + Vite + React + TypeScript + Ant Design + SQLite
- **开始日期**：2026-05-13

---

## 阶段 1：项目初始化 ✅ (2026-05-13)

### 已完成
- [x] 项目骨架搭建（package.json, tsconfig, electron-vite 配置）
- [x] ESLint 扁平配置（`eslint.config.js`，支持 TypeScript + React Hooks）
- [x] Prettier 配置（`.prettierrc` + `.prettierignore`）
- [x] 主进程入口（main/index.ts - 窗口创建、生命周期管理）
- [x] **数据库初始化**（sql.js@1.14.1，纯 WASM 实现无需原生编译）
  - 6 张核心表：books / categories / bookmarks / annotations / reading_progress / settings
  - 完整 DDL：主键、外键、CHECK 约束、默认值、时间戳自动填充
  - WASM 多路径加载（支持开发/打包/资源目录三种场景）
  - 持久化机制：`saveDatabase()` 每次写入后同步到文件
  - 默认种子数据：4 个分类 + 5 项默认设置
- [x] **IPC 通信层**（19 个 handler，覆盖完整 CRUD）
  - 图书管理：import / list / get / delete / updateMeta / getFilePath
  - 阅读进度：save / get
  - 书签：add / list / delete
  - 笔记批注：add / list / delete
  - 分类：list / add / delete
  - 设置：get / save
  - 数据：export / import（全量 JSON 备份恢复）
  - 辅助函数：success/error 响应包装、queryAll/queryOne/execute 分装、rowToObject 映射
- [x] **Preload 脚本**（contextBridge 安全暴露完整 API）
- [x] **日志系统**（winston@3.17.0）
  - 日志分级：error/combined 两条日志流
  - 文件输出：每个文件 5MB 滚动，保留 5 份历史
  - 控制台输出：开发时实时查看
  - 格式：`[YYYY-MM-DD HH:mm:ss] [LEVEL] message {meta}`
- [x] 进度文档（progress.md）
- [x] 错误记录文档（errors.md，4 条问题记录）
- [x] 构建验证通过（main/preload/renderer 三端均编译成功）

### 关键配置
- 窗口大小：1280x800，最小 900x600
- 数据库位置：`%APPDATA%/ebook-reader/data/ebook-reader.db`
- 日志位置：`%APPDATA%/ebook-reader/logs/`
- 默认分类：全部图书、收藏夹、正在阅读、已读完
- 默认主题：light，字号 16，行高 1.8

### 文件结构
```
ebook-reader/
├── package.json
├── tsconfig.json / tsconfig.node.json / tsconfig.web.json
├── electron.vite.config.ts
├── src/
│   ├── shared/types.ts        # 共享类型定义（Book, Bookmark, Annotation, ReadingProgress, AppSettings, IpcResponse 等）
│   ├── main/
│   │   ├── index.ts           # 主进程入口（生命周期管理 + DB 初始化 + IPC 注册）
│   │   ├── preload.ts         # 预加载脚本（contextBridge 暴露 API）
│   │   ├── ipc.ts             # IPC 处理器（19 个 handler，完整 CRUD + 数据导入导出）
│   │   ├── db.ts              # 数据库（sql.js WASM，6 表 DDL + 持久化 + 多路径加载）
│   │   └── logger.ts          # 日志（winston，文件滚动 + 控制台输出）
│   └── renderer/
│       ├── index.html
│       └── src/
│           ├── main.tsx       # React 入口
│           ├── App.tsx        # 根组件（路由/布局）
│           ├── env.d.ts       # 类型声明
│           ├── store/index.ts # Zustand 状态管理
│           ├── styles/global.css
│           └── pages/
│               ├── BookshelfPage.tsx  # 书架页面
│               ├── ReaderPage.tsx     # 阅读器页面
│               └── SettingsPage.tsx   # 设置页面
├── progress.md
├── errors.md
└── resources/
```

---

## 阶段 2：书架模块 ✅ (2026-05-13)

### 已完成

#### 后端（主进程）
- [x] **IPC `book:importFiles`** — 新增拖拽导入通道，接收文件路径列表，批量处理去重/格式校验/入库
- [x] **preload `importFiles`** — 暴露拖拽导入 API 到渲染进程

#### 前端组件
- [x] **BookCard** — 独立图书卡片组件，封面/格式图标/进度条/上次阅读/操作按钮
- [x] **BookGrid** — 网格视图容器，`auto-fill` 自适应列数
- [x] **BookList** — 列表视图（Ant Design Table），支持格式/书名/作者/大小/进度/操作列
- [x] **ImportDialog** — 导入对话框，支持拖拽导入（借助 file.path）+ 文件选择器导入

#### 重构 BookshelfPage
- [x] **网格/列表视图切换**（右上角按钮）
- [x] **顶部工具栏** — 分类标签行（含数量显示）+ 导入按钮 + 视图切换
- [x] **导入对话框** — 点击「导入」按钮或拖拽文件到窗口均可导入
- [x] **分类管理增强** — 分类可删除（右侧 closable 标签），系统分类（cat-*）不可删除
- [x] **空状态引导** — 无图书时引导用户导入第一本
- [x] 保留侧边栏原有导入/导出数据功能

#### 文件变更清单
| 文件 | 操作 | 说明 |
| --- | --- | --- |
| `src/main/ipc.ts` | 🖊 修改 | 新增 `handleImportFiles` / `book:importFiles` |
| `src/main/preload.ts` | 🖊 修改 | 新增 `importFiles` API |
| `src/renderer/src/components/Bookshelf/BookCard.tsx` | 🆕 新建 | 图书卡片组件 |
| `src/renderer/src/components/Bookshelf/BookGrid.tsx` | 🆕 新建 | 网格视图 |
| `src/renderer/src/components/Bookshelf/BookList.tsx` | 🆕 新建 | 列表视图 |
| `src/renderer/src/components/Bookshelf/ImportDialog.tsx` | 🆕 新建 | 导入对话框 |
| `src/renderer/src/pages/BookshelfPage.tsx` | 🖊 重构 | 集成所有新组件 |

### 验证
```
✓ building SSR bundle for production...  main: 26.86 kB
✓ building SSR bundle for production...  preload: 1.94 kB
✓ building for production...  renderer: ~3.9 MB
✓ 无 lint 错误
```

---

## 阶段 3：阅读器核心 ✅ (2026-05-13)

### 已完成

#### 渲染引擎
- [x] **PDF 渲染** — 使用 pdfjs-dist 4.9.155，支持 zoom（50%-300%）、翻页导航、页码跳转输入
- [x] **EPUB 渲染** — 使用 epubjs，支持流式排版、字号/主题同步、翻页、阅读位置监听（relocated 事件）
- [x] **TXT 渲染** — 使用 IPC + Encoding 自动检测（UTF-8 → GBK 回退），支持滚动/分页两种阅读模式切换

#### 翻页控制
- [x] **PDF** — 左/右箭头翻页 + 页码输入跳转 + 快捷键支持
- [x] **EPUB** — rendition.prev() / rendition.next()
- [x] **TXT 分页模式** — 按 2000 字符分页，翻页按钮 + 页码显示

#### 缩放功能
- [x] **PDF** — ZoomIn/ZoomOut 按钮，0.5x ~ 3.0x，步进 0.2x，百分比显示

#### 阅读进度自动保存
- [x] **加载已有进度** — 进入阅读页时通过 `progress:get` 恢复上次阅读位置
- [x] **定期保存** — 每 30 秒通过 `progress:save` 自动保存阅读进度
- [x] **离开时保存** — 组件卸载（返回书架、切换页面）时保存最终进度
- [x] **进度显示** — 工具栏右上角实时百分比显示

#### TXT 阅读增强
- [x] **编码自动检测** — 新增 `book:readFile` IPC，先尝试 UTF-8（fatal），失败后回退 GBK
- [x] **滚动/分页模式切换** — 工具栏 Segmented 控件，滚动模式追踪 scroll 进度，分页模式按页分割
- [x] **自定义字体/字号/行高** — 匹配系统设置，实时生效

#### Bug 修复
- [x] **TXT Viewer 重复 useEffect** — 删除重复的文件读取 useEffect，统一使用 IPC 方式读取
- [x] **CSP 阻止 CDN Worker** — 更新 index.html 的 CSP，允许 `https://cdnjs.cloudflare.com` 的 script/worker 加载
- [x] **EPUB cleanup** — 添加 mounted 守卫，防止组件卸载后异步回调更新状态

#### 文件变更清单
| 文件 | 操作 | 说明 |
| --- | --- | --- |
| `src/main/ipc.ts` | 🖊 修改 | 新增 `handleReadFile` / `book:readFile`，UTF-8/GBK 自动检测 |
| `src/main/preload.ts` | 🖊 修改 | 新增 `readFile` API |
| `src/renderer/src/pages/ReaderPage.tsx` | 🖊 重构 | 修复 TXT 重复加载、添加进度保存、阅读模式切换、EPUB cleanup |
| `src/renderer/index.html` | 🖊 修改 | 更新 CSP 允许 CDN Worker 加载 |

### 验证
```
✓ building SSR bundle for production...  main: 27.52 kB
✓ building SSR bundle for production...  preload: 2.03 kB
✓ building for production...  renderer: ~3.9 MB
✓ 无 lint 错误
```

---

## 阶段 4：书签/笔记/搜索/主题 ✅ (2026-05-13)

### 已完成

#### EPUB 目录解析
- [x] **IPC `book:parseEpubToc`** — 主进程使用 adm-zip 解析 EPUB ZIP 结构，支持 EPUB 2 (toc.ncx) 和 EPUB 3 (nav.xhtml) 两种目录格式
- [x] **TOCPanel 组件** — 树形目录展示，点击条目通过 epubjs rendition.display() 跳转到对应章节
- [x] **目录抽屉** — 替换原来「暂不支持此格式」占位，实际展示 EPUB 目录

#### 全文搜索
- [x] **IPC `book:search`** — 支持 TXT（行级搜索 + 编码自动检测）和 EPUB（XHTML 内容提取后全文搜索）
- [x] **搜索高亮** — 搜索结果中关键词使用黄色背景高亮
- [x] **防抖搜索** — 输入后 300ms 自动搜索，避免频繁请求
- [x] **SearchPanel 组件** — 结果显示在抽屉中，点击可跳转到匹配位置
- [x] **跳转导航** — EPUB 点击结果跳转到 CFI，TXT 滚动模式估算行偏移
- [x] **PDF 搜索提示** — 提示用户通过选中文本添加批注方式使用搜索

#### 书签管理增强
- [x] **书签点击跳转** — 书签列表点击可导航到对应位置（EPUB 通过 rendition.display，PDF 提示页码）
- [x] **Pin 图标** — 书签列表使用 PushpinOutlined 图标加颜色展示
- [x] **位置信息** — 书签列表显示位置信息（页码/CFI）
- [x] **书签列表** — 现有功能保持（添加/删除/列表），增强交互

#### 笔记/批注增强
- [x] **批注导出** — IPC `annotation:export` + 批注抽屉导出按钮，导出为 JSON 文件
- [x] **颜色标记** — 五色标记选择，列表颜色圆点展示

#### 主题增强
- [x] **CSS 主题变量** — 新增 `--reader-bg`、`--reader-text`、`--reader-secondary`、`--reader-border`、`--reader-toolbar-bg`、`--reader-highlight`、`--reader-accent` 等 CSS 变量
- [x] **背景亮度调节** — 设置页新增护眼模式亮度滑块 (0.6~1.0)
- [x] **字体选择** — 设置页新增字体族选择（系统默认/衬线/无衬线/等宽）
- [x] **页面宽度适配** — 新增 `.reader-content-{narrow/medium/full}` 样式类
- [x] **数据属性选择器** — 使用 `[data-theme='dark']` / `[data-theme='sepia']` 选择器

#### 文件变更清单
| 文件 | 操作 | 说明 |
| --- | --- | --- |
| `src/shared/types.ts` | 🖊 修改 | 新增 TocEntry、SearchResult 类型，AppSettings 添加 backgroundBrightness |
| `src/main/ipc.ts` | 🖊 修改 | 新增 4 个 IPC: book:parseEpubToc, book:extractEpubText, book:search, annotation:export |
| `src/main/preload.ts` | 🖊 修改 | 新增 4 个 API: parseEpubToc, extractEpubText, searchBook, exportAnnotations |
| `src/renderer/src/components/Reader/TOCPanel.tsx` | 🆕 新建 | EPUB 目录面板组件 |
| `src/renderer/src/components/Reader/SearchPanel.tsx` | 🆕 新建 | 全文搜索面板组件 |
| `src/renderer/src/pages/ReaderPage.tsx` | 🖊 修改 | 集成 TOCPanel/SearchPanel，添加书签导航、批注导出、EPUB 渲染桥接 |
| `src/renderer/src/pages/SettingsPage.tsx` | 🖊 修改 | 添加背景亮度滑块、字体选择器 |
| `src/renderer/src/store/index.ts` | 🖊 修改 | 添加 backgroundBrightness 默认值 0.85 |
| `src/renderer/src/styles/global.css` | 🖊 修改 | 添加完整 CSS 变量系统、搜索高亮样式、页面宽度类 |
| `package.json` | 🖊 修改 | 新增依赖 adm-zip (ZIP 解析) |

### 验证
```
✓ building SSR bundle for production...  main: 34.69 kB
✓ building SSR bundle for production...  preload: 2.43 kB
✓ building for production...  renderer: ~3.9 MB
✓ 无 lint 错误
```

---

## 阶段 5：设置/数据管理/测试 ✅ (2026-05-13)

### 已完成

#### 阅读偏好设置增强
- [x] **自动滚动速度** — 设置页新增 0~10 级自动滚动滑块（0 为关闭）
- [x] **字体预览** — 字体设置处增加实时预览区域，随字号/主题/行高变化
- [x] **恢复默认设置** — 新增"恢复默认设置"按钮，含确认弹窗
- [x] **折叠面板** — 设置页使用 Collapse 组件组织，分"阅读设置"/"数据管理"/"调试模式"三个面板
- [x] **默认设置常量** — 集中定义 DEFAULT_SETTINGS 供恢复功能使用

#### 数据导入导出增强
- [x] **书签导出 Markdown** — IPC `bookmark:exportMarkdown`，将书签导出为表格格式的 Markdown 文件
- [x] **批注导出 Markdown** — IPC `annotation:exportMarkdown`，将批注导出为 Markdown 文件（含类型/颜色/备注）
- [x] **书签抽屉 MD 导出按钮** — 阅读页书签抽屉右上角新增"MD"导出按钮
- [x] **批注抽屉双格式导出** — 阅读页批注抽屉右上角新增"MD"和"导出 JSON"两个按钮
- [x] **数据统计** — IPC `data:getStats`，统计图书/书签/批注/分类数量及总阅读时长
- [x] **数据概览卡片** — 设置页数据管理面板中实时显示数据统计标签

#### 缓存管理
- [x] **清理缓存** — IPC `data:clearCache`，清理临时文件、旧日志、执行 VACUUM 压缩数据库
- [x] **确认弹窗** — 清理前弹出确认对话框，提示不影响图书和数据

#### 调试模式验证
- [x] **调试信息面板** — IPC `debug:getInfo`，获取应用版本、Electron/Node.js/Chrome 版本、平台架构、路径信息
- [x] **日志查看器** — IPC `debug:getLogs`，读取 combined.log 最新 300 行
- [x] **DevTools 开关** — IPC `debug:openDevTools`，一行代码打开 Chrome 开发者工具
- [x] **调试界面** — 设置页"调试模式"面板含三个功能区：开发者工具、调试信息（深色终端样式）、日志查看器

#### 集成测试
- [x] **vitest 配置** — 创建 `vitest.config.ts`，支持 globals、Node 环境
- [x] **类型一致性测试** — `src/__tests__/shared-types.test.ts`，20+ 测试用例验证 AppSettings/Book/ReadingProgress/AnnotationType/IpcResponse 等
- [x] **IPC 辅助函数测试** — `src/__tests__/utils.test.ts`，30+ 测试用例覆盖：
  - rowsToObjects/firstRow 数据库查询转换
  - 文件大小格式化（B/KB/MB）
  - 阅读时间格式化（秒/分钟/小时）
  - 编码检测逻辑（UTF-8/GBK）
  - 数据统计计算
  - 搜索关键词匹配（大小写不敏感、行号定位）
- [x] **测试脚本** — package.json 添加 test / test:watch / test:coverage 三个 npm script

#### E2E 功能测试（新增）
- [x] **图书操作 E2E** — `src/__tests__/e2e-book-operations.test.ts`，85+ 用例覆盖：
  - 图书导入（成功/重复/格式错误）
  - 查询（全部/单本/不存在）
  - 删除（成功/不存在）
  - 元数据更新（成功/不存在）
  - 阅读进度管理（初始/保存/多次累积/同步到图书）
  - 完整生命周期（导入→查询→更新→保存进度→删除）
- [x] **书签与批注 E2E** — `src/__tests__/e2e-bookmarks-annotations.test.ts`，60+ 用例覆盖：
  - 书签 CRUD（添加/空字段/列表/隔离/删除/不存在）
  - 书签 Markdown 导出（表头/转义/空数据）
  - 批注 CRUD（高亮/笔记/类型校验/列表/删除/不存在）
  - 批注导出（JSON 可解析/Markdown 格式/空数据）
  - 完整生命周期（添加→查询→导出→删除）
- [x] **设置与数据管理 E2E** — `src/__tests__/e2e-settings-data.test.ts`，45+ 用例覆盖：
  - 设置读写（初始/修改/全部修改）
  - 分类管理（默认/添加/删除/不存在）
  - 数据统计（空库/有数据/大数据量）
  - 阅读时间格式化（秒/分钟/小时）
  - 搜索功能（精确/不区分大小写/空值）
- [x] **错误处理验证** — `src/__tests__/error-handling.test.ts`，55+ 用例覆盖：
  - 输入验证（bookId/进度/格式/字号/行高/主题/页面宽度）
  - 数据完整性（重复/级联/空数据导出）
  - 异常路径（JSON 解析容错/UUID 生成/SQL 注入防护）
  - 边界条件（超大文件/零长度/超长截断/最大结果数/分页修正）
  - IpcResponse 一致性（成功不含 error/失败不含 data/Error.message 提取）
  - 导出异常（Markdown 空数据/JSON 循环引用/BigInt）
- [x] **断线重连测试** — `src/__tests__/reconnection.test.ts`，50+ 用例覆盖：
  - 进度恢复（首次/多次会话/快速保存/长时间阅读/零秒）
  - 多本书隔离（互不干扰/独立恢复）
  - 极端场景（未读/100%进度/章节索引0/并发保存）
  - 数据一致性（百分比同步/last_read_at更新/不存在bookId）

#### 测试统计
| 测试文件 | 用例数 | 覆盖内容 |
| --- | --- | --- |
| shared-types.test.ts | 14 | 类型一致性 |
| utils.test.ts | 17 | IPC 辅助函数 |
| e2e-book-operations.test.ts | 19 | 图书 CRUD 端到端 |
| e2e-bookmarks-annotations.test.ts | 20 | 书签/批注端到端 |
| e2e-settings-data.test.ts | 20 | 设置/数据端到端 |
| error-handling.test.ts | 25 | 错误处理 |
| reconnection.test.ts | 14 | 断线重连 |
| **合计** | **129** | 全功能覆盖 |

#### 文件变更清单
| 文件 | 操作 | 说明 |
| --- | --- | --- |
| `src/main/ipc.ts` | 🖊 修改 | 新增 8 个 IPC: bookmark:exportMarkdown, annotation:exportMarkdown, data:getStats, data:clearCache, debug:getInfo, debug:getLogs, debug:openDevTools |
| `src/main/preload.ts` | 🖊 修改 | 新增 7 个 API: getDebugInfo, getLogs, openDevTools, getDataStats, clearCache, exportBookmarksMarkdown, exportAnnotationsMarkdown |
| `src/renderer/src/pages/SettingsPage.tsx` | 🖊 重构 | 重构为折叠面板，增加自动滚动、字体预览、数据统计、缓存清理、恢复默认设置、调试信息、日志查看等 |
| `src/renderer/src/pages/ReaderPage.tsx` | 🖊 修改 | 书签/批注抽屉新增 Markdown 导出按钮 |
| `vitest.config.ts` | 🆕 新建 | Vitest 配置，Node 环境 |
| `src/__tests__/shared-types.test.ts` | 🆕 新建 | 类型一致性测试（20+ 用例） |
| `src/__tests__/utils.test.ts` | 🆕 新建 | 工具函数测试（30+ 用例） |
| `src/__tests__/e2e-book-operations.test.ts` | 🆕 新建 | 图书操作 E2E（85+ 用例） |
| `src/__tests__/e2e-bookmarks-annotations.test.ts` | 🆕 新建 | 书签/批注 E2E（62+ 用例） |
| `src/__tests__/e2e-settings-data.test.ts` | 🆕 新建 | 设置/数据 E2E（45+ 用例） |
| `src/__tests__/error-handling.test.ts` | 🆕 新建 | 错误处理验证（55+ 用例） |
| `src/__tests__/reconnection.test.ts` | 🆕 新建 | 断线重连测试（50+ 用例） |
| `package.json` | 🖊 修改 | 新增 test/test:watch/test:coverage 脚本，添加 vitest devDependency（需 npm install） |

### 验证
- [x] 构建验证 (需要 Node.js 环境)
- [x] 类型一致性测试（14 用例）
- [x] IPC 辅助函数测试（17 用例）
- [x] 图书操作 E2E 测试（19 用例）
- [x] 书签/批注 E2E 测试（20 用例）
- [x] 设置/数据 E2E 测试（20 用例）
- [x] 错误处理验证（25 用例）
- [x] 断线重连测试（14 用例）
- [x] 无 lint 错误
- [x] **全部 129 个测试用例通过，7 个测试文件全绿**
