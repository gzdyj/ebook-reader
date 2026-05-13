import React, { useState, useCallback } from 'react'
import { Modal, Button, Typography, message } from 'antd'
import { InboxOutlined, FileAddOutlined } from '@ant-design/icons'
import { useBookStore } from '../../store'
import type { Book } from '../../../../shared/types'

const { Text, Title } = Typography

interface ImportDialogProps {
  open: boolean
  onClose: () => void
}

const ImportDialog: React.FC<ImportDialogProps> = ({ open, onClose }) => {
  const [importing, setImporting] = useState(false)
  const addBooks = useBookStore((s) => s.addBooks)

  const handleFileSelect = useCallback(async () => {
    setImporting(true)
    try {
      const res = await window.electronAPI.importBooks()
      if (res.success && res.data && res.data.length > 0) {
        addBooks(res.data)
        message.success(`成功导入 ${res.data.length} 本图书`)
        onClose()
      }
    } catch (e: any) {
      message.error('导入失败: ' + e.message)
    } finally {
      setImporting(false)
    }
  }, [addBooks, onClose])

  // 原生拖拽处理：通过 dataTransfer.files 获取带 .path 的 File 对象
  const [dragOver, setDragOver] = useState(false)

  const handleDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault()
    e.stopPropagation()
    setDragOver(true)
  }, [])

  const handleDragLeave = useCallback((e: React.DragEvent) => {
    e.preventDefault()
    e.stopPropagation()
    setDragOver(false)
  }, [])

  const handleDrop = useCallback(async (e: React.DragEvent) => {
    e.preventDefault()
    e.stopPropagation()
    setDragOver(false)

    const files = Array.from(e.dataTransfer.files)
    if (files.length === 0) return

    const validPaths: string[] = []
    for (const file of files) {
      const ext = file.name.split('.').pop()?.toLowerCase()
      if (!ext || !['pdf', 'epub', 'txt'].includes(ext)) {
        message.warning(`不支持的文件格式: .${ext} (${file.name})`)
        continue
      }
      // Electron 的拖拽事件中 File 对象有 .path 属性（真实文件系统路径）
      const filePath = (file as any).path
      if (!filePath) {
        message.warning(`无法获取文件路径，请通过文件选择器导入`)
        continue
      }
      validPaths.push(filePath)
    }

    if (validPaths.length === 0) return

    setImporting(true)
    try {
      const res = await window.electronAPI.importFiles(validPaths)
      if (res.success && res.data && res.data.length > 0) {
        addBooks(res.data)
        message.success(`成功导入 ${res.data.length} 本图书`)
        onClose()
      }
    } catch (e: any) {
      message.error('导入失败: ' + e.message)
    } finally {
      setImporting(false)
    }
  }, [addBooks, onClose])

  return (
    <Modal
      title={<span><FileAddOutlined style={{ marginRight: 8 }} />导入图书</span>}
      open={open}
      onCancel={onClose}
      footer={[
        <Button key="cancel" onClick={onClose}>取消</Button>,
        <Button key="select" type="primary" icon={<FileAddOutlined />} onClick={handleFileSelect} loading={importing}>
          选择文件
        </Button>
      ]}
      width={520}
      destroyOnClose
    >
      <div style={{ padding: '16px 0' }}>
        <div
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onDrop={handleDrop}
          style={{
            padding: '40px 0',
            border: `2px dashed ${dragOver ? '#1677ff' : '#d9d9d9'}`,
            borderRadius: 8,
            background: dragOver ? '#e6f4ff' : '#fafafa',
            textAlign: 'center',
            cursor: 'default',
            transition: 'all 0.3s'
          }}
        >
          <p style={{ fontSize: 48, color: dragOver ? '#1677ff' : '#999', marginBottom: 16 }}>
            <InboxOutlined />
          </p>
          <p style={{ fontSize: 16, color: '#333', marginBottom: 4 }}>
            {dragOver ? '释放文件以导入' : '将电子书拖拽到此处'}
          </p>
          <p style={{ fontSize: 13, color: '#999' }}>
            支持 PDF、EPUB、TXT 格式，可一次拖入多本
          </p>
        </div>

        <div style={{ marginTop: 16, textAlign: 'center' }}>
          <Text type="secondary">或点击下方按钮选择文件</Text>
        </div>

        <div style={{ marginTop: 12, padding: 12, background: '#fafafa', borderRadius: 6, border: '1px solid #f0f0f0' }}>
          <Text type="secondary" style={{ fontSize: 12 }}>
            <strong>支持的格式：</strong><br />
            PDF - Adobe 便携文档格式<br />
            EPUB - 电子出版物格式<br />
            TXT - 纯文本文件
          </Text>
        </div>
      </div>
    </Modal>
  )
}

export default ImportDialog
