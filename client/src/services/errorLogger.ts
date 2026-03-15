/**
 * Error Logger Service
 *
 * Centralized error logging service that captures and persists errors
 * to Supabase for monitoring and debugging purposes.
 *
 * Features:
 * - Queues errors locally to prevent data loss during network issues
 * - Batches error submissions to reduce API calls
 * - Falls back to localStorage if Supabase is unavailable
 * - Sanitizes sensitive data before logging
 *
 * The service is designed to be resilient - errors in the logger
 * itself should never crash the application.
 *
 * Data is stored in the 'error_logs' table in Supabase with the schema:
 * - id: uuid (auto-generated)
 * - type: string (error category)
 * - message: string (error message)
 * - stack: string (stack trace)
 * - metadata: jsonb (additional context)
 * - created_at: timestamp
 */

import { createClient, SupabaseClient } from '@supabase/supabase-js';

/**
 * Error log entry structure
 * Contains all relevant information for debugging
 */
export interface ErrorLogEntry {
  // Category of error (component_error, api_error, etc.)
  type: string;
  // Human-readable error message
  message: string;
  // JavaScript stack trace (optional)
  stack?: string;
  // React component stack (optional, for React errors)
  componentStack?: string;
  // Component name where error occurred
  componentName?: string;
  // ISO timestamp when error occurred
  timestamp: string;
  // Current page URL
  url?: string;
  // Browser user agent string
  userAgent?: string;
  // Error severity level
  severity?: 'low' | 'medium' | 'high' | 'critical';
  // Additional contextual data
  metadata?: Record<string, unknown>;
}

/**
 * Queue entry with retry information
 */
interface QueuedError {
  entry: ErrorLogEntry;
  attempts: number;
  addedAt: number;
}

/**
 * ErrorLogger Class
 *
 * Singleton service for logging errors to Supabase.
 * Implements a queue-based system to handle offline scenarios
 * and prevent data loss during network failures.
 */
class ErrorLogger {
  private supabase: SupabaseClient | null = null;
  private queue: QueuedError[] = [];
  private isProcessing = false;
  private readonly MAX_QUEUE_SIZE = 100;
  private readonly MAX_RETRY_ATTEMPTS = 3;
  private readonly BATCH_INTERVAL = 5000; // 5 seconds
  private readonly LOCAL_STORAGE_KEY = 'leadcore_error_queue';

  constructor() {
    this.initializeSupabase();
    this.loadQueueFromStorage();
    this.startBatchProcessor();
  }

  /**
   * Initialize Supabase client
   * Uses environment variables for configuration
   * Gracefully handles missing credentials
   */
  private initializeSupabase(): void {
    try {
      const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
      const supabaseKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

      // Only initialize if credentials are available
      // Missing credentials should not crash the app
      if (supabaseUrl && supabaseKey) {
        this.supabase = createClient(supabaseUrl, supabaseKey);
      } else {
        // Log to console in development for debugging
        console.warn(
          'ErrorLogger: Supabase credentials not configured. ' +
          'Errors will be stored locally only.'
        );
      }
    } catch (error) {
      // Silently fail - logging errors shouldn't crash the app
      console.error('ErrorLogger: Failed to initialize Supabase', error);
    }
  }

  /**
   * Load any queued errors from localStorage
   * Ensures errors aren't lost on page refresh
   */
  private loadQueueFromStorage(): void {
    try {
      const stored = localStorage.getItem(this.LOCAL_STORAGE_KEY);
      if (stored) {
        const parsed = JSON.parse(stored);
        if (Array.isArray(parsed)) {
          this.queue = parsed;
        }
      }
    } catch {
      // Ignore localStorage errors
    }
  }

  /**
   * Save current queue to localStorage
   * Called after queue modifications
   */
  private saveQueueToStorage(): void {
    try {
      localStorage.setItem(this.LOCAL_STORAGE_KEY, JSON.stringify(this.queue));
    } catch {
      // Ignore localStorage errors (quota exceeded, etc.)
    }
  }

  /**
   * Start the batch processor
   * Periodically attempts to flush queued errors to Supabase
   */
  private startBatchProcessor(): void {
    setInterval(() => {
      this.processQueue();
    }, this.BATCH_INTERVAL);
  }

