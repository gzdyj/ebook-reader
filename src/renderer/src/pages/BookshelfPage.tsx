import React, { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Tag, Empty, Spin, Modal, Input, Form, Select, message, Button, Progress, Typography, Space, Tooltip } from 'antd'
import {
  PlusOutlined,
  AppstoreOutlined,
  UnorderedListOutlined,
  ImportOutlined,
  FolderAddOutlined,
  BookOutlined,
  SearchOutlined
} from '@ant-design/icons'
import BookGrid from '../components/Bookshelf/BookGrid'
import BookList from '../components/Bookshelf/BookList'
import ImportDialog from '../components/Bookshelf/ImportDialog'
import { useBookStore, useCategoryStore } from '../store'
import type { Book } from '../../../shared/types'

const { Text, Title } = Typography

type ViewMode = 'grid' | 'list'

const BookshelfPage: React.FC = () => {
  const navigate = useNavigate()
  const { books, loading, fetchBooks, removeBook, updateBook } = useBookStore()
  const { categories, currentCategory, setCurrentCategory, fetchCategories } = useCategoryStore()

  const [viewMode, setViewMode] = useState<ViewMode>('grid')
  const [importDialogOpen, setImportDialogOpen] = useState(false)
  const [editModalOpen, setEditModalOpen] = useState(false)
  const [editingBook, setEditingBook] = useState<Book | null>(null)
  const [editForm] = Form.useForm()
  const [addCategoryModal, setAddCategoryModal] = useState(false)
  const [categoryForm] = Form.useForm()

  useEffect(() => {
    fetchBooks()
  }, [])

  useEffect(() => {
    fetchBooks(currentCategory === 'cat-all' ? undefined : currentCategory)
  }, [currentCategory])

  const handleOpenBook = (book: Book) => {
    navigate(`/reader/${book.id}`)
  }

  const handleDeleteBook = (book: Book) => {
    Modal.confirm({
      title: '确认删除',
      content: `确定要删除"${book.title}"吗？相关的书签和笔记也将被删除。`,
      okText: '删除',
      okType: 'danger',
      cancelText: '取消',
      onOk: async () => {
        await window.electronAPI.deleteBook(book.id)
        removeBook(book.id)
        message.success('删除成功')
      }
    })
  }

  const handleEditBook = (book: Book) => {
    setEditingBook(book)
    editForm.setFieldsValue({
      title: book.title,
      author: book.author,
      description: book.description,
      category: book.category
    })
    setEditModalOpen(true)
  }

  const handleSaveEdit = async () => {
    if (!editingBook) return
    try {
      const values = await editForm.validateFields()
      await window.electronAPI.updateBookMeta(editingBook.id, values)
      updateBook(editingBook.id, values)
      message.success('更新成功')
      setEditModalOpen(false)
    } catch (e) {
      console.error('保存失败:', e)
    }
  }

  const handleAddCategory = async () => {
    try {
      const values = await categoryForm.validateFields()
      const res = await window.electronAPI.addCategory(values.name, values.color)
      if (res.success) {
        message.success('分类已添加')
        fetchCategories()
        setAddCategoryModal(false)
        categoryForm.resetFields()
      }
    } catch (e) {
      console.error('添加分类失败:', e)
    }
  }

  const handleDeleteCategory = (catId: string) => {
    if (catId.startsWith('cat-')) {
      message.warning('系统默认分类不可删除')
      return
    }
    Modal.confirm({
      title: '确认删除分类',
      content: '删除分类后，该分类下的图书将变为"未分类"状态。',
      okText: '删除',
      okType: 'danger',
      cancelText: '取消',
      onOk: async () => {
        await window.electronAPI.deleteCategory(catId)
        fetchCategories()
        if (currentCategory === catId) {
          setCurrentCategory('cat-all')
        }
        message.success('分类已删除')
      }
    })
  }

  // 获取当前分类下图书数量
  const getCategoryBookCount = (catId: string): number => {
    if (catId === 'cat-all') return useBookStore.getState().books.length
    return useBookStore.getState().books.filter(b => b.category === catId).length
  }

  return (
    <div style={{ padding: 24, height: '100%', display: 'flex', flexDirection: 'column' }}>
      {/* 顶部工具栏 */}
      <div style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        marginBottom: 16,
        flexWrap: 'wrap',
        gap: 8
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flex: 1, flexWrap: 'wrap' }}>
          {/* 分类标签 */}
          {categories.map((cat) => (
            <Tag
              key={cat.id}
              color={currentCategory === cat.id ? cat.color : undefined}
              style={{
                cursor: 'pointer',
                padding: '2px 10px',
                fontSize: 13,
                border: currentCategory === cat.id ? `2px solid ${cat.color}` : '1px solid #d9d9d9',
                userSelect: 'none'
              }}
              closable={!cat.id.startsWith('cat-') && currentCategory === cat.id}
              onClose={(e) => {
                e.preventDefault()
                handleDeleteCategory(cat.id)
              }}
              onClick={() => setCurrentCategory(cat.id)}
            >
              {cat.name}
              <Text style={{ marginLeft: 4, fontSize: 11, opacity: 0.7 }}>
                ({getCategoryBookCount(cat.id)})
              </Text>
            </Tag>
          ))}
          <Tooltip title="新建分类">
            <Button
              type="dashed"
              size="small"
              icon={<FolderAddOutlined />}
              onClick={() => setAddCategoryModal(true)}
            />
          </Tooltip>
        </div>

        <Space>
          <Button
            icon={<ImportOutlined />}
            type="primary"
            onClick={() => setImportDialogOpen(true)}
          >
            导入
          </Button>
          <Tooltip title="网格视图">
            <Button
              type={viewMode === 'grid' ? 'primary' : 'default'}
              icon={<AppstoreOutlined />}
              size="small"
              onClick={() => setViewMode('grid')}
            />
          </Tooltip>
          <Tooltip title="列表视图">
            <Button
              type={viewMode === 'list' ? 'primary' : 'default'}
              icon={<UnorderedListOutlined />}
              size="small"
              onClick={() => setViewMode('list')}
            />
          </Tooltip>
        </Space>
      </div>

      {/* 图书内容区 */}
      <div style={{ flex: 1, overflow: 'auto' }}>
        {loading ? (
          <div style={{ textAlign: 'center', padding: 80 }}>
            <Spin size="large" tip="加载中..." />
          </div>
        ) : books.length === 0 ? (
          <div style={{ textAlign: 'center', padding: 80 }}>
            <Empty
              description={
                <div>
                  <Text type="secondary" style={{ fontSize: 16 }}>书架空空如也</Text>
                  <br />
                  <Text type="secondary" style={{ fontSize: 13 }}>点击上方「导入」按钮或拖拽电子书到窗口开始阅读</Text>
                </div>
              }
              image={Empty.PRESENTED_IMAGE_SIMPLE}
            >
              <Button
                type="primary"
                icon={<ImportOutlined />}
                onClick={() => setImportDialogOpen(true)}
                style={{ marginTop: 12 }}
              >
                导入第一本图书
              </Button>
            </Empty>
          </div>
        ) : viewMode === 'grid' ? (
          <BookGrid
            books={books}
            onOpen={handleOpenBook}
            onEdit={handleEditBook}
            onDelete={handleDeleteBook}
          />
        ) : (
          <BookList
            books={books}
            onOpen={handleOpenBook}
            onEdit={handleEditBook}
            onDelete={handleDeleteBook}
          />
        )}
      </div>

      {/* 导入对话框 */}
      <ImportDialog
        open={importDialogOpen}
        onClose={() => setImportDialogOpen(false)}
      />

      {/* 编辑弹窗 */}
      <Modal
        title={<span><BookOutlined style={{ marginRight: 8 }} />编辑图书信息</span>}
        open={editModalOpen}
        onOk={handleSaveEdit}
        onCancel={() => setEditModalOpen(false)}
        okText="保存"
        cancelText="取消"
      >
        <Form form={editForm} layout="vertical">
          <Form.Item name="title" label="书名" rules={[{ required: true, message: '请输入书名' }]}>
            <Input />
          </Form.Item>
          <Form.Item name="author" label="作者">
            <Input />
          </Form.Item>
          <Form.Item name="description" label="简介">
            <Input.TextArea rows={3} />
          </Form.Item>
          <Form.Item name="category" label="分类">
            <Select allowClear placeholder="选择分类">
              {categories.filter(c => !c.id.startsWith('cat-')).map(c => (
                <Select.Option key={c.id} value={c.id}>{c.name}</Select.Option>
              ))}
            </Select>
          </Form.Item>
        </Form>
      </Modal>

      {/* 添加分类弹窗 */}
      <Modal
        title={<span><FolderAddOutlined style={{ marginRight: 8 }} />新建分类</span>}
        open={addCategoryModal}
        onOk={handleAddCategory}
        onCancel={() => { setAddCategoryModal(false); categoryForm.resetFields() }}
        okText="添加"
        cancelText="取消"
      >
        <Form form={categoryForm} layout="vertical">
          <Form.Item name="name" label="分类名称" rules={[{ required: true, message: '请输入分类名称' }]}>
            <Input placeholder="例如：科幻、文学" />
          </Form.Item>
          <Form.Item name="color" label="颜色" initialValue="#1890ff">
            <Select>
              <Select.Option value="#1890ff">蓝色</Select.Option>
              <Select.Option value="#f5222d">红色</Select.Option>
              <Select.Option value="#52c41a">绿色</Select.Option>
              <Select.Option value="#faad14">黄色</Select.Option>
              <Select.Option value="#722ed1">紫色</Select.Option>
              <Select.Option value="#13c2c2">青色</Select.Option>
              <Select.Option value="#eb2f96">粉色</Select.Option>
              <Select.Option value="#ff7a45">橙色</Select.Option>
            </Select>
          </Form.Item>
        </Form>
      </Modal>
    </div>
  )
}

export default BookshelfPage
