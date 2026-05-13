import React, { useEffect } from 'react'
import { Routes, Route, useNavigate, useLocation } from 'react-router-dom'
import { Layout, Menu, ConfigProvider, theme as antTheme } from 'antd'
import {
  BookOutlined,
  ReadOutlined,
  SettingOutlined,
  ImportOutlined,
  ExportOutlined
} from '@ant-design/icons'
import BookshelfPage from './pages/BookshelfPage'
import ReaderPage from './pages/ReaderPage'
import SettingsPage from './pages/SettingsPage'
import { useBookStore, useCategoryStore, useSettingsStore } from './store'

const { Sider, Content } = Layout

const App: React.FC = () => {
  const navigate = useNavigate()
  const location = useLocation()
  const fetchBooks = useBookStore((s) => s.fetchBooks)
  const fetchCategories = useCategoryStore((s) => s.fetchCategories)
  const { settings, fetchSettings } = useSettingsStore()

  useEffect(() => {
    fetchSettings()
    fetchCategories()
    fetchBooks()
  }, [])

  // 读取设置中的主题
  const currentTheme = settings.theme

  // 菜单项
  const menuItems = [
    {
      key: '/',
      icon: <BookOutlined />,
      label: '书架'
    },
    {
      key: '/settings',
      icon: <SettingOutlined />,
      label: '设置'
    }
  ]

  // 判断当前路径
  const selectedKey = location.pathname === '/' ? '/' : 
    location.pathname.startsWith('/reader') ? '' :
    location.pathname

  // 判断是否在阅读页面（隐藏侧边栏）
  const isReader = location.pathname.startsWith('/reader')

  if (isReader) {
    return (
      <Routes>
        <Route path="/reader/:id" element={<ReaderPage />} />
      </Routes>
    )
  }

  return (
    <ConfigProvider
      theme={{
        algorithm: currentTheme === 'dark' ? antTheme.darkAlgorithm : antTheme.defaultAlgorithm
      }}
    >
      <Layout style={{ height: '100vh' }}>
        <Sider width={200} theme={currentTheme === 'dark' ? 'dark' : 'light'}>
          <div style={{
            height: 64,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            borderBottom: '1px solid rgba(0,0,0,0.06)',
            fontWeight: 'bold',
            fontSize: 18,
            color: currentTheme === 'dark' ? '#fff' : '#1677ff'
          }}>
            <ReadOutlined style={{ marginRight: 8 }} />
            图书阅读器
          </div>
          <Menu
            mode="inline"
            selectedKeys={[selectedKey || '/']}
            items={[
              ...menuItems,
              { type: 'divider' },
              {
                key: 'import',
                icon: <ImportOutlined />,
                label: '导入图书',
                onClick: async () => {
                  const res = await window.electronAPI.importBooks()
                  if (res.success && res.data && res.data.length > 0) {
                    useBookStore.getState().addBooks(res.data)
                  }
                }
              },
              {
                key: 'export',
                icon: <ExportOutlined />,
                label: '导出数据',
                onClick: () => window.electronAPI.exportData()
              },
              {
                key: 'import-data',
                icon: <ImportOutlined />,
                label: '导入数据',
                onClick: async () => {
                  await window.electronAPI.importData()
                  fetchBooks()
                }
              }
            ]}
            onClick={({ key }) => {
              if (key === 'import' || key === 'export' || key === 'import-data') return
              navigate(key)
            }}
            style={{ borderRight: 0 }}
          />
        </Sider>
        <Layout>
          <Content style={{
            padding: 0,
            overflow: 'auto',
            background: currentTheme === 'dark' ? '#141414' : '#f5f5f5'
          }}>
            <Routes>
              <Route path="/" element={<BookshelfPage />} />
              <Route path="/settings" element={<SettingsPage />} />
            </Routes>
          </Content>
        </Layout>
      </Layout>
    </ConfigProvider>
  )
}

export default App
