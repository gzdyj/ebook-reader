import React, { useEffect, useState, useRef, useCallback, useMemo } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { Button, Slider, Spin, message, Tooltip, Dropdown, Drawer, List, Tag, Empty, Input, Space, Typography, Select, Modal, Form, ColorPicker, Segmented } from 'antd'
import {
  ArrowLeftOutlined,
  ArrowRightOutlined,
  ZoomInOutlined,
  ZoomOutOutlined,
  BookOutlined,
  PushpinOutlined,
  EditOutlined,
  HighlightOutlined,
  BgColorsOutlined,
  FontSizeOutlined,
  SearchOutlined,
  SunOutlined,
  MoonOutlined,
  ColumnWidthOutlined,
  MenuOutlined,
  DeleteOutlined,
  StarOutlined,
  FileTextOutlined,
  ReadOutlined,
  ScissorOutlined,
  ExportOutlined
} from '@ant-design/icons'
import { useBookStore, useBookmarkStore, useAnnotationStore, useSettingsStore } from '../store'
import type { Book, Bookmark, Annotation, AnnotationType, ReadingProgress, SearchResult } from '../../../shared/types'
import TOCPanel from '../components/Reader/TOCPanel'
import SearchPanel from '../components/Reader/SearchPanel'

const { Text, Title } = Typography
const { TextArea } = Input

// ============ 阅读模式 ============
type ReadingMode = 'paginated' | 'scroll'

// ============ PDF 渲染组件 ============
const PdfViewer: React.FC<{
  filePath: string
  bookId: string
  onSelectText?: (text: string, location: string) => void
  onPageChange?: (page: number, total: number) => void
}> = ({ filePath, bookId, onSelectText, onPageChange }) => {
  const canvasRef = useRef<HTMLDivElement>(null)
  const [pdfDoc, setPdfDoc] = useState<any>(null)
  const [numPages, setNumPages] = useState(0)
  const [currentPage, setCurrentPage] = useState(1)
  const [scale, setScale] = useState(1.2)
  const [loading, setLoading] = useState(true)
  const [pageInput, setPageInput] = useState('1')

  const loadPdf = async () => {
    try {
      setLoading(true)
      const pdfjsLib = await import('pdfjs-dist')
      pdfjsLib.GlobalWorkerOptions.workerSrc = `https://cdnjs.cloudflare.com/ajax/libs/pdf.js/4.9.155/pdf.worker.min.mjs`

      const loadingTask = pdfjsLib.getDocument(filePath)
      const pdf = await loadingTask.promise
      setPdfDoc(pdf)
      setNumPages(pdf.numPages)
      setLoading(false)
      renderPage(pdf, currentPage, scale)
    } catch (e: any) {
      message.error('PDF 加载失败: ' + e.message)
      setLoading(false)
    }
  }

  useEffect(() => {
    loadPdf()
  }, [filePath])

  const renderPage = useCallback(async (pdf: any, pageNum: number, s: number) => {
    if (!pdf || !canvasRef.current) return
    try {
      const page = await pdf.getPage(pageNum)
      const viewport = page.getViewport({ scale: s })

      const canvas = document.createElement('canvas')
      canvas.height = viewport.height
      canvas.width = viewport.width
      canvas.style.marginBottom = '10px'
      canvas.style.boxShadow = '0 2px 8px rgba(0,0,0,0.15)'

      const ctx = canvas.getContext('2d')!
      const renderContext = { canvasContext: ctx, viewport }
      await page.render(renderContext).promise

      canvasRef.current.innerHTML = ''
      canvasRef.current.appendChild(canvas)

      canvas.addEventListener('mouseup', () => {
        const selection = window.getSelection()
        if (selection && selection.toString().trim()) {
          onSelectText?.(selection.toString(), `page=${pageNum}`)
        }
      })
    } catch (e) {
      console.error('渲染页面失败:', e)
    }
  }, [onSelectText])

  useEffect(() => {
    if (pdfDoc) renderPage(pdfDoc, currentPage, scale)
  }, [currentPage, scale, pdfDoc, renderPage])

  const changePage = (page: number) => {
    const p = Math.max(1, Math.min(numPages, page))
    setCurrentPage(p)
    setPageInput(String(p))
    onPageChange?.(p, numPages)
  }

  const handlePageJump = () => {
    const p = parseInt(pageInput)
    if (p >= 1 && p <= numPages) changePage(p)
  }

  return (
    <div className="pdf-viewer">
      <div style={{
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        gap: 16, padding: '8px 16px', borderBottom: '1px solid #f0f0f0'
      }}>
        <Tooltip title="缩小">
          <Button icon={<ZoomOutOutlined />} onClick={() => setScale(s => Math.max(0.5, s - 0.2))} />
        </Tooltip>
        <Text>{Math.round(scale * 100)}%</Text>
        <Tooltip title="放大">
          <Button icon={<ZoomInOutlined />} onClick={() => setScale(s => Math.min(3, s + 0.2))} />
        </Tooltip>
        <div style={{ borderLeft: '1px solid #d9d9d9', height: 24, margin: '0 8px' }} />
        <Tooltip title="上一页">
          <Button icon={<ArrowLeftOutlined />} onClick={() => changePage(currentPage - 1)} disabled={currentPage <= 1} />
        </Tooltip>
        <Space size={4}>
          <Input
            style={{ width: 50, textAlign: 'center' }}
            value={pageInput}
            onChange={e => setPageInput(e.target.value)}
            onPressEnter={handlePageJump}
          />
          <Text>/ {numPages}</Text>
        </Space>
        <Tooltip title="下一页">
          <Button icon={<ArrowRightOutlined />} onClick={() => changePage(currentPage + 1)} disabled={currentPage >= numPages} />
        </Tooltip>
      </div>
      <div className="pdf-canvas-container" ref={canvasRef}>
        {loading && <Spin size="large" style={{ marginTop: 80 }} />}
      </div>
    </div>
  )
}

