import { createHashRouter } from 'react-router'
import App from './App'
import LibraryPage from '@core/pages/LibraryPage'
import ReaderPage from '@core/pages/ReaderPage'
import SettingsPage from '@core/pages/SettingsPage'
import NotFound from '@core/pages/NotFound'

// HashRouter here too, matching desktop — sidesteps needing an SPA-fallback
// rewrite rule in Caddy for deep links (Phase F), and there's no public/SEO
// surface on an installed, authenticated PWA that would want real paths.
export const router = createHashRouter([
  {
    path: '/',
    element: <App />,
    children: [
      { index: true, element: <LibraryPage /> },
      { path: 'read/:bookId', element: <ReaderPage /> },
      { path: 'settings', element: <SettingsPage /> },
      { path: '*', element: <NotFound /> }
    ]
  }
])
