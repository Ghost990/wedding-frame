import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { AppState, Photo, PhotoSession, CameraSettings } from '../types';
import { generateId } from '../utils/helpers';
import { APP_CONFIG } from '../utils/constants';

interface PhotoStore extends AppState {
  // Actions
  createSession: (eventName: string) => void;
  addPhoto: (photo: Omit<Photo, 'id' | 'createdAt'>) => void;
  removePhoto: (photoId: string) => void;
  updateCameraSettings: (settings: Partial<CameraSettings>) => void;
  setIsCapturing: (capturing: boolean) => void;
  togglePhotoSelection: (photoId: string) => void;
  clearSelectedPhotos: () => void;
  clearSession: () => void;
}

const defaultCameraSettings: CameraSettings = {
  facingMode: 'user',
  resolution: APP_CONFIG.defaultCameraResolution,
};

export const usePhotoStore = create<PhotoStore>()(
  persist(
    (set, get) => ({
      // Initial state
      currentSession: null,
      cameraSettings: defaultCameraSettings,
      isCapturing: false,
      selectedPhotos: [],

      // Actions
      createSession: (eventName: string) => {
        const newSession: PhotoSession = {
          id: generateId(),
          eventName,
          photos: [],
          createdAt: new Date(),
          updatedAt: new Date(),
        };
        set({ currentSession: newSession });
      },

      addPhoto: (photoData) => {
        const { currentSession } = get();
        if (!currentSession) return;

        const photo: Photo = {
          ...photoData,
          id: generateId(),
          createdAt: new Date(),
        };

        const updatedSession: PhotoSession = {
          ...currentSession,
          photos: [...currentSession.photos, photo],
          updatedAt: new Date(),
        };

        set({ currentSession: updatedSession });
      },

      removePhoto: (photoId: string) => {
        const { currentSession } = get();
        if (!currentSession) return;

        const updatedSession: PhotoSession = {
          ...currentSession,
          photos: currentSession.photos.filter(photo => photo.id !== photoId),
          updatedAt: new Date(),
        };

        set({ 
          currentSession: updatedSession,
          selectedPhotos: get().selectedPhotos.filter(id => id !== photoId)
        });
      },

      updateCameraSettings: (settings) => {
        set(state => ({
          cameraSettings: { ...state.cameraSettings, ...settings }
        }));
      },

      setIsCapturing: (capturing: boolean) => {
        set({ isCapturing: capturing });
      },

      togglePhotoSelection: (photoId: string) => {
        const { selectedPhotos } = get();
        const isSelected = selectedPhotos.includes(photoId);
        
        set({
          selectedPhotos: isSelected
            ? selectedPhotos.filter(id => id !== photoId)
            : [...selectedPhotos, photoId]
        });
      },

      clearSelectedPhotos: () => {
        set({ selectedPhotos: [] });
      },

      clearSession: () => {
        set({
          currentSession: null,
          selectedPhotos: [],
          isCapturing: false,
        });
      },
    }),
    {
      name: 'wedding-frame-store',
      partialize: (state) => ({
        currentSession: state.currentSession,
        cameraSettings: state.cameraSettings,
      }),
    }
  )
);