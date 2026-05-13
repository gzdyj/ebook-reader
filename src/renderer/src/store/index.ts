import { create } from 'zustand'
import type { Book, Bookmark, Annotation, Category, AppSettings } from '../../../shared/types'

// ============ 图书 Store ============

interface BookStore {
  books: Book[]
  loading: boolean
  currentBook: Book | null
  fetchBooks: (categoryId?: string) => Promise<void>
  setCurrentBook: (book: Book | null) => void
  addBooks: (books: Book[]) => void
  removeBook: (id: string) => void
  updateBook: (id: string, data: Partial<Book>) => void
}

export const useBookStore = create<BookStore>((set, get) => ({
  books: [],
  loading: false,
  currentBook: null,

  fetchBooks: async (categoryId?: string) => {
    set({ loading: true })
    try {
      const res = await window.electronAPI.getBooks(categoryId)
      if (res.success) {
        set({ books: res.data! })
      }
    } catch (e) {
      console.error('获取图书列表失败:', e)
    } finally {
      set({ loading: false })
    }
  },

  setCurrentBook: (book) => set({ currentBook: book }),

  addBooks: (newBooks) => {
    set((state) => ({
      books: [...newBooks, ...state.books]
    }))
  },

  removeBook: (id) => {
    set((state) => ({
      books: state.books.filter((b) => b.id !== id)
    }))
  },

  updateBook: (id, data) => {
    set((state) => ({
      books: state.books.map((b) =>
        b.id === id ? { ...b, ...data } : b
      )
    }))
  }
}))

// ============ 分类 Store ============

interface CategoryStore {
  categories: Category[]
  currentCategory: string
  fetchCategories: () => Promise<void>
  setCurrentCategory: (id: string) => void
}

export const useCategoryStore = create<CategoryStore>((set) => ({
  categories: [],
  currentCategory: 'cat-all',

  fetchCategories: async () => {
    try {
      const res = await window.electronAPI.getCategories()
      if (res.success) {
        set({ categories: res.data! })
      }
    } catch (e) {
      console.error('获取分类失败:', e)
    }
  },

  setCurrentCategory: (id) => set({ currentCategory: id })
}))

// ============ 书签 Store ============

interface BookmarkStore {
  bookmarks: Bookmark[]
  fetchBookmarks: (bookId: string) => Promise<void>
  addBookmark: (bookmark: Omit<Bookmark, 'id' | 'createdAt'>) => Promise<boolean>
  removeBookmark: (id: string) => Promise<void>
}

export const useBookmarkStore = create<BookmarkStore>((set) => ({
  bookmarks: [],

  fetchBookmarks: async (bookId) => {
    try {
      const res = await window.electronAPI.getBookmarks(bookId)
      if (res.success) {
        set({ bookmarks: res.data! })
      }
    } catch (e) {
      console.error('获取书签失败:', e)
    }
  },

  addBookmark: async (bookmark) => {
    try {
      const res = await window.electronAPI.addBookmark(bookmark)
      if (res.success) {
        set((state) => ({ bookmarks: [res.data!, ...state.bookmarks] }))
        return true
      }
    } catch (e) {
      console.error('添加书签失败:', e)
    }
    return false
  },

  removeBookmark: async (id) => {
    try {
      await window.electronAPI.deleteBookmark(id)
      set((state) => ({ bookmarks: state.bookmarks.filter((b) => b.id !== id) }))
    } catch (e) {
      console.error('删除书签失败:', e)
    }
  }
}))

// ============ 笔记 Store ============

interface AnnotationStore {
  annotations: Annotation[]
  fetchAnnotations: (bookId: string) => Promise<void>
  addAnnotation: (annotation: Omit<Annotation, 'id' | 'createdAt' | 'updatedAt'>) => Promise<boolean>
  removeAnnotation: (id: string) => Promise<void>
}

export const useAnnotationStore = create<AnnotationStore>((set) => ({
  annotations: [],

  fetchAnnotations: async (bookId) => {
    try {
      const res = await window.electronAPI.getAnnotations(bookId)
      if (res.success) {
        set({ annotations: res.data! })
      }
    } catch (e) {
      console.error('获取笔记失败:', e)
    }
  },

  addAnnotation: async (annotation) => {
    try {
      const res = await window.electronAPI.addAnnotation(annotation)
      if (res.success) {
        set((state) => ({ annotations: [res.data!, ...state.annotations] }))
        return true
      }
    } catch (e) {
      console.error('添加笔记失败:', e)
    }
    return false
  },

  removeAnnotation: async (id) => {
    try {
      await window.electronAPI.deleteAnnotation(id)
      set((state) => ({ annotations: state.annotations.filter((a) => a.id !== id) }))
    } catch (e) {
      console.error('删除笔记失败:', e)
    }
  }
}))

// ============ 设置 Store ============

interface SettingsStore {
  settings: AppSettings
  loading: boolean
  fetchSettings: () => Promise<void>
  saveSetting: (key: string, value: any) => Promise<void>
  updateSettings: (partial: Partial<AppSettings>) => void
}

export const useSettingsStore = create<SettingsStore>((set, get) => ({
  settings: {
    theme: 'light',
    fontSize: 16,
    fontFamily: 'default',
    lineHeight: 1.8,
    pageWidth: 'medium',
    backgroundBrightness: 0.85,
    autoScrollSpeed: 0,
    language: 'zh-CN',
    exportPath: ''
  },
  loading: false,

  fetchSettings: async () => {
    set({ loading: true })
    try {
      const res = await window.electronAPI.getSettings()
      if (res.success && res.data) {
        set({ settings: { ...get().settings, ...res.data } })
      }
    } catch (e) {
      console.error('获取设置失败:', e)
    } finally {
      set({ loading: false })
    }
  },

  saveSetting: async (key, value) => {
    try {
      await window.electronAPI.saveSetting(key, value)
      set((state) => ({
        settings: { ...state.settings, [key]: value }
      }))
    } catch (e) {
      console.error('保存设置失败:', e)
    }
  },

  updateSettings: (partial) => {
    set((state) => ({
      settings: { ...state.settings, ...partial }
    }))
  }
}))
