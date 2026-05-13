import React, { useEffect, useState } from 'react'
import { Card, Select, Slider, Button, Space, message, Typography, Collapse, Divider, Modal, Tag } from 'antd'
import {
  SunOutlined,
  MoonOutlined,
  BgColorsOutlined,
  ExportOutlined,
  ImportOutlined,
  ReloadOutlined,
  BugOutlined,
  CodeOutlined,
  FileTextOutlined,
  DeleteOutlined,
  InfoCircleOutlined,
} from '@ant-design/icons'
import { useSettingsStore } from '../store'

const { Title, Text, Paragraph } = Typography

const DEFAULT_SETTINGS = {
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

const SettingsPage: React.FC = () => {
  const { settings, updateSettings, saveSetting, fetchSettings } = useSettingsStore()
  const [debugInfo, setDebugInfo] = useState<any>(null)
  const [debugLoading, setDebugLoading] = useState(false)
  const [logContent, setLogContent] = useState('')
  const [logLoading, setLogLoading] = useState(false)
  const [stats, setStats] = useState<any>(null)
  const [statsLoading, setStatsLoading] = useState(false)
  const [resetModalOpen, setResetModalOpen] = useState(false)

  useEffect(() => {
    fetchSettings()
  }, [])

  const handleThemeChange = (theme: 'light' | 'dark' | 'sepia') => {
    updateSettings({ theme })
    saveSetting('theme', theme)
  }

  const handleFontSizeChange = (value: number) => {
    updateSettings({ fontSize: value })
    saveSetting('fontSize', value)
  }

  const handleLineHeightChange = (value: number) => {
    updateSettings({ lineHeight: value })
    saveSetting('lineHeight', value)
  }

  const handlePageWidthChange = (value: 'full' | 'narrow' | 'medium') => {
    updateSettings({ pageWidth: value })
    saveSetting('pageWidth', value)
  }

  const handleBrightnessChange = (value: number) => {
    updateSettings({ backgroundBrightness: value })
    saveSetting('backgroundBrightness', value)
  }

  const handleFontFamilyChange = (value: string) => {
    updateSettings({ fontFamily: value })
    saveSetting('fontFamily', value)
  }

  const handleAutoScrollSpeedChange = (value: number) => {
    updateSettings({ autoScrollSpeed: value })
    saveSetting('autoScrollSpeed', value)
  }

  const handleExport = async () => {
    const res = await window.electronAPI.exportData()
    if (res.success && res.data) {
      message.success('数据导出成功: ' + res.data)
    } else if (res.error) {
      message.error('导出失败: ' + res.error)
    }
  }

  const handleImport = async () => {
    const res = await window.electronAPI.importData()
    if (res.success) {
      message.success(`导入完成，共 ${res.data} 条记录`)
    } else if (res.error) {
      message.error('导入失败: ' + res.error)
    }
  }

  const handleClearCache = async () => {
    Modal.confirm({
      title: '确认清理缓存',
      content: '将清理临时文件、旧日志并压缩数据库。您的图书和数据不会丢失。',
      okText: '确认清理',
      cancelText: '取消',
      onOk: async () => {
        const res = await window.electronAPI.clearCache()
        if (res.success) {
          message.success(res.data || '缓存已清理')
        } else if (res.error) {
          message.error('清理失败: ' + res.error)
        }
      }
    })
  }

  const handleResetToDefaults = async () => {
    const entries = Object.entries(DEFAULT_SETTINGS)
    for (const [key, value] of entries) {
      await window.electronAPI.saveSetting(key, value)
    }
    updateSettings(DEFAULT_SETTINGS as any)
    setResetModalOpen(false)
    message.success('已重置为默认设置')
  }

  const handleLoadDebugInfo = async () => {
    setDebugLoading(true)
    const res = await window.electronAPI.getDebugInfo()
    if (res.success) {
      setDebugInfo(res.data)
    } else {
      message.error('获取调试信息失败')
    }
    setDebugLoading(false)
  }

  const handleLoadLogs = async () => {
    setLogLoading(true)
    const res = await window.electronAPI.getLogs()
    if (res.success) {
      setLogContent(res.data || '暂无日志')
    } else {
      message.error('读取日志失败')
    }
    setLogLoading(false)
  }

  const handleOpenDevTools = async () => {
    await window.electronAPI.openDevTools()
    message.info('开发者工具已打开')
  }

  const handleLoadStats = async () => {
    setStatsLoading(true)
    const res = await window.electronAPI.getDataStats()
    if (res.success) {
      setStats(res.data)
    } else {
      message.error('获取数据统计失败')
    }
    setStatsLoading(false)
  }

  useEffect(() => {
    handleLoadStats()
  }, [])

  const formatReadingTime = (seconds: number): string => {
    if (seconds < 60) return `${seconds} 秒`
    const mins = Math.floor(seconds / 60)
    if (mins < 60) return `${mins} 分钟`
    const hours = Math.floor(mins / 60)
    const remainMins = mins % 60
    return `${hours} 小时 ${remainMins} 分钟`
  }

  return (
    <div style={{ padding: 24, maxWidth: 700, margin: '0 auto' }}>
      <Title level={4} style={{ marginBottom: 24 }}>
        <InfoCircleOutlined style={{ marginRight: 8 }} />
        设置
      </Title>

      <Collapse
        defaultActiveKey={['reading', 'data', 'debug']}
        items={[
          // ============ 阅读设置 ============
          {
            key: 'reading',
            label: <span><FileTextOutlined style={{ marginRight: 8 }} />阅读设置</span>,
            children: (
              <div>
                <div style={{ marginBottom: 20 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 8 }}>
                    <Text>主题模式</Text>
                  </div>
                  <Space>
                    <Button
                      type={settings.theme === 'light' ? 'primary' : 'default'}
                      icon={<SunOutlined />}
                      onClick={() => handleThemeChange('light')}
                    >
                      浅色
                    </Button>
                    <Button
                      type={settings.theme === 'dark' ? 'primary' : 'default'}
                      icon={<MoonOutlined />}
                      onClick={() => handleThemeChange('dark')}
                    >
                      深色
                    </Button>
                    <Button
                      type={settings.theme === 'sepia' ? 'primary' : 'default'}
                      icon={<BgColorsOutlined />}
                      onClick={() => handleThemeChange('sepia')}
                    >
                      护眼
                    </Button>
                  </Space>
                </div>

                <div style={{ marginBottom: 20 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 8 }}>
                    <Text>字号: {settings.fontSize}px</Text>
                  </div>
                  <Slider
                    min={12}
                    max={36}
                    value={settings.fontSize}
                    onChange={handleFontSizeChange}
                    marks={{ 12: '小', 20: '中', 28: '大', 36: '最大' }}
                  />
                  <div style={{
                    marginTop: 8, padding: '8px 12px',
                    background: settings.theme === 'dark' ? '#2d2d2d' : settings.theme === 'sepia' ? '#fbf0d9' : '#f5f5f5',
                    borderRadius: 4,
                    fontSize: settings.fontSize,
                    color: settings.theme === 'dark' ? '#e0e0e0' : settings.theme === 'sepia' ? '#5b4636' : '#333',
                    lineHeight: settings.lineHeight
                  }}>
                    预览文本：在书海中航行，探索知识的无限可能。
                  </div>
                </div>

                <div style={{ marginBottom: 20 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 8 }}>
                    <Text>行间距: {settings.lineHeight}</Text>
                  </div>
                  <Slider
                    min={1.2}
                    max={3.0}
                    step={0.1}
                    value={settings.lineHeight}
                    onChange={handleLineHeightChange}
                    marks={{ 1.2: '紧凑', 1.8: '舒适', 2.5: '宽松', 3.0: '最宽' }}
                  />
                </div>

                <div style={{ marginBottom: 20 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 8 }}>
                    <Text>字体</Text>
                  </div>
                  <Select
                    value={settings.fontFamily}
                    onChange={handleFontFamilyChange}
                    style={{ width: 280 }}
                    options={[
                      { value: 'default', label: '系统默认' },
                      { value: 'serif', label: '衬线字体 (宋体/Noto Serif)' },
                      { value: 'sans-serif', label: '无衬线字体 (微软雅黑)' },
                      { value: 'monospace', label: '等宽字体 (Consolas)' }
                    ]}
                  />
                </div>

                <div style={{ marginBottom: 20 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 8 }}>
                    <Text>页面宽度</Text>
                  </div>
                  <Select
                    value={settings.pageWidth}
                    onChange={handlePageWidthChange}
                    style={{ width: 200 }}
                    options={[
                      { value: 'narrow', label: '窄 (60%)' },
                      { value: 'medium', label: '中 (80%)' },
                      { value: 'full', label: '全宽 (100%)' }
                    ]}
                  />
                </div>

                <div style={{ marginBottom: 20 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 8 }}>
                    <Text>背景亮度（护眼模式）</Text>
                  </div>
                  <Slider
                    min={0.6}
                    max={1.0}
                    step={0.05}
                    value={settings.backgroundBrightness}
                    onChange={handleBrightnessChange}
                    marks={{ 0.6: '暗', 0.8: '适中', 1.0: '亮' }}
                  />
                </div>

                <div style={{ marginBottom: 8 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 8 }}>
                    <Text>自动滚动速度</Text>
                  </div>
                  <Slider
                    min={0}
                    max={10}
                    step={1}
                    value={settings.autoScrollSpeed}
                    onChange={handleAutoScrollSpeedChange}
                    marks={{ 0: '关闭', 3: '慢', 6: '中', 10: '快' }}
                  />
                  <Text type="secondary" style={{ fontSize: 12 }}>
                    {settings.autoScrollSpeed === 0 ? '自动滚动已关闭' : `每 ${settings.autoScrollSpeed} 秒翻页`}
                  </Text>
                </div>
              </div>
            )
          },

          // ============ 数据管理 ============
          {
            key: 'data',
            label: <span><ExportOutlined style={{ marginRight: 8 }} />数据管理</span>,
            children: (
              <div>
                <Paragraph type="secondary" style={{ marginBottom: 16 }}>
                  导出包含所有图书信息、书签、笔记和阅读进度。导入时会合并现有数据。
                </Paragraph>

                {/* 数据统计 */}
                {stats && (
                  <div style={{
                    padding: 12, background: '#f6f8fa', borderRadius: 6,
                    border: '1px solid #e8e8e8', marginBottom: 16
                  }}>
                    <Text strong>数据概览</Text>
                    <div style={{ marginTop: 8, display: 'flex', gap: 16, flexWrap: 'wrap' }}>
                      <Tag color="blue">图书: {stats.books} 本</Tag>
                      <Tag color="orange">书签: {stats.bookmarks} 个</Tag>
                      <Tag color="green">批注: {stats.annotations} 条</Tag>
                      <Tag color="purple">分类: {stats.categories} 个</Tag>
                      <Tag color="cyan">阅读时长: {formatReadingTime(stats.totalReadingTime)}</Tag>
                    </div>
                  </div>
                )}

                <Space direction="vertical" style={{ width: '100%' }}>
                  <div>
                    <Text strong>导出/导入</Text>
                    <div style={{ marginTop: 8 }}>
                      <Space>
                        <Button icon={<ExportOutlined />} onClick={handleExport}>
                          导出全部数据 (JSON)
                        </Button>
                        <Button icon={<ImportOutlined />} onClick={handleImport}>
                          导入数据 (JSON)
                        </Button>
                      </Space>
                    </div>
                  </div>

                  <Divider style={{ margin: '12px 0' }} />

                  <div>
                    <Text strong>缓存管理</Text>
                    <div style={{ marginTop: 8 }}>
                      <Button icon={<DeleteOutlined />} danger onClick={handleClearCache}>
                        清理缓存并压缩数据库
                      </Button>
                    </div>
                    <Text type="secondary" style={{ fontSize: 12, display: 'block', marginTop: 4 }}>
                      清理临时文件、旧日志，并执行 VACUUM 压缩数据库。不会影响图书和数据。
                    </Text>
                  </div>

                  <Divider style={{ margin: '12px 0' }} />

                  <div>
                    <Text strong>恢复默认设置</Text>
                    <div style={{ marginTop: 8 }}>
                      <Button icon={<ReloadOutlined />} onClick={() => setResetModalOpen(true)}>
                        恢复默认设置
                      </Button>
                    </div>
                    <Text type="secondary" style={{ fontSize: 12, display: 'block', marginTop: 4 }}>
                      将所有阅读偏好设置恢复为出厂默认值。
                    </Text>
                  </div>
                </Space>
              </div>
            )
          },

          // ============ 调试模式 ============
          {
            key: 'debug',
            label: <span><BugOutlined style={{ marginRight: 8 }} />调试模式</span>,
            children: (
              <div>
                <Space direction="vertical" style={{ width: '100%' }}>
                  <div>
                    <Text strong>开发者工具</Text>
                    <div style={{ marginTop: 8 }}>
                      <Button icon={<CodeOutlined />} onClick={handleOpenDevTools}>
                        打开开发者工具 (DevTools)
                      </Button>
                    </div>
                  </div>

                  <Divider style={{ margin: '12px 0' }} />

                  <div>
                    <Space>
                      <Button icon={<InfoCircleOutlined />} onClick={handleLoadDebugInfo} loading={debugLoading}>
                        加载调试信息
                      </Button>
                    </Space>

                    {debugInfo && (
                      <div style={{
                        marginTop: 12, padding: 12,
                        background: '#1e1e1e', color: '#d4d4d4',
                        borderRadius: 6, fontFamily: 'Consolas, monospace',
                        fontSize: 12, lineHeight: 1.6
                      }}>
                        <div>版本: {debugInfo.version}</div>
                        <div>Electron: {debugInfo.electronVersion}</div>
                        <div>Node.js: {debugInfo.nodeVersion}</div>
                        <div>Chrome: {debugInfo.chromeVersion}</div>
                        <div>平台: {debugInfo.platform} ({debugInfo.arch})</div>
                        <div>用户数据: {debugInfo.userDataPath}</div>
                        <div>数据库: {debugInfo.dbPath}</div>
                        <div>日志目录: {debugInfo.logDir}</div>
                      </div>
                    )}
                  </div>

                  <Divider style={{ margin: '12px 0' }} />

                  <div>
                    <Space>
                      <Button icon={<FileTextOutlined />} onClick={handleLoadLogs} loading={logLoading}>
                        查看日志
                      </Button>
                    </Space>

                    {logContent && (
                      <div style={{
                        marginTop: 12, maxHeight: 300, overflow: 'auto',
                        padding: 12,
                        background: '#1e1e1e', color: '#d4d4d4',
                        borderRadius: 6, fontFamily: 'Consolas, monospace',
                        fontSize: 11, lineHeight: 1.5,
                        whiteSpace: 'pre-wrap',
                        wordBreak: 'break-all'
                      }}>
                        {logContent}
                      </div>
                    )}
                  </div>
                </Space>
              </div>
            )
          }
        ]}
      />

      {/* 关于 */}
      <Card style={{ marginTop: 16 }}>
        <Paragraph>
          <Text strong>图书阅读器</Text> v1.0.0
        </Paragraph>
        <Paragraph type="secondary">
          基于 Electron + React 构建，支持 PDF、EPUB、TXT 格式电子书阅读。
        </Paragraph>
        <Paragraph type="secondary">
          使用 Mozilla PDF.js、epub.js 等开源组件。
        </Paragraph>
      </Card>

      {/* 恢复默认设置弹窗 */}
      <Modal
        title="确认恢复默认设置"
        open={resetModalOpen}
        onOk={handleResetToDefaults}
        onCancel={() => setResetModalOpen(false)}
        okText="确认恢复"
        cancelText="取消"
      >
        <Paragraph>
          此操作将重置所有阅读偏好设置为默认值，包括：
        </Paragraph>
        <ul>
          <li>主题模式: 浅色</li>
          <li>字号: 16px</li>
          <li>行间距: 1.8</li>
          <li>字体: 系统默认</li>
          <li>页面宽度: 中</li>
          <li>自动滚动: 关闭</li>
        </ul>
        <Paragraph type="warning">
          注意：图书、书签、笔记等数据不会受到影响。
        </Paragraph>
      </Modal>
    </div>
  )
}

export default SettingsPage
