import React from 'react'
import { Empty } from 'antd'
import BookCard from './BookCard'
import type { Book } from '../../../../shared/types'

interface BookGridProps {
  books: Book[]
  onOpen: (book: Book) => void
  onEdit: (book: Book) => void
  onDelete: (book: Book) => void
}

const BookGrid: React.FC<BookGridProps> = ({ books, onOpen, onEdit, onDelete }) => {
  if (books.length === 0) {
    return null
  }

  return (
    <div style={{
      display: 'grid',
      gridTemplateColumns: 'repeat(auto-fill, minmax(200px, 1fr))',
      gap: 20
    }}>
      {books.map((book) => (
        <BookCard
          key={book.id}
          book={book}
          onOpen={onOpen}
          onEdit={onEdit}
          onDelete={onDelete}
        />
      ))}
    </div>
  )
}

export default BookGrid
