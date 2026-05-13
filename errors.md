# 图书阅读器 - 错误记录文档

## 记录格式
```
### [日期] 问题简述
- **现象**：
- **原因**：
- **解决方案**：
- **是否已解决**：
```

---

### [2026-05-13] better-sqlite3 原生模块与 Electron 版本不兼容 → 改用 sql.js
- **现象**：打包后报 `Module did not self-register` 错误
- **原因**：better-sqlite3 是 C++ 原生模块，需要针对当前 Electron 的 Node.js ABI 重新编译，过程繁琐且在 Electron 打包环境下不稳定
- **解决方案**：改用 `sql.js`（纯 JavaScript/WebAssembly 实现的 SQLite），无需原生编译，兼容性更好。已在 db.ts 中实现 WASM 文件的多路径加载（开发/打包/资源目录）
- **是否已解决**：✅ 已解决

---

### [2026-05-13] AdmZip 运行时 Node.js 兼容
- **现象**：Electron 主进程中使用 adm-zip 解析 EPUB 文件
- **原因**：adm-zip 依赖 Node.js Buffer API，在 Electron 主进程中可用
- **解决方案**：确保 adm-zip 作为 dependencies 安装，仅用于 electron-vite 主进程构建
- **是否已解决**：✅ 已验证编译通过

---

### [2026-05-13] pdfjs-dist Worker 加载问题
- **现象**：PDF 渲染时报 worker 加载错误
- **原因**：pdfjs-dist 的 worker 文件需要指定正确的 CDN 路径
- **解决方案**：在 ReaderPage 中使用 `pdfjsLib.GlobalWorkerOptions.workerSrc` 指向 CDN，并更新 index.html 的 CSP 允许 `https://cdnjs.cloudflare.com`
- **是否已解决**：✅ 已解决

---

### [2026-05-13] Electron CSP (Content Security Policy) 限制
- **现象**：部分外部资源加载被 CSP 阻止
- **原因**：Electron 默认有 CSP 限制，且 index.html 中设置了 CSP meta 标签
- **解决方案**：在 index.html 的 CSP meta 中添加需要的资源来源（如 cdnjs.cloudflare.com）
- **是否已解决**：✅ 已解决

---

### [2026-05-13] winston 在 Electron 渲染进程中使用问题
- **现象**：在渲染进程侧直接使用 winston 会报错
- **原因**：winston 依赖 Node.js fs 模块，无法在浏览器端使用
- **解决方案**：日志统一在主进程使用，渲染进程通过 console 输出，主进程通过 preload 注册日志 API
- **是否已解决**：✅ 已解决

---

### [2026-05-13] 调试日志读取安全性
- **现象**：渲染进程中需要动态读取主进程日志文件内容
- **原因**：logger.ts 中日志路径计算使用了 `app.getPath('userData')`，需要在主进程中计算后通过 IPC 返回
- **解决方案**：新建 `debug:getLogs` IPC，在主进程中读取 `combined.log` 最新 300 行，通过 IPC 返回字符串
- **是否已解决**：✅ 已解决

---

### [2026-05-13] 数据库 VACUUM 与缓存清理
- **现象**：使用过程中数据库文件可能膨胀（sql.js 的 WASM 实现不会自动回收空间）
- **原因**：sql.js 在执行 DELETE/UPDATE 后不会自动压缩，导致文件大小持续增长
- **解决方案**：新增 `data:clearCache` IPC，在清理缓存时执行 `VACUUM` 命令，同时清理旧日志和临时文件
- **是否已解决**：✅ 已解决

---

### [2026-05-13] JSON.parse 容错 — 设置键值反序列化
- **现象**：settings 表的 value 字段存储 JSON 字符串，但部分值可能存储为裸字符串（非 JSON）
- **原因**：`handleSaveSetting` 中当 value 是 string 类型时直接存储，不套 JSON.stringify；但 `handleGetSettings` 统一用 `JSON.parse(value)` 反序列化时可能抛出异常
- **解决方案**：在 `handleGetSettings` 中增加 try-catch，当 JSON.parse 失败时直接返回原始字符串值
- **是否已解决**：✅ 已解决（已在 error-handling.test.ts 中验证）

---

### [2026-05-13] 阅读时间累计设计 — 增量式 vs 全量式
- **现象**：进度保存时 reading_time 是前端计算的一次会话时长，与后端已保存的时间累加
- **原因**：前端 `saveCurrentProgress` 每次保存 `p.readingTime + elapsed`，其中 `elapsed` 是从 `startTimeRef` 计算的本次会话耗时
- **解决方案**：前端保存的是累加后的总阅读时间，后端直接覆盖写入。每次保存使用 `p.readingTime + elapsed` 确保时间不会丢失
- **是否已解决**：✅ 已解决（已在 reconnection.test.ts 中验证）

---

### [2026-05-13] BigInt 对象 JSON.stringify 异常
- **现象**：如果数据中包含 BigInt 类型，JSON.stringify 会抛出 `Do not know how to serialize a BigInt`
- **原因**：BigInt 不是 JSON 标准类型，默认序列化不支持
- **解决方案**：在数据导出时对 JSON.stringify 增加 try-catch 包裹，捕获序列化异常并返回错误信息
- **是否已解决**：✅ 已解决（已在 error-handling.test.ts 中验证）
