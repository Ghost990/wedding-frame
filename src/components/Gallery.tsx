import React, { useState, useCallback, useRef, useEffect } from 'react';
import { usePhotoStore } from '../hooks/usePhotoStore';
import { useEvent } from '../hooks/useEvent';
import { storageService } from '../services/storage';
import { downloadImage, formatDate } from '../utils/helpers';
import { GestureImage, SwipeableContainer } from './GestureHandler';
import { Modal, Button, toast, ImageSkeleton } from './UI';
import { useVibration } from '../hooks/useVibration';
import type { GalleryPhoto, GalleryOptions } from '../types';

// Using GalleryPhoto from types instead of local interface

const Gallery: React.FC = () => {
  const { currentSession, selectedPhotos, togglePhotoSelection, clearSelectedPhotos, removePhoto } = usePhotoStore();
  const { currentEvent } = useEvent();
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');
  const [selectedPhoto, setSelectedPhoto] = useState<string | null>(null);
  const [lightboxIndex, setLightboxIndex] = useState<number>(-1);
  const [isLoading, setIsLoading] = useState(false);
  const [isInitialLoad, setIsInitialLoad] = useState(true);
  const [visiblePhotos, setVisiblePhotos] = useState<GalleryPhoto[]>([]);
  const [totalPhotoCount, setTotalPhotoCount] = useState(0);
  const [hasMore, setHasMore] = useState(true);
  const [isSharing, setIsSharing] = useState(false);
  const [currentPage, setCurrentPage] = useState(1);
  const [sortBy, setSortBy] = useState<'created_at' | 'filename'>('created_at');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('desc');
  const [error, setError] = useState<string | null>(null);
  const observerRef = useRef<IntersectionObserver>();
  const lastPhotoRef = useRef<HTMLDivElement>(null);
  const vibration = useVibration();
  
  const PHOTOS_PER_PAGE = 20;

  // Load photos from Supabase
  const loadPhotos = useCallback(async (
    page: number = 1,
    append: boolean = false
  ): Promise<void> => {
    if (!currentEvent || isLoading) return;

    setIsLoading(true);
    setError(null);

    try {
      const options: GalleryOptions = {
        page,
        limit: PHOTOS_PER_PAGE,
        includeThumbnails: true,
        sortBy,
        sortOrder,
      };

      const result = await storageService.getEventGallery(currentEvent.id, options);

      setVisiblePhotos(prev => append ? [...prev, ...result.photos] : result.photos);
      setTotalPhotoCount(result.totalCount);
      setHasMore(result.hasMore);
      setCurrentPage(page);

      if (isInitialLoad) {
        setIsInitialLoad(false);
      }

    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Failed to load photos';
      setError(errorMessage);
      toast.error(errorMessage);
      console.error('Failed to load photos:', error);
    } finally {
      setIsLoading(false);
    }
  }, [currentEvent, isLoading, sortBy, sortOrder, isInitialLoad]);

  // Infinite scroll with intersection observer
  const lastPhotoElementRef = useCallback((node: HTMLDivElement) => {
    if (isLoading) return;
    if (observerRef.current) observerRef.current.disconnect();
    
    observerRef.current = new IntersectionObserver(entries => {
      if (entries[0].isIntersecting && hasMore) {
        loadPhotos(currentPage + 1, true);
      }
    });
    
    if (node) observerRef.current.observe(node);
  }, [isLoading, hasMore, currentPage, loadPhotos]);

  // Handle sort change
  const handleSortChange = useCallback((newSortBy: 'created_at' | 'filename', newSortOrder?: 'asc' | 'desc') => {
    setSortBy(newSortBy);
    if (newSortOrder) {
      setSortOrder(newSortOrder);
    }
    setCurrentPage(1);
    setVisiblePhotos([]);
    loadPhotos(1, false);
  }, [loadPhotos]);

  // Refresh gallery
  const refreshGallery = useCallback(() => {
    setCurrentPage(1);
    setVisiblePhotos([]);
    loadPhotos(1, false);
  }, [loadPhotos]);

  // Load initial photos when event is available
  useEffect(() => {
    if (currentEvent && isInitialLoad) {
      loadPhotos(1, false);
    }
  }, [currentEvent, isInitialLoad, loadPhotos]);

  // Reload photos when sort criteria change
  useEffect(() => {
    if (currentEvent && !isInitialLoad) {
      setCurrentPage(1);
      setVisiblePhotos([]);
      loadPhotos(1, false);
    }
  }, [sortBy, sortOrder]);

  // Share functionality
  const sharePhotos = useCallback(async (photoUrls: string[]) => {
    setIsSharing(true);
    
    try {
      if ('share' in navigator && photoUrls.length === 1) {
        // Use native share API for single images
        const response = await fetch(photoUrls[0]);
        const blob = await response.blob();
        const file = new File([blob], 'wedding-photo.jpg', { type: blob.type });
        
        await navigator.share({
          title: 'Wedding Photo',
          text: 'Check out this beautiful wedding moment!',
          files: [file]
        });
        
        toast.success('Photo shared successfully!');
      } else {
        // Fallback to copying URLs to clipboard
        await navigator.clipboard.writeText(photoUrls.join('\n'));
        toast.success('Photo links copied to clipboard!');
      }
    } catch (error) {
      console.error('Share failed:', error);
      toast.error('Failed to share photos');
    } finally {
      setIsSharing(false);
    }
  }, []);

  // Lightbox navigation
  const openLightbox = useCallback((photoId: string) => {
    const index = visiblePhotos.findIndex(p => p.id === photoId);
    if (index !== -1) {
      setLightboxIndex(index);
      vibration.tap();
    }
  }, [visiblePhotos, vibration]);

  const closeLightbox = useCallback(() => {
    setLightboxIndex(-1);
  }, []);

  const navigateLightbox = useCallback((direction: 'prev' | 'next') => {
    if (lightboxIndex === -1) return;
    
    const newIndex = direction === 'prev' 
      ? Math.max(0, lightboxIndex - 1)
      : Math.min(visiblePhotos.length - 1, lightboxIndex + 1);
    
    if (newIndex !== lightboxIndex) {
      setLightboxIndex(newIndex);
      vibration.light();
    }
  }, [lightboxIndex, visiblePhotos.length, vibration]);

  // Double tap to zoom in lightbox
  const handleLightboxDoubleTap = useCallback(() => {
    // This could trigger zoom functionality
    vibration.doubleTap();
  }, [vibration]);

  // Handle delete photo
  const handleDeletePhoto = useCallback(async (photoId: string) => {
    if (!confirm('Delete this photo? This action cannot be undone.')) {
      return;
    }

    try {
      const result = await storageService.deletePhoto(photoId);
      if (result.success) {
        // Remove from visible photos
        setVisiblePhotos(prev => prev.filter(p => p.id !== photoId));
        setTotalPhotoCount(prev => prev - 1);
        
        // Remove from selected photos if selected
        if (selectedPhotos.includes(photoId)) {
          togglePhotoSelection(photoId);
        }
        
        toast.success('Photo deleted successfully');
        vibration.error();
      } else {
        throw new Error(result.error || 'Failed to delete photo');
      }
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Failed to delete photo';
      toast.error(errorMessage);
      console.error('Delete photo error:', error);
    }
  }, [selectedPhotos, togglePhotoSelection, vibration]);

  // Show loading state for initial load
  if (isInitialLoad && isLoading) {
    return (
      <div className="max-w-7xl mx-auto">
        <div className="text-center py-16">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-wedding-gold mx-auto mb-4"></div>
          <p className="text-gray-600">Loading wedding gallery...</p>
        </div>
      </div>
    );
  }

  // Show error state
  if (error && !isLoading && visiblePhotos.length === 0) {
    return (
      <div className="max-w-7xl mx-auto">
        <div className="text-center py-16">
          <div className="max-w-md mx-auto">
            <div className="w-24 h-24 bg-red-50 rounded-full mx-auto mb-6 flex items-center justify-center">
              <svg className="w-12 h-12 text-red-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
            </div>
            <h2 className="text-2xl font-elegant font-semibold text-gray-900 mb-4">
              Unable to Load Gallery
            </h2>
            <p className="text-gray-600 mb-6">{error}</p>
            <button
              onClick={refreshGallery}
              className="btn-primary mr-4"
            >
              Try Again
            </button>
            <button
              onClick={() => window.location.href = '/camera'}
              className="btn-secondary"
            >
              Take Photos
            </button>
          </div>
        </div>
      </div>
    );
  }

  // Show empty state
  if (!isLoading && visiblePhotos.length === 0) {
    return (
      <div className="max-w-7xl mx-auto">
        <div className="text-center py-16">
          <div className="max-w-md mx-auto">
            <div className="w-24 h-24 bg-yellow-50 rounded-full mx-auto mb-6 flex items-center justify-center">
              <svg className="w-12 h-12 text-yellow-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
              </svg>
            </div>
            <h2 className="text-2xl font-elegant font-semibold text-gray-900 mb-4">
              No Photos Yet
            </h2>
            <p className="text-gray-600 mb-6">
              Start capturing beautiful moments by using the camera feature.
            </p>
            <button
              onClick={() => window.location.href = '/camera'}
              className="btn-primary"
            >
              Take Your First Photo
            </button>
          </div>
        </div>
      </div>
    );
  }

  const handleDownloadSelected = useCallback(() => {
    vibration.medium();
    selectedPhotos.forEach(photoId => {
      const photo = visiblePhotos.find(p => p.id === photoId);
      if (photo) {
        downloadImage(photo.url, `wedding-photo-${photo.filename}`);
      }
    });
    toast.success(`Downloaded ${selectedPhotos.length} photo${selectedPhotos.length > 1 ? 's' : ''}!`);
  }, [selectedPhotos, visiblePhotos, vibration]);

  const handleDownloadAll = useCallback(async () => {
    if (!currentEvent) return;
    
    vibration.medium();
    
    try {
      // Get all photos for the event
      const allPhotos = await storageService.getEventGallery(currentEvent.id, {
        limit: 1000, // Get a large number to download all
        includeThumbnails: false,
      });
      
      allPhotos.photos.forEach(photo => {
        downloadImage(photo.url, `wedding-photo-${photo.filename}`);
      });
      
      toast.success(`Downloaded all ${allPhotos.photos.length} photos!`);
    } catch (error) {
      toast.error('Failed to download all photos');
      console.error('Download all error:', error);
    }
  }, [currentEvent, vibration]);

  const handleDeleteSelected = useCallback(async () => {
    if (!confirm(`Delete ${selectedPhotos.length} selected photos? This action cannot be undone.`)) {
      return;
    }

    vibration.error();
    
    try {
      // Delete all selected photos
      const deletePromises = selectedPhotos.map(photoId => storageService.deletePhoto(photoId));
      const results = await Promise.allSettled(deletePromises);
      
      const successful = results.filter(result => 
        result.status === 'fulfilled' && result.value.success
      ).length;
      
      const failed = results.length - successful;
      
      // Remove successfully deleted photos from visible photos
      const successfulIds = new Set();
      results.forEach((result, index) => {
        if (result.status === 'fulfilled' && result.value.success) {
          successfulIds.add(selectedPhotos[index]);
        }
      });
      
      setVisiblePhotos(prev => prev.filter(p => !successfulIds.has(p.id)));
      setTotalPhotoCount(prev => prev - successful);
      clearSelectedPhotos();
      
      if (failed === 0) {
        toast.success(`Deleted ${successful} photos successfully!`);
      } else {
        toast.warning(`Deleted ${successful} photos. ${failed} failed to delete.`);
      }
    } catch (error) {
      toast.error('Failed to delete selected photos');
      console.error('Bulk delete error:', error);
    }
  }, [selectedPhotos, vibration, clearSelectedPhotos]);

  return (
    <div className="max-w-7xl mx-auto">
      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center mb-8">
        <div>
          <h1 className="text-3xl font-elegant font-bold text-gray-900 mb-2">
            Photo Gallery
          </h1>
          <p className="text-gray-600">
            {currentEvent?.name || 'Wedding Event'} • {totalPhotoCount} photos
            {currentEvent?.venue && ` • ${currentEvent.venue}`}
          </p>
        </div>

        <div className="flex items-center space-x-4 mt-4 sm:mt-0">
          {/* Sort controls */}
          <div className="flex items-center space-x-2">
            <label className="text-sm text-gray-600">Sort:</label>
            <select
              value={`${sortBy}-${sortOrder}`}
              onChange={(e) => {
                const [newSortBy, newSortOrder] = e.target.value.split('-') as ['created_at' | 'filename', 'asc' | 'desc'];
                handleSortChange(newSortBy, newSortOrder);
              }}
              className="text-sm border border-gray-300 rounded px-2 py-1"
            >
              <option value="created_at-desc">Newest First</option>
              <option value="created_at-asc">Oldest First</option>
              <option value="filename-asc">Name A-Z</option>
              <option value="filename-desc">Name Z-A</option>
            </select>
          </div>
          
          {/* Refresh button */}
          <button
            onClick={refreshGallery}
            disabled={isLoading}
            className="p-2 text-gray-600 hover:text-gray-900 disabled:opacity-50"
            title="Refresh gallery"
          >
            <svg className={`w-4 h-4 ${isLoading ? 'animate-spin' : ''}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
            </svg>
          </button>
          
          {/* View toggle */}
          <div className="flex rounded-lg bg-gray-100 p-1">
            <button
              onClick={() => setViewMode('grid')}
              className={`px-3 py-1 rounded-md text-sm font-medium transition-colors ${
                viewMode === 'grid'
                  ? 'bg-white text-yellow-600 shadow-sm'
                  : 'text-gray-600 hover:text-gray-900'
              }`}
            >
              Grid
            </button>
            <button
              onClick={() => setViewMode('list')}
              className={`px-3 py-1 rounded-md text-sm font-medium transition-colors ${
                viewMode === 'list'
                  ? 'bg-white text-yellow-600 shadow-sm'
                  : 'text-gray-600 hover:text-gray-900'
              }`}
            >
              List
            </button>
          </div>
        </div>
      </div>

      {/* Actions Bar */}
      {selectedPhotos.length > 0 && (
        <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-4 mb-6">
          <div className="flex items-center justify-between">
            <p className="text-yellow-600 font-medium">
              {selectedPhotos.length} photo{selectedPhotos.length > 1 ? 's' : ''} selected
            </p>
            <div className="flex space-x-3">
              <button
                onClick={handleDownloadSelected}
                className="btn-secondary text-sm"
              >
                Download Selected
              </button>
              <button
                onClick={handleDeleteSelected}
                className="px-4 py-2 bg-red-600 hover:bg-red-700 text-white text-sm font-medium rounded-lg transition-colors"
              >
                Delete Selected
              </button>
              <button
                onClick={clearSelectedPhotos}
                className="px-4 py-2 bg-gray-600 hover:bg-gray-700 text-white text-sm font-medium rounded-lg transition-colors"
              >
                Clear Selection
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Bulk Actions */}
      <div className="flex justify-between items-center mb-6">
        <div className="text-sm text-gray-500">
          Click photos to select • Right-click for options
          {isLoading && <span className="ml-2 text-blue-600">Loading...</span>}
        </div>
        <button
          onClick={handleDownloadAll}
          disabled={isLoading || totalPhotoCount === 0}
          className="btn-primary text-sm disabled:opacity-50"
        >
          Download All Photos ({totalPhotoCount})
        </button>
      </div>

      {/* Mobile Photo Grid */}
      {viewMode === 'grid' ? (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-2 sm:gap-4">
          {visiblePhotos.map((photo, index) => {
            const isLastPhoto = index === visiblePhotos.length - 1;
            return (
              <div
                key={photo.id}
                ref={isLastPhoto ? lastPhotoElementRef : null}
                className={`relative group cursor-pointer rounded-lg overflow-hidden bg-gray-100 aspect-square ${
                  selectedPhotos.includes(photo.id) ? 'ring-2 ring-yellow-500' : ''
                }`}
              >
                <GestureImage
                  src={photo.url}
                  alt="Wedding photo"
                  onTap={() => {
                    if (window.innerWidth < 768) {
                      // On mobile, single tap opens lightbox
                      openLightbox(photo.id);
                    } else {
                      // On desktop, single tap selects
                      togglePhotoSelection(photo.id);
                    }
                  }}
                  onDoubleTap={() => {
                    if (window.innerWidth >= 768) {
                      // On desktop, double tap opens lightbox
                      openLightbox(photo.id);
                    } else {
                      // On mobile, double tap selects
                      togglePhotoSelection(photo.id);
                    }
                  }}
                  className="transition-transform group-hover:scale-105"
                />
                
                {/* Mobile action buttons */}
                <div className="absolute top-2 left-2 md:hidden">
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      togglePhotoSelection(photo.id);
                      vibration.tap();
                    }}
                    className={`w-8 h-8 rounded-full flex items-center justify-center transition-colors ${
                      selectedPhotos.includes(photo.id)
                        ? 'bg-yellow-600 text-white'
                        : 'bg-black/50 text-white hover:bg-black/70'
                    }`}
                    style={{ touchAction: 'manipulation' }}
                  >
                    {selectedPhotos.includes(photo.id) ? (
                      <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 20 20">
                        <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
                      </svg>
                    ) : (
                      <div className="w-4 h-4 border-2 border-white rounded-full" />
                    )}
                  </button>
                </div>

                {/* Desktop overlay */}
                <div className="hidden md:block absolute inset-0 bg-black bg-opacity-0 group-hover:bg-opacity-30 transition-opacity">
                  <div className="absolute bottom-2 right-2 opacity-0 group-hover:opacity-100 transition-opacity">
                    <div className="flex space-x-1">
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={(e) => {
                          e.stopPropagation();
                          sharePhotos([photo.url]);
                        }}
                        className="p-1 bg-white rounded-full text-gray-700 hover:text-blue-600 min-h-[32px] min-w-[32px]"
                        title="Share"
                      >
                        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8.684 13.342C8.886 12.938 9 12.482 9 12c0-.482-.114-.938-.316-1.342m0 2.684a3 3 0 110-2.684m0 2.684l6.632 3.316m-6.632-6l6.632-3.316m0 0a3 3 0 105.367-2.684 3 3 0 00-5.367 2.684zm0 9.316a3 3 0 105.367 2.684 3 3 0 00-5.367-2.684z" />
                        </svg>
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={(e) => {
                          e.stopPropagation();
                          downloadImage(photo.url, `wedding-photo-${photo.id}.jpg`);
                          vibration.light();
                        }}
                        className="p-1 bg-white rounded-full text-gray-700 hover:text-yellow-600 min-h-[32px] min-w-[32px]"
                        title="Download"
                      >
                        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M9 19l3 3m0 0l3-3m-3 3V10" />
                        </svg>
                      </Button>
                      <Button
                        size="sm"
                        variant="danger"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleDeletePhoto(photo.id);
                        }}
                        className="p-1 bg-white rounded-full text-gray-700 hover:text-red-600 min-h-[32px] min-w-[32px]"
                        title="Delete"
                      >
                        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                        </svg>
                      </Button>
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
          
          {/* Loading skeleton for infinite scroll */}
          {isLoading && (
            Array.from({ length: 6 }).map((_, index) => (
              <ImageSkeleton key={`skeleton-${index}`} className="aspect-square" />
            ))
          )}
        </div>
      ) : (
        /* List View */
        <div className="space-y-4">
          {visiblePhotos.map((photo) => (
            <div
              key={photo.id}
              className={`flex items-center space-x-4 bg-white rounded-lg p-4 border transition-colors ${
                selectedPhotos.includes(photo.id) ? 'border-yellow-500 bg-yellow-50' : 'border-gray-200'
              }`}
            >
              <input
                type="checkbox"
                checked={selectedPhotos.includes(photo.id)}
                onChange={() => togglePhotoSelection(photo.id)}
                className="w-4 h-4 text-yellow-600 border-gray-300 rounded focus:ring-yellow-500"
              />
              
              <img
                src={photo.url}
                alt="Wedding photo"
                className="w-16 h-16 object-cover rounded-lg"
              />
              
              <div className="flex-1">
                <p className="font-medium text-gray-900">{photo.filename}</p>
                <p className="text-sm text-gray-500">{formatDate(photo.createdAt)}</p>
                {photo.metadata && (
                  <p className="text-xs text-gray-400">
                    {photo.width} × {photo.height} • {(photo.metadata.originalSize / 1024 / 1024).toFixed(1)} MB
                  </p>
                )}
                {photo.guestInfo?.names && (
                  <p className="text-xs text-blue-600">
                    Guests: {photo.guestInfo.names.join(', ')}
                  </p>
                )}
              </div>
              
              <div className="flex space-x-2">
                <button
                  onClick={() => downloadImage(photo.url, `wedding-photo-${photo.filename}`)}
                  className="p-2 text-gray-400 hover:text-yellow-600 transition-colors"
                  title="Download"
                >
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M9 19l3 3m0 0l3-3m-3 3V10" />
                  </svg>
                </button>
                <button
                  onClick={() => handleDeletePhoto(photo.id)}
                  className="p-2 text-gray-400 hover:text-red-600 transition-colors"
                  title="Delete"
                >
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                  </svg>
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Enhanced Photo Lightbox */}
      {lightboxIndex !== -1 && visiblePhotos[lightboxIndex] && (
        <Modal
          isOpen={true}
          onClose={closeLightbox}
          size="full"
          showCloseButton={false}
          closeOnOverlayClick={true}
        >
          <div className="relative w-full h-full bg-black flex items-center justify-center">
            <SwipeableContainer
              onSwipeLeft={() => navigateLightbox('next')}
              onSwipeRight={() => navigateLightbox('prev')}
              className="w-full h-full flex items-center justify-center"
            >
              <GestureImage
                src={visiblePhotos[lightboxIndex].url}
                alt="Wedding photo"
                onDoubleTap={handleLightboxDoubleTap}
                className="max-w-full max-h-full object-contain"
              />
            </SwipeableContainer>
            
            {/* Lightbox controls */}
            <div className="absolute top-4 left-4 right-4 flex justify-between items-center z-10">
              <div className="text-white text-sm bg-black/50 rounded-full px-3 py-1">
                {lightboxIndex + 1} of {visiblePhotos.length}
              </div>
              
              <div className="flex space-x-2">
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => sharePhotos([visiblePhotos[lightboxIndex].url])}
                  loading={isSharing}
                  className="bg-black/50 text-white hover:bg-black/70 border-0"
                >
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8.684 13.342C8.886 12.938 9 12.482 9 12c0-.482-.114-.938-.316-1.342m0 2.684a3 3 0 110-2.684m0 2.684l6.632 3.316m-6.632-6l6.632-3.316m0 0a3 3 0 105.367-2.684 3 3 0 00-5.367 2.684zm0 9.316a3 3 0 105.367 2.684 3 3 0 00-5.367-2.684z" />
                  </svg>
                </Button>
                
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => {
                    downloadImage(
                      visiblePhotos[lightboxIndex].url, 
                      `wedding-photo-${visiblePhotos[lightboxIndex].filename}`
                    );
                    vibration.light();
                  }}
                  className="bg-black/50 text-white hover:bg-black/70 border-0"
                >
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M9 19l3 3m0 0l3-3m-3 3V10" />
                  </svg>
                </Button>
                
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={closeLightbox}
                  className="bg-black/50 text-white hover:bg-black/70 border-0"
                >
                  <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                  </svg>
                </Button>
              </div>
            </div>
            
            {/* Navigation arrows for desktop */}
            {visiblePhotos.length > 1 && (
              <>
                <button
                  onClick={() => navigateLightbox('prev')}
                  className="hidden md:block absolute left-4 top-1/2 transform -translate-y-1/2 p-2 bg-black/50 text-white rounded-full hover:bg-black/70 transition-colors"
                  disabled={lightboxIndex === 0}
                >
                  <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
                  </svg>
                </button>
                
                <button
                  onClick={() => navigateLightbox('next')}
                  className="hidden md:block absolute right-4 top-1/2 transform -translate-y-1/2 p-2 bg-black/50 text-white rounded-full hover:bg-black/70 transition-colors"
                  disabled={lightboxIndex === visiblePhotos.length - 1}
                >
                  <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                  </svg>
                </button>
              </>
            )}
            
            {/* Mobile swipe hint */}
            <div className="md:hidden absolute bottom-4 left-1/2 transform -translate-x-1/2 text-white text-xs bg-black/50 rounded-full px-3 py-1">
              Swipe to navigate
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
};

export default Gallery;