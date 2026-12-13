import { useCallback, useEffect, useState } from 'react'
import { Outlet, useLocation } from 'react-router-dom'
import IconSprite from '../../common/Icon/IconSprite.jsx'
import NotificationsDrawer from '../../domain/NotificationsDrawer/NotificationsDrawer.jsx'
import QuickSearch from '../../domain/QuickSearch/QuickSearch.jsx'
import Rail from '../Rail/Rail.jsx'
import Sidebar from '../Sidebar/Sidebar.jsx'
import Topbar from '../Topbar/Topbar.jsx'
import BottomNav from '../BottomNav/BottomNav.jsx'
import FloatingHelp from '../FloatingHelp/FloatingHelp.jsx'
import styles from './Layout.module.css'

function Layout() {
  const location = useLocation()
  // Навигация закрывается сама при смене маршрута: состояние привязано к пути.
  const [nav, setNav] = useState({ open: false, path: location.pathname })
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false)
  // Палитра открывается поверх любого маршрута; при смене пути она закрывается сама.
  const [search, setSearch] = useState({ open: false, path: location.pathname })
  const navOpen = nav.open && nav.path === location.pathname
  const searchOpen = search.open && search.path === location.pathname

  const openNav = () => setNav({ open: true, path: location.pathname })
  const closeNav = () => setNav((prev) => ({ ...prev, open: false }))
  const toggleSidebar = () => setSidebarCollapsed((prev) => !prev)
  const openSearch = useCallback(
    () => setSearch({ open: true, path: location.pathname }),
    [location.pathname],
  )
  const closeSearch = useCallback(() => setSearch((prev) => ({ ...prev, open: false })), [])

  // Глобальный шорткат ⌘K / Ctrl+K открывает палитру поиска (эталон v4).
  useEffect(() => {
    const handleKeyDown = (event) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault()
        setSearch((prev) =>
          prev.open && prev.path === location.pathname
            ? { ...prev, open: false }
            : { open: true, path: location.pathname },
        )
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [location.pathname])

  return (
    <div className={`${styles.app}${sidebarCollapsed ? ` ${styles.collapsed}` : ''}`}>
      <IconSprite />
      <Rail />
      <Sidebar open={navOpen} onClose={closeNav} onToggle={toggleSidebar} collapsed={sidebarCollapsed} />
      {navOpen && (
        <button
          type="button"
          className={styles.backdrop}
          onClick={closeNav}
          aria-label="Закрыть навигацию"
        />
      )}
      <div className={styles.main}>
        <Topbar
          onMenu={openNav}
          onToggleSidebar={toggleSidebar}
          sidebarCollapsed={sidebarCollapsed}
          onOpenSearch={openSearch}
        />
        <main className={styles.content}>
          <div className={styles.inner}>
            <Outlet />
          </div>
        </main>
      </div>
      <BottomNav />
      <NotificationsDrawer />
      {searchOpen && <QuickSearch onClose={closeSearch} />}
      <FloatingHelp />
    </div>
  )
}

export default Layout
