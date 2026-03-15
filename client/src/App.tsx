/**
 * App Component - Application Root
 *
 * This is the main application component that sets up:
 * - Data Provider for state management
 * - React Router for navigation
 * - Page-level error boundaries for crash prevention
 *
 * Error Boundary Strategy:
 * Each page is wrapped in its own ErrorBoundary so that errors
 * in one page don't crash the entire application. Users can
 * still navigate to other pages even if one page fails.
 *
 * Route Structure:
 * / - Dashboard (metrics overview)
 * /leads - Lead management table with conversation view
 * /settings - Business configuration
 */

import { BrowserRouter, Routes, Route } from 'react-router-dom';
import { DataProvider } from './context/DataContext';
import { Layout } from './components/layout/Layout';
import { Dashboard } from './pages/Dashboard';
import { Leads } from './pages/Leads';
import { Settings } from './pages/Settings';
import { ErrorBoundary } from './components/error/ErrorBoundary';

/**
 * App Component
 *
 * Root component that configures providers and routing.
 * Error boundaries are placed at the page level to isolate
 * crashes and allow recovery without full page refresh.
 */
function App() {
  return (
    <DataProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<Layout />}>
            {/* Dashboard Page - wrapped in error boundary */}
            <Route
              index
              element={
                <ErrorBoundary componentName="Dashboard">
                  <Dashboard />
                </ErrorBoundary>
              }
            />

            {/* Leads Page - wrapped in error boundary */}
            <Route
              path="leads"
              element={
                <ErrorBoundary componentName="Leads">
                  <Leads />
                </ErrorBoundary>
              }
            />

            {/* Settings Page - wrapped in error boundary */}
            <Route
              path="settings"
              element={
                <ErrorBoundary componentName="Settings">
                  <Settings />
                </ErrorBoundary>
              }
            />
          </Route>
        </Routes>
      </BrowserRouter>
    </DataProvider>
  );
}

export default App;
