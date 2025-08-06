/**
 * Upload Queue Hook
 * Manages photo upload queue with retry logic, offline support, and progress tracking
 */

import { useState, useEffect, useCallback, useRef } from 'react';
import { photoProcessingService, ProcessingJob } from '../services/photoProcessing';
import { toast } from '../components/UI/Toast';
import type { PhotoUploadOptions, EffectsSettings } from '../types';

// Queue item interface
export interface QueueItem {
  id: string;
  file: File;
  eventId: string;
  sessionId: string;
  effects?: EffectsSettings;
  options: PhotoUploadOptions;
  jobId?: string;
  status: 'queued' | 'processing' | 'uploading' | 'completed' | 'failed' | 'paused';
  progress: number;
  error?: string;
  retryCount: number;
  maxRetries: number;
  createdAt: Date;
  completedAt?: Date;
  isPersisted: boolean; // Whether this item is saved to localStorage
}

// Queue statistics
export interface QueueStats {
  total: number;
  queued: number;
  processing: number;
  completed: number;
  failed: number;
  totalSize: number; // Total file size in bytes
  uploadedSize: number; // Uploaded file size in bytes
}

// Hook options
interface UseUploadQueueOptions {
  maxConcurrency?: number;
  maxRetries?: number;
  retryDelay?: number;
  persistToStorage?: boolean;
  autoStart?: boolean;
  onQueueComplete?: () => void;
  onItemComplete?: (item: QueueItem) => void;
  onItemFailed?: (item: QueueItem) => void;
}

// Storage key for persistence
const STORAGE_KEY = 'wedding-frame-upload-queue';

