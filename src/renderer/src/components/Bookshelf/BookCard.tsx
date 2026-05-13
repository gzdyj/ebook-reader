import React from 'react'
import { Card, Tag, Progress, Typography } from 'antd'
import { FilePdfOutlined, FileTextOutlined, BookOutlined, EditOutlined, DeleteOutlined } from '@ant-design/icons'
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

const getFormatIcon = (format: string) => {
  switch (format) {
    case 'pdf': return <FilePdfOutlined style={{ color: '#f5222d', fontSize: 48 }} />
    case 'epub': return <BookOutlined style={{ color: '#722ed1', fontSize: 48 }} />
    case 'txt': return <FileTextOutlined style={{ color: '#52c41a', fontSize: 48 }} />
    default: return <BookOutlined style={{ fontSize: 48 }} />
  }
}

interface BookCardProps {
  book: Book
  onOpen: (book: Book) => void
  onEdit: (book: Book) => void
  onDelete: (book: Book) => void
}

const BookCard: React.FC<BookCardProps> = ({ book, onOpen, onEdit, onDelete }) => {
  return (
    <Card
      hoverable
      className="fade-in"
      style={{ borderRadius: 8, overflow: 'hidden' }}
      cover={
        <div
          style={{
            height: 220,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            background: book.cover
              ? `url(${book.cover}) center/cover no-repeat`
              : 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
            cursor: 'pointer'
          }}
          onClick={() => onOpen(book)}
        >
          {!book.cover && getFormatIcon(book.format)}
        </div>
      }
      actions={[
        <EditOutlined key="edit" onClick={() => onEdit(book)} />,
        <DeleteOutlined key="delete" onClick={() => onDelete(book)} />,
        <BookOutlined key="open" onClick={() => onOpen(book)} />
      ]}
    >
      <Card.Meta
        title={
          <Text ellipsis style={{ maxWidth: 160, fontSize: 14 }}>{book.title}</Text>
        }
        description={
          <div>
            <Text type="secondary" style={{ fontSize: 12 }}>{book.author}</Text>
            <div style={{ marginTop: 4, display: 'flex', alignItems: 'center', gap: 6 }}>
              <Tag color="blue" style={{ fontSize: 11, marginRight: 0 }}>{book.format.toUpperCase()}</Tag>
              <Text type="secondary" style={{ fontSize: 11 }}>{formatFileSize(book.fileSize)}</Text>
            </div>
            {(book.progress ?? 0) > 0 && (
              <div style={{ marginTop: 4 }}>
                <Progress
                  percent={Math.round(book.progress)}
                  size="small"
                  format={(pct) => `${Math.round(pct || 0)}%`}
                />
                {book.lastReadAt && (
                  <Text type="secondary" style={{ fontSize: 10 }}>
                    上次: {formatDate(book.lastReadAt)}
                  </Text>
                )}
              </div>
            )}
          </div>
        }
      />
    </Card>
  )
}

export default BookCard