// ============ TXT 渲染组件 ============
const TxtViewer: React.FC<{
  filePath: string
  fontSize: number
  lineHeight: number
  theme: string
  readingMode: ReadingMode
  onProgressChange?: (offset: number, total: number) => void
  onSelectText?: (text: string, location: string) => void
}> = ({ filePath, fontSize, lineHeight, theme, readingMode, onProgressChange, onSelectText }) => {
  const [content, setContent] = useState('')
  const [loading, setLoading] = useState(true)
  const [pageSize] = useState(2000) // 每页字符数（分页模式用）
  const [currentPage, setCurrentPage] = useState(1)
  const contentRef = useRef<HTMLDivElement>(null)
  const scrollTimerRef = useRef<number>()

  useEffect(() => {
    const loadTxt = async () => {
      try {
        setLoading(true)
        const res = await window.electronAPI.readFile(filePath)
        if (res.success && res.data) {
          setContent(res.data)
        } else {
          message.error('TXT 文件读取失败: ' + (res.error || '未知错误'))
        }
      } catch {
        message.error('TXT 文件读取失败')
      }
      setLoading(false)
    }
    loadTxt()
  }, [filePath])

  // 跟踪滚动进度
  const handleScroll = useCallback(() => {
    if (readingMode !== 'scroll') return
    const el = contentRef.current
    if (!el || !onProgressChange) return
    const scrollTop = el.scrollTop
    const scrollHeight = el.scrollHeight - el.clientHeight
    if (scrollHeight > 0) {
      const percentage = Math.round((scrollTop / scrollHeight) * 100)
      onProgressChange(scrollTop, scrollHeight + el.clientHeight)
    }
  }, [readingMode, onProgressChange])

  // 滚动节流
  useEffect(() => {
    if (readingMode !== 'scroll') return
    const el = contentRef.current
    if (!el) return
    const onScroll = () => {
      if (scrollTimerRef.current) clearTimeout(scrollTimerRef.current)
      scrollTimerRef.current = window.setTimeout(handleScroll, 200)
    }
    el.addEventListener('scroll', onScroll)
    return () => {
      el.removeEventListener('scroll', onScroll)
      if (scrollTimerRef.current) clearTimeout(scrollTimerRef.current)
    }
  }, [readingMode, handleScroll])

  // 文本选择
  const handleTxtMouseUp = useCallback(() => {
    const sel = window.getSelection()
    if (sel && sel.toString().trim()) {
      const offset = readingMode === 'paginated'
        ? ((currentPage - 1) * pageSize + sel.anchorOffset)
        : Math.round(
            (contentRef.current?.scrollTop || 0) /
            ((contentRef.current?.scrollHeight || 1) - (contentRef.current?.clientHeight || 0)) *
            content.length
          )
      onSelectText?.(sel.toString(), `offset=${offset}`)
    }
  }, [readingMode, currentPage, pageSize, content.length, onSelectText])

  // 分页模式计算
  const totalPages = Math.max(1, Math.ceil(content.length / pageSize))
  const paginatedContent = readingMode === 'paginated'
    ? content.slice((currentPage - 1) * pageSize, currentPage * pageSize)
    : content

  const changePage = (delta: number) => {
    const p = Math.max(1, Math.min(totalPages, currentPage + delta))
    setCurrentPage(p)
    onProgressChange?.(p, totalPages)
  }

  if (loading) return <div style={{ textAlign: 'center', padding: 80 }}><Spin size="large" /></div>

  const bgColor = theme === 'dark' ? '#1e1e1e' : theme === 'sepia' ? '#fbf0d9' : '#fff'
  const textColor = theme === 'dark' ? '#e0e0e0' : theme === 'sepia' ? '#5b4636' : '#333'

  return (
    <div className="txt-viewer">
      {readingMode === 'paginated' && (
        <div style={{
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          gap: 16, padding: '8px 16px', borderBottom: '1px solid rgba(0,0,0,0.06)'
        }}>
          <Tooltip title="上一页">
            <Button icon={<ArrowLeftOutlined />} onClick={() => changePage(-1)} disabled={currentPage <= 1} />
          </Tooltip>
          <Text>{currentPage} / {totalPages}</Text>
          <Tooltip title="下一页">
            <Button icon={<ArrowRightOutlined />} onClick={() => changePage(1)} disabled={currentPage >= totalPages} />
          </Tooltip>
        </div>
      )}
      <div
        ref={contentRef}
        className="txt-content"
        onScroll={readingMode === 'scroll' ? handleScroll : undefined}
        onMouseUp={handleTxtMouseUp}
        style={{
          fontSize,
          lineHeight,
          color: textColor,
          background: bgColor,
          overflowY: readingMode === 'scroll' ? 'auto' : 'hidden'
        }}
      >
        {paginatedContent}
      </div>
    </div>
  )
}

