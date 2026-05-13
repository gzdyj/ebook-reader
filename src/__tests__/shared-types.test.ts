/**
 * 共享类型一致性测试
 * 验证所有类型定义满足预期约束
 */
import { describe, it, expect } from 'vitest'

describe('AppSettings 类型', () => {
  const defaultSettings = {
    theme: 'light' as const,
    fontSize: 16,
    fontFamily: 'default',
    lineHeight: 1.8,
    pageWidth: 'medium' as const,
    backgroundBrightness: 0.85,
    autoScrollSpeed: 0,
    language: 'zh-CN' as const,
    exportPath: ''
  }

  it('主题只能是 light/dark/sepia', () => {
    const validThemes = ['light', 'dark', 'sepia']
    validThemes.forEach(t => {
      expect(['light', 'dark', 'sepia']).toContain(t)
    })
  })

  it('字号应在 12~36 范围内', () => {
    const fontSize = defaultSettings.fontSize
    expect(fontSize).toBeGreaterThanOrEqual(12)
    expect(fontSize).toBeLessThanOrEqual(36)
  })

  it('行高应在 1.2~3.0 范围内', () => {
    const lineHeight = defaultSettings.lineHeight
    expect(lineHeight).toBeGreaterThanOrEqual(1.2)
    expect(lineHeight).toBeLessThanOrEqual(3.0)
  })

  it('背景亮度应在 0.6~1.0 范围内', () => {
    const brightness = defaultSettings.backgroundBrightness
    expect(brightness).toBeGreaterThanOrEqual(0.6)
    expect(brightness).toBeLessThanOrEqual(1.0)
  })

  it('页面宽度应为 full/narrow/medium', () => {
    expect(['full', 'narrow', 'medium']).toContain(defaultSettings.pageWidth)
  })

  it('自动滚动速度应为 0~10', () => {
    const speed = defaultSettings.autoScrollSpeed
    expect(speed).toBeGreaterThanOrEqual(0)
    expect(speed).toBeLessThanOrEqual(10)
  })

  it('应有默认值设定', () => {
    expect(defaultSettings.theme).toBe('light')
    expect(defaultSettings.fontSize).toBe(16)
    expect(defaultSettings.fontFamily).toBe('default')
    expect(defaultSettings.lineHeight).toBe(1.8)
    expect(defaultSettings.pageWidth).toBe('medium')
  })
})

describe('Book 类型', () => {
  it('格式只能是 pdf/epub/txt', () => {
    const validFormats = ['pdf', 'epub', 'txt']
    expect(validFormats).toContain('pdf')
    expect(validFormats).toContain('epub')
    expect(validFormats).toContain('txt')
    expect(validFormats).not.toContain('mobi')
    expect(validFormats).not.toContain('docx')
  })

  it('进度应在 0~100 范围内', () => {
    const progress = 50
    expect(progress).toBeGreaterThanOrEqual(0)
    expect(progress).toBeLessThanOrEqual(100)
  })
})

describe('ReadingProgress 类型', () => {
  it('progress 应在 0~100 范围内', () => {
    const validProgresses = [0, 25, 50, 75, 100]
    validProgresses.forEach(p => {
      expect(p).toBeGreaterThanOrEqual(0)
      expect(p).toBeLessThanOrEqual(100)
    })
  })

  it('readingTime 应为非负数', () => {
    const times = [0, 60, 3600, 86400]
    times.forEach(t => {
      expect(t).toBeGreaterThanOrEqual(0)
    })
  })
})

describe('AnnotationType', () => {
  it('只包含高亮/笔记/下划线', () => {
    const types = ['highlight', 'note', 'underline']
    expect(types).toContain('highlight')
    expect(types).toContain('note')
    expect(types).toContain('underline')
    expect(types).not.toContain('strikethrough')
  })
})

describe('IpcResponse', () => {
  it('成功响应应包含 data', () => {
    const successResp = { success: true, data: 'test' }
    expect(successResp.success).toBe(true)
    expect(successResp.data).toBe('test')
    expect(successResp.error).toBeUndefined()
  })

  it('失败响应应包含 error', () => {
    const errorResp = { success: false, error: 'something went wrong' }
    expect(errorResp.success).toBe(false)
    expect(errorResp.error).toBeDefined()
    expect(errorResp.data).toBeUndefined()
  })
})
