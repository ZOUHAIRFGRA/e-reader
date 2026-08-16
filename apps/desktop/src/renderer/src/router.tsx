import { createHashRouter } from 'react-router'
import App from './App'
import LibraryPage from '@core/pages/LibraryPage'
import ReaderPage from '@core/pages/ReaderPage'
import SettingsPage from '@core/pages/SettingsPage'
import NotFound from '@core/pages/NotFound'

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