// ============ EPUB 渲染组件 ============
const EpubViewer: React.FC<{
  filePath: string
  fontSize: number
  theme: string
  onLocationChange?: (cfi: string, percentage: number) => void
  onRenditionChange?: (rendition: any) => void
  onSelectText?: (text: string, location: string) => void
}> = ({ filePath, fontSize, theme, onLocationChange, onRenditionChange, onSelectText }) => {
  const viewerRef = useRef<HTMLDivElement>(null)
  const [loading, setLoading] = useState(true)
  const [book, setBook] = useState<any>(null)
  const [rendition, setRendition] = useState<any>(null)
  const [locationInfo, setLocationInfo] = useState({ cfi: '', percentage: 0 })
  const selHandlerRef = useRef<((e: MouseEvent) => void) | null>(null)
  // 用 ref 保持 onLocationChange 最新引用，避免闭包过期
  const locChangeRef = useRef(onLocationChange)
  locChangeRef.current = onLocationChange

  useEffect(() => {
    let mounted = true
    const loadEpub = async () => {
      try {
        const ePub = (await import('epubjs')).default
        const b = ePub(filePath)
        if (!mounted) return
        setBook(b)

        // ★ 关键：必须先生成 locations 才能让 epubjs 计算 percentage
        await b.ready
        await b.locations.generate(800)

        const r = b.renderTo('epub-viewer-area', {
          width: '100%',
          height: '100%',
          spread: 'none',
          flow: 'paginated',
          fontSize: fontSize + 'px'
        })
        if (!mounted) { r.destroy(); return }
        setRendition(r)
        onRenditionChange?.(r)

        const display = await r.display()
        if (!mounted) return
        const cfi = display?.start?.cfi || ''
        // epubjs 的 percentage 是 0-1 小数，乘以 100 转为 0-100
        const rawPct = display?.start?.percentage || 0
        const percentage = Math.round(rawPct * 100)
        setLocationInfo({ cfi, percentage })
        locChangeRef.current?.(cfi, percentage)
        setLoading(false)

        // 翻页时更新位置信息
        const updateLocation = (loc: any) => {
          if (!loc?.start) return
          const raw = loc.start.percentage || 0
          const info = { cfi: loc.start.cfi || '', percentage: Math.round(raw * 100) }
          setLocationInfo(info)
          locChangeRef.current?.(info.cfi, info.percentage)
        }
        r.on('relocated', updateLocation)

        // 给 iframe 内容添加文本选择监听（延迟等待 iframe 渲染）
        setTimeout(() => {
          const iframe = viewerRef.current?.querySelector('iframe')
          if (iframe?.contentDocument) {
            const handler = (e: MouseEvent) => {
              const sel = iframe.contentDocument!.getSelection()
              if (sel && sel.toString().trim()) {
                onSelectText?.(sel.toString(), locationInfo.cfi || `epub-${Math.round(locationInfo.percentage)}`)
              }
            }
            selHandlerRef.current = handler
            iframe.contentDocument.addEventListener('mouseup', handler)
          }
        }, 500)
      } catch (e: any) {
        if (mounted) {
          message.error('EPUB 加载失败: ' + e.message)
          setLoading(false)
        }
      }
    }
    loadEpub()

    return () => {
      mounted = false
      // 清理选择监听器
      if (selHandlerRef.current) {
        const iframe = viewerRef.current?.querySelector('iframe')
        if (iframe?.contentDocument) {
          iframe.contentDocument.removeEventListener('mouseup', selHandlerRef.current)
        }
      }
      if (rendition) rendition.destroy()
      if (book) book.destroy?.()
    }
  }, [filePath])

  // 更新字号
  useEffect(() => {
    if (rendition) {
      rendition.themes?.fontSize(`${fontSize}px`)
    }
  }, [fontSize, rendition])

  // 更新主题
  useEffect(() => {
    if (rendition) {
      if (theme === 'dark') {
        rendition.themes?.register('dark', {
          body: { background: '#1e1e1e', color: '#e0e0e0' }
        })
        rendition.themes?.select('dark')
      } else if (theme === 'sepia') {
        rendition.themes?.register('sepia', {
          body: { background: '#fbf0d9', color: '#5b4636' }
        })
        rendition.themes?.select('sepia')
      } else {
        rendition.themes?.select('default')
      }
    }
  }, [theme, rendition])

  const goToPrev = async () => { await rendition?.prev() }
  const goToNext = async () => { await rendition?.next() }

  return (
    <div className="epub-viewer">
      <div style={{
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        gap: 16, padding: '8px 16px', borderBottom: '1px solid rgba(0,0,0,0.06)'
      }}>
        <Tooltip title="上一页">
          <Button icon={<ArrowLeftOutlined />} onClick={goToPrev} />
        </Tooltip>
        <Text>{Math.round(locationInfo.percentage)}%</Text>
        <Tooltip title="下一页">
          <Button icon={<ArrowRightOutlined />} onClick={goToNext} />
        </Tooltip>
      </div>
      <div id="epub-viewer-area" ref={viewerRef} style={{ flex: 1, overflow: 'hidden' }}>
        {loading && <div style={{ textAlign: 'center', padding: 80 }}><Spin size="large" /></div>}
      </div>
    </div>
  )
}

