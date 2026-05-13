import React from 'react'
import { Table, Tag, Progress, Button, Typography, Space } from 'antd'
import { EditOutlined, DeleteOutlined, ReadOutlined, FilePdfOutlined, FileTextOutlined, BookOutlined } from '@ant-design/icons'
import type { Book } from '../../../../shared/types'

const { Text } = Typography

const formatFileSize = (bytes: number): string => {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`
}

const formatDate = (dateStr: string): string => {
  if (!dateStr) return ''
  const d = new Date(dateStr)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

const formatIcon = (format: string) => {
  switch (format) {
    case 'pdf': return <FilePdfOutlined style={{ color: '#f5222d' }} />
    case 'epub': return <BookOutlined style={{ color: '#722ed1' }} />
    case 'txt': return <FileTextOutlined style={{ color: '#52c41a' }} />
    default: return <BookOutlined />
  }
}

interface BookListProps {
  books: Book[]
  onOpen: (book: Book) => void
  onEdit: (book: Book) => void
  onDelete: (book: Book) => void
}

const BookList: React.FC<BookListProps> = ({ books, onOpen, onEdit, onDelete }) => {
  const columns = [
    {
      title: '格式',
      dataIndex: 'format',
      key: 'format',
      width: 60,
      render: (format: string) => formatIcon(format)
    },
    {
      title: '书名',
      dataIndex: 'title',
      key: 'title',
      ellipsis: true,
      render: (title: string) => <Text strong>{title}</Text>
    },
    {
      title: '作者',
      dataIndex: 'author',
      key: 'author',
      width: 150,
      ellipsis: true,
      render: (author: string) => <Text type="secondary">{author}</Text>
    },
    {
      title: '格式',
      dataIndex: 'format',
      key: 'formatTag',
      width: 80,
      render: (format: string) => (
        <Tag color={format === 'pdf' ? 'red' : format === 'epub' ? 'purple' : 'green'}>
          {format.toUpperCase()}
        </Tag>
      )
    },
    {
      title: '大小',
      dataIndex: 'fileSize',
      key: 'fileSize',
      width: 100,
      render: (size: number) => <Text type="secondary">{formatFileSize(size)}</Text>
    },
    {
      title: '进度',
      dataIndex: 'progress',
      key: 'progress',
      width: 180,
      render: (progress: number, record: Book) => progress > 0 ? (
        <Space size={4}>
          <Progress percent={Math.round(progress)} size="small" style={{ width: 100 }} format={() => ''} />
          <Text style={{ fontSize: 12 }}>{Math.round(progress)}%</Text>
          {record.lastReadAt && (
            <Text type="secondary" style={{ fontSize: 11 }}>{formatDate(record.lastReadAt)}</Text>
          )}
        </Space>
      ) : (
        <Text type="secondary" style={{ fontSize: 12 }}>未开始</Text>
      )
    },
    {
      title: '操作',
      key: 'actions',
      width: 140,
      render: (_: any, record: Book) => (
        <Space>
          <Button type="link" size="small" icon={<ReadOutlined />} onClick={() => onOpen(record)}>
            阅读
          </Button>
          <Button type="link" size="small" icon={<EditOutlined />} onClick={() => onEdit(record)} />
          <Button type="link" size="small" danger icon={<DeleteOutlined />} onClick={() => onDelete(record)} />
        </Space>
      )
    }
  ]

  return (
    <Table
      dataSource={books}
      columns={columns}
      rowKey="id"
      pagination={false}
      size="middle"
      style={{ background: 'transparent' }}
    />
  )
}

export default BookList