export const useUploadQueue = (options: UseUploadQueueOptions = {}) => {
  const {
    maxConcurrency = 3,
    maxRetries = 3,
    retryDelay = 1000,
    persistToStorage = true,
    autoStart = true,
    onQueueComplete,
    onItemComplete,
    onItemFailed,
  } = options;

  // State
  const [queue, setQueue] = useState<QueueItem[]>([]);
  const [isProcessing, setIsProcessing] = useState(false);
  const [isPaused, setIsPaused] = useState(false);
  const [isOnline, setIsOnline] = useState(navigator.onLine);

  // Refs
  const activeJobs = useRef<Set<string>>(new Set());
  const retryTimeouts = useRef<Map<string, NodeJS.Timeout>>(new Map());
  const jobListeners = useRef<Map<string, () => void>>(new Map());

  // Load persisted queue on mount
  useEffect(() => {
    if (persistToStorage) {
      loadPersistedQueue();
    }

    // Listen for online/offline events
    const handleOnline = () => {
      setIsOnline(true);
      if (autoStart && !isPaused) {
        resumeProcessing();
      }
      toast.success('Connection restored. Resuming uploads...');
    };

    const handleOffline = () => {
      setIsOnline(false);
      pauseProcessing();
      toast.info('Connection lost. Uploads will resume when online.');
    };

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
      
      // Clear timeouts
      retryTimeouts.current.forEach(timeout => clearTimeout(timeout));
      
      // Remove job listeners
      jobListeners.current.forEach(removeListener => removeListener());
    };
  }, [persistToStorage, autoStart, isPaused]);

  // Auto-start processing when queue changes
  useEffect(() => {
    if (autoStart && !isPaused && isOnline && queue.some(item => item.status === 'queued')) {
      startProcessing();
    }
  }, [queue, autoStart, isPaused, isOnline]);

  // Persist queue changes
  useEffect(() => {
    if (persistToStorage && queue.length > 0) {
      persistQueue();
    }
  }, [queue, persistToStorage]);

  // Load persisted queue from localStorage
  const loadPersistedQueue = useCallback(() => {
    try {
      const stored = localStorage.getItem(STORAGE_KEY);
      if (stored) {
        const persistedQueue = JSON.parse(stored) as QueueItem[];
        
        // Reset failed/processing items to queued on reload
        const resetQueue = persistedQueue.map(item => ({
          ...item,
          status: (item.status === 'processing' || item.status === 'uploading' || item.status === 'failed') 
            ? 'queued' as const
            : item.status,
          progress: item.status === 'completed' ? item.progress : 0,
          createdAt: new Date(item.createdAt),
          completedAt: item.completedAt ? new Date(item.completedAt) : undefined,
          jobId: undefined, // Clear job IDs as they're no longer valid
        }));

        setQueue(resetQueue);
      }
    } catch (error) {
      console.error('Failed to load persisted queue:', error);
    }
  }, []);

  // Persist queue to localStorage
  const persistQueue = useCallback(() => {
    try {
      const persistableQueue = queue.filter(item => item.isPersisted);
      localStorage.setItem(STORAGE_KEY, JSON.stringify(persistableQueue));
    } catch (error) {
      console.error('Failed to persist queue:', error);
    }
  }, [queue]);

  // Add item to queue
  const addToQueue = useCallback((
    file: File,
    eventId: string,
    sessionId: string,
    effects?: EffectsSettings,
    uploadOptions: PhotoUploadOptions = {},
    queueOptions: { 
      priority?: boolean;
      persist?: boolean;
      maxRetries?: number;
    } = {}
  ): string => {
    const itemId = `queue_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;

    const queueItem: QueueItem = {
      id: itemId,
      file,
      eventId,
      sessionId,
      effects,
      options: uploadOptions,
      status: 'queued',
      progress: 0,
      retryCount: 0,
      maxRetries: queueOptions.maxRetries ?? maxRetries,
      createdAt: new Date(),
      isPersisted: queueOptions.persist ?? true,
    };

    setQueue(prev => {
      if (queueOptions.priority) {
        // Add to front for priority
        return [queueItem, ...prev];
      } else {
        // Add to end
        return [...prev, queueItem];
      }
    });

    return itemId;
  }, [maxRetries]);

  // Remove item from queue
  const removeFromQueue = useCallback((itemId: string) => {
    setQueue(prev => prev.filter(item => item.id !== itemId));
    
    // Cancel any pending retries
    const timeout = retryTimeouts.current.get(itemId);
    if (timeout) {
      clearTimeout(timeout);
      retryTimeouts.current.delete(itemId);
    }

    // Remove job listener
    const removeListener = jobListeners.current.get(itemId);
    if (removeListener) {
      removeListener();
      jobListeners.current.delete(itemId);
    }

    // Remove from active jobs
    activeJobs.current.delete(itemId);
  }, []);

  // Retry failed item
  const retryItem = useCallback((itemId: string) => {
    setQueue(prev => prev.map(item => {
      if (item.id === itemId && item.status === 'failed') {
        return {
          ...item,
          status: 'queued' as const,
          progress: 0,
          error: undefined,
          retryCount: item.retryCount + 1,
        };
      }
      return item;
    }));
  }, []);

  // Clear completed items
  const clearCompleted = useCallback(() => {
    setQueue(prev => prev.filter(item => item.status !== 'completed'));
  }, []);

  // Clear failed items
  const clearFailed = useCallback(() => {
    setQueue(prev => prev.filter(item => item.status !== 'failed'));
  }, []);

  // Clear all items
  const clearAll = useCallback(() => {
    // Cancel all active jobs and timeouts
    retryTimeouts.current.forEach(timeout => clearTimeout(timeout));
    retryTimeouts.current.clear();
    
    jobListeners.current.forEach(removeListener => removeListener());
    jobListeners.current.clear();
    
    activeJobs.current.clear();
    setQueue([]);
    
    if (persistToStorage) {
      localStorage.removeItem(STORAGE_KEY);
    }
  }, [persistToStorage]);

  // Start processing the queue
  const startProcessing = useCallback(async () => {
    if (isProcessing || !isOnline) return;

    setIsProcessing(true);
    setIsPaused(false);

    // Process items up to maxConcurrency
    const queuedItems = queue.filter(item => item.status === 'queued');
    const availableSlots = maxConcurrency - activeJobs.current.size;
    const itemsToProcess = queuedItems.slice(0, availableSlots);

    for (const item of itemsToProcess) {
      processQueueItem(item);
    }

    if (activeJobs.current.size === 0) {
      setIsProcessing(false);
    }
  }, [isProcessing, isOnline, queue, maxConcurrency]);

  // Pause processing
  const pauseProcessing = useCallback(() => {
    setIsPaused(true);
    setIsProcessing(false);
  }, []);

  // Resume processing
  const resumeProcessing = useCallback(() => {
    if (isOnline) {
      setIsPaused(false);
      startProcessing();
    }
  }, [isOnline, startProcessing]);

  // Process individual queue item
  const processQueueItem = useCallback(async (item: QueueItem) => {
    if (!isOnline) return;

    activeJobs.current.add(item.id);

    try {
      // Update item status
      setQueue(prev => prev.map(qItem => 
        qItem.id === item.id 
          ? { ...qItem, status: 'processing' as const }
          : qItem
      ));

      // Start processing job
      const jobId = await photoProcessingService.processPhoto(
        item.file,
        item.eventId,
        item.sessionId,
        item.effects,
        item.options
      );

      // Update item with job ID
      setQueue(prev => prev.map(qItem => 
        qItem.id === item.id 
          ? { ...qItem, jobId }
          : qItem
      ));

      // Listen for job updates
      const removeListener = photoProcessingService.onJobUpdate(jobId, (job) => {
        setQueue(prev => prev.map(qItem => {
          if (qItem.id === item.id) {
            let status: QueueItem['status'] = 'processing';
            
            if (job.status === 'processing') {
              status = 'processing';
            } else if (job.status === 'uploading') {
              status = 'uploading';
            } else if (job.status === 'completed') {
              status = 'completed';
            } else if (job.status === 'failed') {
              status = 'failed';
            }

            const updatedItem = {
              ...qItem,
              status,
              progress: job.progress,
              error: job.error,
              completedAt: job.completedAt,
            };

            // Handle completion
            if (job.status === 'completed') {
              activeJobs.current.delete(item.id);
              onItemComplete?.(updatedItem);
              
              // Remove listener
              const removeListener = jobListeners.current.get(item.id);
              if (removeListener) {
                removeListener();
                jobListeners.current.delete(item.id);
              }

              // Check if queue is complete
              setTimeout(() => {
                const currentQueue = Array.from(document.querySelectorAll('[data-queue-item]')).length;
                if (currentQueue === 0) {
                  onQueueComplete?.();
                  setIsProcessing(false);
                }
              }, 100);

            } else if (job.status === 'failed') {
              activeJobs.current.delete(item.id);
              
              // Remove listener
              const removeListener = jobListeners.current.get(item.id);
              if (removeListener) {
                removeListener();
                jobListeners.current.delete(item.id);
              }

              // Schedule retry if attempts remaining
              if (updatedItem.retryCount < updatedItem.maxRetries) {
                const delay = retryDelay * Math.pow(2, updatedItem.retryCount); // Exponential backoff
                const timeout = setTimeout(() => {
                  retryItem(item.id);
                  retryTimeouts.current.delete(item.id);
                }, delay);
                retryTimeouts.current.set(item.id, timeout);
              } else {
                onItemFailed?.(updatedItem);
              }
            }

            return updatedItem;
          }
          return qItem;
        }));
      });

      jobListeners.current.set(item.id, removeListener);

    } catch (error) {
      activeJobs.current.delete(item.id);
      
      setQueue(prev => prev.map(qItem => 
        qItem.id === item.id 
          ? { 
              ...qItem, 
              status: 'failed' as const, 
              error: error instanceof Error ? error.message : 'Unknown error',
            }
          : qItem
      ));

      // Schedule retry if attempts remaining
      if (item.retryCount < item.maxRetries) {
        const delay = retryDelay * Math.pow(2, item.retryCount);
        const timeout = setTimeout(() => {
          retryItem(item.id);
          retryTimeouts.current.delete(item.id);
        }, delay);
        retryTimeouts.current.set(item.id, timeout);
      }
    }
  }, [isOnline, retryDelay, retryItem, onItemComplete, onItemFailed, onQueueComplete]);

  // Calculate queue statistics
  const stats: QueueStats = {
    total: queue.length,
    queued: queue.filter(item => item.status === 'queued').length,
    processing: queue.filter(item => item.status === 'processing' || item.status === 'uploading').length,
    completed: queue.filter(item => item.status === 'completed').length,
    failed: queue.filter(item => item.status === 'failed').length,
    totalSize: queue.reduce((sum, item) => sum + item.file.size, 0),
    uploadedSize: queue
      .filter(item => item.status === 'completed')
      .reduce((sum, item) => sum + item.file.size, 0),
  };

  return {
    // State
    queue,
    stats,
    isProcessing,
    isPaused,
    isOnline,

    // Actions
    addToQueue,
    removeFromQueue,
    retryItem,
    clearCompleted,
    clearFailed,
    clearAll,
    startProcessing,
    pauseProcessing,
    resumeProcessing,

    // Utilities
    getItem: (id: string) => queue.find(item => item.id === id),
    hasItems: queue.length > 0,
    hasActiveItems: stats.processing > 0,
    hasFailedItems: stats.failed > 0,
    isComplete: stats.completed === stats.total && stats.total > 0,
  };
};