// ============ 简易 Badge 组件 ============
const Badge: React.FC<{ count: number; children: React.ReactNode }> = ({ count, children }) => {
  return (
    <div style={{ position: 'relative', display: 'inline-block' }}>
      {children}
      {count > 0 && (
        <span style={{
          position: 'absolute', top: -4, right: -4,
          background: '#ff4d4f', color: '#fff', borderRadius: 8,
          fontSize: 10, padding: '0 4px', lineHeight: '16px',
          minWidth: 16, textAlign: 'center'
        }}>
          {count > 99 ? '99+' : count}
        </span>
      )}
    </div>
  )
}

// ============ 阅读器主页面 ============

const ReaderPage: React.FC = () => {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const { currentBook, setCurrentBook, fetchBooks } = useBookStore()
  const { bookmarks, fetchBookmarks, addBookmark, removeBookmark } = useBookmarkStore()
  const { annotations, fetchAnnotations, addAnnotation, removeAnnotation } = useAnnotationStore()
  const { settings, updateSettings, saveSetting } = useSettingsStore()
  const [filePath, setFilePath] = useState<string>('')
  const [loading, setLoading] = useState(true)
  const [bookmarkDrawer, setBookmarkDrawer] = useState(false)
  const [annotationDrawer, setAnnotationDrawer] = useState(false)
  const [tocDrawer, setTocDrawer] = useState(false)
  const [searchDrawer, setSearchDrawer] = useState(false)
  const [showAnnotateModal, setShowAnnotateModal] = useState(false)
  const [selectedText, setSelectedText] = useState('')
  const [selectedLocation, setSelectedLocation] = useState('')
  const [annotateContent, setAnnotateContent] = useState('')
  const [annotateColor, setAnnotateColor] = useState('#ffd666')

  // 阅读模式（TXT 使用）
  const [readingMode, setReadingMode] = useState<ReadingMode>('scroll')
  // EPUB 渲染实例（供目录/搜索跳转用）
  const [epubRendition, setEpubRendition] = useState<any>(null)
  // 阅读进度跟踪 — 用 state 确保 UI 刷新
  const [displayPercentage, setDisplayPercentage] = useState(0)
  const [displayPageInfo, setDisplayPageInfo] = useState('')
  const progressRef = useRef({ page: 0, total: 1, percentage: 0, readingTime: 0 })
  const progressTimerRef = useRef<number>()
  const startTimeRef = useRef<number>(Date.now())

  useEffect(() => {
    if (id) {
      loadBook(id)
      fetchBookmarks(id)
      fetchAnnotations(id)
    }
    return () => {
      // 离开页面时保存进度
      saveCurrentProgress()
      if (progressTimerRef.current) clearInterval(progressTimerRef.current)
    }
  }, [id])

  const loadBook = async (bookId: string) => {
    try {
      setLoading(true)
      const res = await window.electronAPI.getBook(bookId)
      if (res.success && res.data) {
        setCurrentBook(res.data)
        const pathRes = await window.electronAPI.getBookFilePath(bookId)
        if (pathRes.success && pathRes.data) {
          setFilePath(pathRes.data)
        }
        // 加载已有进度
        const progRes = await window.electronAPI.getProgress(bookId)
        if (progRes.success && progRes.data) {
          let savedPct = progRes.data.progress || 0
          // 兼容旧数据：epubjs 保存的可能是 0-1 小数，若 <=1 则转为 0-100
          if (savedPct <= 1) {
            savedPct = Math.round(savedPct * 100)
          } else {
            savedPct = Math.round(savedPct)
          }
          progressRef.current = {
            page: progRes.data.position?.chapterIndex || 0,
            total: 1,
            percentage: savedPct,
            readingTime: progRes.data.readingTime || 0
          }
          setDisplayPercentage(Math.round(savedPct))
        }
      }
      setLoading(false)
      // 启动自动保存（每 30 秒）
      startTimeRef.current = Date.now()
      progressTimerRef.current = window.setInterval(() => {
        saveCurrentProgress()
      }, 30000)
    } catch (e) {
      message.error('无法打开图书')
      setLoading(false)
    }
  }

  const saveCurrentProgress = async () => {
    if (!currentBook || !id) return
    const elapsed = Math.floor((Date.now() - startTimeRef.current) / 1000)
    const p = progressRef.current
    const progressData: ReadingProgress = {
      id: '',
      bookId: id,
      position: {
        chapterIndex: p.page,
        chapterTitle: '',
        offset: String(p.page),
        percentage: p.percentage
      },
      progress: p.percentage,
      readingTime: p.readingTime + elapsed,
      updatedAt: new Date().toISOString()
    }
    await window.electronAPI.saveProgress(id, progressData)
    startTimeRef.current = Date.now()
  }

  const handlePageChange = (page: number, total: number) => {
    progressRef.current.page = page
    progressRef.current.total = total
    const pct = total > 0 ? Math.round((page / total) * 100) : 0
    progressRef.current.percentage = pct
    setDisplayPercentage(pct)
    setDisplayPageInfo(`${page} / ${total}`)
  }

  const handleProgressChange = (value: number, total: number) => {
    progressRef.current.percentage = value
    setDisplayPercentage(value)
  }

  const handleBack = () => {
    navigate('/')
  }

  const handleSelectText = (text: string, location: string) => {
    setSelectedText(text)
    setSelectedLocation(location)
    setAnnotateContent('')
    setAnnotateColor('#ffd666')
    setShowAnnotateModal(true)
  }

  const handleAddBookmark = async () => {
    if (!currentBook) return
    const success = await addBookmark({
      bookId: currentBook.id,
      chapterIndex: 0,
      chapterTitle: '',
      location: selectedLocation || '',
      text: selectedText.substring(0, 100) || currentBook.title,
      color: '#ffd666'
    })
    if (success) message.success('书签已添加')
  }

  const handleSaveAnnotation = async () => {
    if (!currentBook) return
    const success = await addAnnotation({
      bookId: currentBook.id,
      type: 'highlight',
      chapterIndex: 0,
      chapterTitle: '',
      selectedText,
      location: selectedLocation,
      content: annotateContent,
      color: annotateColor
    })
    if (success) {
      message.success('批注已添加')
      setShowAnnotateModal(false)
    }
  }

  const toggleTheme = () => {
    const themes: Array<'light' | 'dark' | 'sepia'> = ['light', 'dark', 'sepia']
    const idx = themes.indexOf(settings.theme)
    const next = themes[(idx + 1) % themes.length]
    updateSettings({ theme: next })
    saveSetting('theme', next)
  }

  const adjustFontSize = (delta: number) => {
    const newSize = Math.max(12, Math.min(36, settings.fontSize + delta))
    updateSettings({ fontSize: newSize })
    saveSetting('fontSize', newSize)
  }

  // EPUB 目录跳转
  const handleTocNavigate = (href: string) => {
    if (epubRendition && href) {
      epubRendition.display(href)
      setTocDrawer(false)
    }
  }

  // 全文搜索跳转
  const handleSearchNavigate = (result: SearchResult) => {
    if (currentBook?.format === 'epub' && epubRendition && result.cfi) {
      epubRendition.display(result.cfi)
    } else if (currentBook?.format === 'txt') {
      // TXT 中跳转到对应的行
      if (readingMode === 'scroll') {
        const el = document.querySelector('.txt-content')
        if (el) {
          // 估算偏移百分比
          const totalLines = (document.querySelector('.txt-content')?.scrollHeight || 1) / (settings.fontSize * settings.lineHeight)
          const targetPercent = result.offset / totalLines
          el.scrollTop = targetPercent * (el.scrollHeight - el.clientHeight)
        }
      }
    }
    setSearchDrawer(false)
  }

  // 书签点击导航
  const handleBookmarkClick = (bm: Bookmark) => {
    if (!currentBook) return
    if (currentBook.format === 'epub' && epubRendition && bm.location) {
      epubRendition.display(bm.location)
    } else if (currentBook.format === 'pdf') {
      const page = parseInt(bm.location.replace('page=', ''))
      // 触发 PDF 跳转（通过 progress 间接提示）
      message.info(`书签在第 ${page} 页`)
    }
    setBookmarkDrawer(false)
  }

  // 导出批注
  const handleExportAnnotations = async () => {
    if (!id) return
    const res = await window.electronAPI.exportAnnotations(id)
    if (res.success && res.data) {
      message.success('批注已导出 (JSON): ' + res.data)
    } else if (res.error) {
      message.error('导出失败: ' + res.error)
    }
  }

  // 导出书签为 Markdown
  const handleExportBookmarksMd = async () => {
    if (!id) return
    const res = await window.electronAPI.exportBookmarksMarkdown(id)
    if (res.success && res.data) {
      message.success('书签已导出 (Markdown): ' + res.data)
    } else if (res.error) {
      message.error('导出失败: ' + res.error)
    }
  }

  // 导出批注为 Markdown
  const handleExportAnnotationsMd = async () => {
    if (!id) return
    const res = await window.electronAPI.exportAnnotationsMarkdown(id)
    if (res.success && res.data) {
      message.success('批注已导出 (Markdown): ' + res.data)
    } else if (res.error) {
      message.error('导出失败: ' + res.error)
    }
  }

  if (loading) {
    return (
      <div style={{ height: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        <Spin size="large" tip="正在加载图书..." />
      </div>
    )
  }

  if (!currentBook) {
    return (
      <div style={{ height: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', flexDirection: 'column', gap: 16 }}>
        <Empty description="无法加载图书" />
        <Button onClick={handleBack}>返回书架</Button>
      </div>
    )
  }

  const bgColor = settings.theme === 'dark' ? '#1e1e1e' : settings.theme === 'sepia' ? '#fbf0d9' : '#ffffff'

  return (
    <div style={{
      height: '100vh',
      display: 'flex',
      flexDirection: 'column',
      background: bgColor,
      color: settings.theme === 'dark' ? '#e0e0e0' : settings.theme === 'sepia' ? '#5b4636' : '#333'
    }}>
      {/* 顶部工具栏 */}
      <div style={{
        display: 'flex', alignItems: 'center', justifyContent: 'space-between',
        padding: '8px 16px', borderBottom: '1px solid rgba(0,0,0,0.06)',
        background: settings.theme === 'dark' ? '#2d2d2d' : '#fff'
      }}>
        <Space>
          <Button icon={<ArrowLeftOutlined />} onClick={handleBack}>返回</Button>
          <Text strong style={{ marginLeft: 8 }}>{currentBook.title}</Text>
          <Tag>{currentBook.format.toUpperCase()}</Tag>
        </Space>

        <Space>
          {/* 阅读进度 */}
          <Text type="secondary" style={{ fontSize: 12 }}>
            {displayPercentage}%
          </Text>
          {displayPageInfo && (
            <Text type="secondary" style={{ fontSize: 11 }}>
              {displayPageInfo}
            </Text>
          )}

          <div style={{ borderLeft: '1px solid #d9d9d9', height: 24 }} />

          {/* TXT 阅读模式切换 */}
          {currentBook.format === 'txt' && (
            <>
              <Segmented
                size="small"
                options={[
                  { label: '滚动', value: 'scroll', icon: <ReadOutlined /> },
                  { label: '分页', value: 'paginated', icon: <FileTextOutlined /> }
                ]}
                value={readingMode}
                onChange={(v) => setReadingMode(v as ReadingMode)}
              />
              <div style={{ borderLeft: '1px solid #d9d9d9', height: 24 }} />
            </>
          )}

          <Tooltip title="减小字号">
            <Button icon={<FontSizeOutlined />} onClick={() => adjustFontSize(-2)} />
          </Tooltip>
          <Text>{settings.fontSize}px</Text>
          <Tooltip title="增大字号">
            <Button icon={<FontSizeOutlined />} onClick={() => adjustFontSize(2)} style={{ transform: 'scaleX(-1)' }} />
          </Tooltip>

          <div style={{ borderLeft: '1px solid #d9d9d9', height: 24 }} />

          <Tooltip title="切换主题">
            <Button icon={settings.theme === 'dark' ? <MoonOutlined /> : <SunOutlined />} onClick={toggleTheme}>
              {settings.theme === 'light' ? '浅色' : settings.theme === 'dark' ? '深色' : '护眼'}
            </Button>
          </Tooltip>

          <Tooltip title="添加书签">
            <Button icon={<StarOutlined />} onClick={handleAddBookmark} />
          </Tooltip>

          <Tooltip title="书签列表">
            <Badge count={bookmarks.length}>
              <Button icon={<PushpinOutlined />} onClick={() => setBookmarkDrawer(true)} />
            </Badge>
          </Tooltip>

          <Tooltip title="批注列表">
            <Badge count={annotations.length}>
              <Button icon={<EditOutlined />} onClick={() => setAnnotationDrawer(true)} />
            </Badge>
          </Tooltip>

          <Tooltip title="目录">
            <Button icon={<MenuOutlined />} onClick={() => setTocDrawer(true)} />
          </Tooltip>

          <Tooltip title="搜索">
            <Button icon={<SearchOutlined />} onClick={() => setSearchDrawer(true)} />
          </Tooltip>
        </Space>
      </div>

      {/* 阅读区域 */}
      <div style={{ flex: 1, overflow: 'hidden' }}>
        {currentBook.format === 'pdf' && (
          <PdfViewer
            filePath={filePath}
            bookId={currentBook.id}
            onSelectText={handleSelectText}
            onPageChange={handlePageChange}
          />
        )}
        {currentBook.format === 'epub' && (
          <EpubViewer
            filePath={filePath}
            fontSize={settings.fontSize}
            theme={settings.theme}
            onLocationChange={(cfi, percentage) => handleProgressChange(percentage, 100)}
            onRenditionChange={(r) => setEpubRendition(r)}
            onSelectText={handleSelectText}
          />
        )}
        {currentBook.format === 'txt' && (
          <TxtViewer
            filePath={filePath}
            fontSize={settings.fontSize}
            lineHeight={settings.lineHeight}
            theme={settings.theme}
            readingMode={readingMode}
            onProgressChange={(offset, total) => handleProgressChange(Math.round((offset / total) * 100), 100)}
            onSelectText={handleSelectText}
          />
        )}
      </div>

      {/* 书签抽屉 */}
      <Drawer
        title={`书签 (${bookmarks.length})`}
        open={bookmarkDrawer}
        onClose={() => setBookmarkDrawer(false)}
        width={320}
        extra={
          <Space size={4}>
            {bookmarks.length > 0 && (
              <>
                <Button size="small" icon={<ExportOutlined />} onClick={(e) => { e.stopPropagation(); handleExportBookmarksMd() }}>
                  MD
                </Button>
                <Text type="secondary" style={{ fontSize: 12 }}>点击书签可跳转</Text>
              </>
            )}
          </Space>
        }
      >
        {bookmarks.length === 0 ? (
          <Empty description="暂无书签" />
        ) : (
          <List
            dataSource={bookmarks}
            renderItem={(bm) => (
              <List.Item
                style={{ cursor: 'pointer' }}
                onClick={() => handleBookmarkClick(bm)}
                actions={[
                  <Button type="text" danger icon={<DeleteOutlined />} onClick={(e) => { e.stopPropagation(); removeBookmark(bm.id) }} />
                ]}
              >
                <List.Item.Meta
                  avatar={<PushpinOutlined style={{ color: bm.color || '#ffd666', fontSize: 16 }} />}
                  title={<Text ellipsis>{bm.text}</Text>}
                  description={
                    <Space size={4} direction="vertical" style={{ gap: 0 }}>
                      {bm.note && <Text type="secondary" style={{ fontSize: 12 }}>{bm.note}</Text>}
                      <Text type="secondary" style={{ fontSize: 11 }}>{bm.location}</Text>
                    </Space>
                  }
                />
              </List.Item>
            )}
          />
        )}
      </Drawer>

      {/* 批注抽屉 */}
      <Drawer
        title={`批注 (${annotations.length})`}
        open={annotationDrawer}
        onClose={() => setAnnotationDrawer(false)}
        width={360}
        extra={
          annotations.length > 0 && (
            <Space size={4}>
              <Button size="small" icon={<ExportOutlined />} onClick={handleExportAnnotationsMd}>
                MD
              </Button>
              <Button size="small" icon={<ExportOutlined />} onClick={handleExportAnnotations}>
                导出 JSON
              </Button>
            </Space>
          )
        }
      >
        {annotations.length === 0 ? (
          <Empty description="暂无批注" />
        ) : (
          <List
            dataSource={annotations}
            renderItem={(a) => (
              <List.Item
                actions={[<Button type="text" danger icon={<DeleteOutlined />} onClick={() => removeAnnotation(a.id)} />]}
              >
                <List.Item.Meta
                  avatar={<div style={{ width: 12, height: 12, borderRadius: 2, background: a.color }} />}
                  title={<Text>{a.selectedText}</Text>}
                  description={a.content || <Text type="secondary">无备注</Text>}
                />
              </List.Item>
            )}
          />
        )}
      </Drawer>

      {/* 目录抽屉 */}
      <Drawer
        title="目录"
        open={tocDrawer}
        onClose={() => setTocDrawer(false)}
        width={300}
      >
        <TOCPanel
          filePath={filePath}
          format={currentBook.format}
          onNavigate={handleTocNavigate}
          visible={tocDrawer}
        />
      </Drawer>

      {/* 搜索抽屉 */}
      <Drawer
        title="全文搜索"
        open={searchDrawer}
        onClose={() => setSearchDrawer(false)}
        width={380}
      >
        <SearchPanel
          filePath={filePath}
          format={currentBook.format}
          bookId={currentBook.id}
          visible={searchDrawer}
          onNavigate={handleSearchNavigate}
        />
      </Drawer>

      {/* 添加批注弹窗 */}
      <Modal
        title="添加批注"
        open={showAnnotateModal}
        onOk={handleSaveAnnotation}
        onCancel={() => setShowAnnotateModal(false)}
        okText="保存"
        cancelText="取消"
      >
        <div style={{ marginBottom: 12 }}>
          <Text strong>选中文本：</Text>
          <div style={{
            padding: 8, marginTop: 4, background: '#f5f5f5', borderRadius: 4,
            color: '#666'
          }}>
            {selectedText}
          </div>
        </div>
        <div style={{ marginBottom: 12 }}>
          <Text strong>批注颜色：</Text>
          <Select
            value={annotateColor}
            onChange={setAnnotateColor}
            style={{ marginLeft: 8, width: 120 }}
          >
            <Select.Option value="#ffd666">
              <span style={{ display: 'inline-block', width: 12, height: 12, background: '#ffd666', marginRight: 8, borderRadius: 2 }} />
              黄色
            </Select.Option>
            <Select.Option value="#91d5ff">
              <span style={{ display: 'inline-block', width: 12, height: 12, background: '#91d5ff', marginRight: 8, borderRadius: 2 }} />
              蓝色
            </Select.Option>
            <Select.Option value="#a7e1a7">
              <span style={{ display: 'inline-block', width: 12, height: 12, background: '#a7e1a7', marginRight: 8, borderRadius: 2 }} />
              绿色
            </Select.Option>
            <Select.Option value="#ff9e9e">
              <span style={{ display: 'inline-block', width: 12, height: 12, background: '#ff9e9e', marginRight: 8, borderRadius: 2 }} />
              红色
            </Select.Option>
            <Select.Option value="#d9adff">
              <span style={{ display: 'inline-block', width: 12, height: 12, background: '#d9adff', marginRight: 8, borderRadius: 2 }} />
              紫色
            </Select.Option>
          </Select>
        </div>
        <TextArea
          rows={3}
          placeholder="添加备注（可选）"
          value={annotateContent}
          onChange={e => setAnnotateContent(e.target.value)}
        />
      </Modal>
    </div>
  )
}

export default ReaderPage