  /**
   * Process queued errors
   * Attempts to send errors to Supabase in batches
   */
  private async processQueue(): Promise<void> {
    // Prevent concurrent processing
    if (this.isProcessing || this.queue.length === 0 || !this.supabase) {
      return;
    }

    this.isProcessing = true;

    try {
      // Take a batch of errors to process
      const batch = this.queue.slice(0, 10);
      const entries = batch.map(q => this.formatForSupabase(q.entry));

      // Attempt to insert into Supabase
      const { error } = await this.supabase
        .from('error_logs')
        .insert(entries);

      if (error) {
        // Increment retry counts
        batch.forEach(item => {
          item.attempts++;
        });

        // Remove items that exceeded max retries
        this.queue = this.queue.filter(item => item.attempts < this.MAX_RETRY_ATTEMPTS);
      } else {
        // Remove successfully sent items from queue
        this.queue = this.queue.slice(batch.length);
      }

      this.saveQueueToStorage();
    } catch {
      // Silently fail - don't crash on logging errors
    } finally {
      this.isProcessing = false;
    }
  }

  /**
   * Format error entry for Supabase storage
   * Sanitizes and structures data for database insertion
   */
  private formatForSupabase(entry: ErrorLogEntry): Record<string, unknown> {
    return {
      error_type: entry.type,
      message: this.sanitize(entry.message),
      stack_trace: this.sanitize(entry.stack || ''),
      component_name: entry.componentName || null,
      severity: entry.severity || 'medium',
      url: entry.url || null,
      user_agent: entry.userAgent || null,
      metadata: {
        componentStack: this.sanitize(entry.componentStack || ''),
        ...entry.metadata,
      },
      created_at: entry.timestamp,
    };
  }

  /**
   * Sanitize string to remove potentially sensitive data
   * Removes API keys, tokens, and other sensitive patterns
   */
  private sanitize(str: string): string {
    if (!str) return '';

    // Remove common sensitive patterns
    return str
      .replace(/api[_-]?key[=:]\s*['"]?[\w-]+['"]?/gi, 'api_key=[REDACTED]')
      .replace(/token[=:]\s*['"]?[\w-]+['"]?/gi, 'token=[REDACTED]')
      .replace(/password[=:]\s*['"]?[^'"&\s]+['"]?/gi, 'password=[REDACTED]')
      .replace(/Bearer\s+[\w-]+/gi, 'Bearer [REDACTED]')
      .slice(0, 10000); // Limit length
  }

  /**
   * Public method to log an error
   *
   * Adds the error to the queue for processing.
   * Designed to never throw - errors in logging
   * should not affect the application.
   *
   * @param entry - Error log entry to record
   *
   * @example
   * errorLogger.logError({
   *   type: 'api_error',
   *   message: 'Failed to fetch leads',
   *   timestamp: new Date().toISOString(),
   * });
   */
  public logError(entry: ErrorLogEntry): void {
    try {
      // Also log to console in development
      if (import.meta.env.DEV) {
        console.error('[ErrorLogger]', entry.type, entry.message);
      }

      // Don't exceed queue size limit
      if (this.queue.length >= this.MAX_QUEUE_SIZE) {
        // Remove oldest items
        this.queue = this.queue.slice(-this.MAX_QUEUE_SIZE + 10);
      }

      // Add to queue
      this.queue.push({
        entry,
        attempts: 0,
        addedAt: Date.now(),
      });

      this.saveQueueToStorage();

      // Try to process immediately if Supabase is available
      if (this.supabase && !this.isProcessing) {
        this.processQueue();
      }
    } catch {
      // Never throw from the logger
    }
  }

  /**
   * Log an API error with additional context
   * Convenience method for API-related errors
   */
  public logApiError(
    endpoint: string,
    error: Error,
    requestData?: unknown
  ): void {
    this.logError({
      type: 'api_error',
      message: error.message,
      stack: error.stack,
      timestamp: new Date().toISOString(),
      url: window.location.href,
      metadata: {
        endpoint,
        requestData: requestData ? JSON.stringify(requestData).slice(0, 1000) : undefined,
      },
    });
  }
}

// Export singleton instance
// This ensures all parts of the app use the same logger instance
export const errorLogger = new ErrorLogger();
