/**
 * Application Entry Point
 *
 * This file bootstraps the React application and sets up
 * the top-level error handling infrastructure.
 *
 * Error Handling Strategy:
 * 1. AppErrorBoundary catches React component errors
 * 2. Global window.onerror catches unhandled JS errors
 * 3. window.onunhandledrejection catches Promise rejections
 *
 * All errors are logged to Supabase via errorLogger service
 * for monitoring and debugging purposes.
 */

import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './index.css';
import App from './App';
import { AppErrorBoundary } from './components/error/AppErrorBoundary';
import { errorLogger } from './services/errorLogger';

/**
 * Setup global error handlers
 *
 * These handlers catch errors that occur outside of React's
 * component tree (e.g., async code, event handlers).
 */
function setupGlobalErrorHandlers(): void {
  // Catch unhandled JavaScript errors
  window.onerror = (message, source, lineno, colno, error) => {
    errorLogger.logError({
      type: 'unhandled_error',
      message: String(message),
      stack: error?.stack,
      timestamp: new Date().toISOString(),
      url: window.location.href,
      userAgent: navigator.userAgent,
      metadata: {
        source,
        lineno,
        colno,
      },
    });
    // Return false to allow default browser error handling
    return false;
  };

  // Catch unhandled Promise rejections
  window.onunhandledrejection = (event) => {
    const error = event.reason;
    errorLogger.logError({
      type: 'unhandled_rejection',
      message: error?.message || String(error),
      stack: error?.stack,
      timestamp: new Date().toISOString(),
      url: window.location.href,
      userAgent: navigator.userAgent,
    });
  };
}

// Initialize global error handlers before rendering
setupGlobalErrorHandlers();

// Get the root element and render the app
const rootElement = document.getElementById('root');

if (!rootElement) {
  throw new Error('Root element not found. Check index.html for <div id="root">');
}

createRoot(rootElement).render(
  <StrictMode>
    <AppErrorBoundary>
      <App />
    </AppErrorBoundary>
  </StrictMode>
);
