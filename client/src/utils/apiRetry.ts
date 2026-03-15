/**
 * API Retry Utility
 *
 * Provides robust retry logic for API calls with exponential backoff.
 * This prevents transient failures from crashing the application and
 * improves reliability of external service integrations.
 *
 * Features:
 * - Configurable retry count and delays
 * - Exponential backoff to prevent server overload
 * - Automatic error logging on final failure
 * - Support for custom retry conditions
 *
 * Usage:
 * const data = await retryFetch('/api/leads', { maxRetries: 3 });
 */

import { errorLogger } from '../services/errorLogger';

/**
 * Configuration options for retry behavior
 */
export interface RetryOptions {
  // Maximum number of retry attempts (default: 3)
  maxRetries?: number;
  // Initial delay between retries in ms (default: 1000)
  initialDelay?: number;
  // Multiplier for exponential backoff (default: 2)
  backoffMultiplier?: number;
  // Maximum delay cap in ms (default: 10000)
  maxDelay?: number;
  // Custom function to determine if error is retryable
  shouldRetry?: (error: Error, attempt: number) => boolean;
  // Called on each retry attempt for logging/UI updates
  onRetry?: (attempt: number, error: Error) => void;
}

/**
 * Default retry configuration
 */
const DEFAULT_OPTIONS: Required<RetryOptions> = {
  maxRetries: 3,
  initialDelay: 1000,
  backoffMultiplier: 2,
  maxDelay: 10000,
  shouldRetry: () => true,
  onRetry: () => {},
};

/**
 * Sleep utility for implementing delays
 */
function sleep(ms: number): Promise<void> {
  return new Promise(resolve => setTimeout(resolve, ms));
}

/**
 * Calculate delay with exponential backoff
 * Ensures delay doesn't exceed maxDelay
 */
function calculateDelay(
  attempt: number,
  initialDelay: number,
  multiplier: number,
  maxDelay: number
): number {
  const delay = initialDelay * Math.pow(multiplier, attempt);
  return Math.min(delay, maxDelay);
}

/**
 * Generic retry wrapper for async functions
 *
 * Wraps any async function with retry logic. On failure,
 * automatically retries with exponential backoff until
 * maxRetries is reached or shouldRetry returns false.
 *
 * @param fn - Async function to execute with retries
 * @param options - Retry configuration options
 * @returns Promise resolving to function result or rejecting after all retries
 *
 * @example
 * const result = await retryAsync(
 *   () => fetchUserData(userId),
 *   { maxRetries: 3, initialDelay: 500 }
 * );
 */
export async function retryAsync<T>(
  fn: () => Promise<T>,
  options: RetryOptions = {}
): Promise<T> {
  const config = { ...DEFAULT_OPTIONS, ...options };
  let lastError: Error = new Error('Unknown error');

  for (let attempt = 0; attempt <= config.maxRetries; attempt++) {
    try {
      // Attempt to execute the function
      return await fn();
    } catch (error) {
      lastError = error instanceof Error ? error : new Error(String(error));

      // Check if we should retry
      const isLastAttempt = attempt === config.maxRetries;
      const shouldRetry = !isLastAttempt && config.shouldRetry(lastError, attempt);

      if (!shouldRetry) {
        break;
      }

      // Calculate delay with exponential backoff
      const delay = calculateDelay(
        attempt,
        config.initialDelay,
        config.backoffMultiplier,
        config.maxDelay
      );

      // Notify caller of retry
      config.onRetry(attempt + 1, lastError);

      // Wait before next attempt
      await sleep(delay);
    }
  }

  // Log the final failure
  errorLogger.logError({
    type: 'api_retry_exhausted',
    message: lastError.message,
    stack: lastError.stack,
    timestamp: new Date().toISOString(),
    url: window.location.href,
    metadata: {
      maxRetries: config.maxRetries,
      initialDelay: config.initialDelay,
    },
  });

  throw lastError;
}

/**
 * Retry wrapper specifically for fetch requests
 *
 * Provides fetch-specific retry logic including:
 * - Automatic retry on network errors
 * - Retry on 5xx server errors
 * - No retry on 4xx client errors (except 429)
 *
 * @param url - URL to fetch
 * @param fetchOptions - Standard fetch options
 * @param retryOptions - Retry configuration options
 * @returns Promise resolving to fetch Response
 *
 * @example
 * const response = await retryFetch('/api/leads', {
 *   method: 'POST',
 *   body: JSON.stringify(data)
 * });
 */
export async function retryFetch(
  url: string,
  fetchOptions: RequestInit = {},
  retryOptions: RetryOptions = {}
): Promise<Response> {
  const shouldRetryFetch = (error: Error): boolean => {
    // Always retry network errors
    if (error.name === 'TypeError' && error.message.includes('fetch')) {
      return true;
    }
    return true;
  };

  return retryAsync(
    async () => {
      const response = await fetch(url, fetchOptions);

      // Throw on server errors to trigger retry
      if (response.status >= 500) {
        throw new Error(`Server error: ${response.status} ${response.statusText}`);
      }

      // Retry on rate limiting
      if (response.status === 429) {
        throw new Error('Rate limited - retrying');
      }

      // Don't retry client errors (4xx except 429)
      if (!response.ok) {
        const error = new Error(`HTTP error: ${response.status}`);
        // Mark as non-retryable by throwing after setting a flag
        (error as any).noRetry = true;
        throw error;
      }

      return response;
    },
    {
      ...retryOptions,
      shouldRetry: (error, attempt) => {
        // Don't retry if explicitly marked
        if ((error as any).noRetry) return false;
        // Use custom shouldRetry if provided, otherwise use fetch-specific logic
        if (retryOptions.shouldRetry) {
          return retryOptions.shouldRetry(error, attempt);
        }
        return shouldRetryFetch(error);
      },
    }
  );
}
