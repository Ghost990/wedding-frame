import React, { useEffect, useState } from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { useEvent } from './hooks/useEvent.mock';

// Simple components for testing
const Home = () => {
  const { createEvent, joinEvent, currentEvent, isLoading, error } = useEvent();

  const handleCreateEvent = async () => {
    try {
      await createEvent({
        name: 'Test Wedding',
        date: new Date().toISOString(),
        settings: {}
      });
    } catch (err) {
      console.error('Failed to create event:', err);
    }
  };

  const handleJoinEvent = async () => {
    try {
      await joinEvent('MOCK01', 'Guest User');
    } catch (err) {
      console.error('Failed to join event:', err);
    }
  };

  if (currentEvent) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-yellow-50 to-pink-50 flex items-center justify-center p-4">
        <div className="max-w-2xl mx-auto text-center">
          <h1 className="text-4xl font-bold text-gray-800 mb-6">
            📸 {currentEvent.name}
          </h1>
          <p className="text-lg text-gray-600 mb-4">
            Event Code: <span className="font-mono bg-gray-100 px-2 py-1 rounded">{currentEvent.event_code}</span>
          </p>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 max-w-md mx-auto">
            <button 
              className="bg-wedding-rose text-white px-6 py-3 rounded-lg font-semibold hover:bg-pink-600 transition-colors"
              onClick={() => window.location.href = '/camera'}
            >
              📷 Take Photos
            </button>
            <button 
              className="bg-wedding-sage text-white px-6 py-3 rounded-lg font-semibold hover:bg-green-600 transition-colors"
              onClick={() => window.location.href = '/gallery'}
            >
              🖼️ View Gallery
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-yellow-50 to-pink-50 flex items-center justify-center p-4">
      <div className="max-w-2xl mx-auto text-center">
        <h1 className="text-4xl font-bold text-gray-800 mb-6">
          🎉 Wedding Frame 📸
        </h1>
        <p className="text-xl text-gray-600 mb-8">
          Your mobile photo booth for capturing wedding memories
        </p>
        
        {error && (
          <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded mb-6">
            {error}
          </div>
        )}
        
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 max-w-md mx-auto">
          <button 
            onClick={handleCreateEvent}
            disabled={isLoading}
            className="bg-wedding-gold text-white px-6 py-3 rounded-lg font-semibold hover:bg-yellow-600 transition-colors disabled:opacity-50"
          >
            {isLoading ? '...' : 'Create Event'}
          </button>
          <button 
            onClick={handleJoinEvent}
            disabled={isLoading}
            className="bg-wedding-rose text-white px-6 py-3 rounded-lg font-semibold hover:bg-pink-600 transition-colors disabled:opacity-50"
          >
            {isLoading ? '...' : 'Join Event'}
          </button>
        </div>
        
        <div className="mt-8 text-sm text-gray-500">
          ✅ Mock services active - no Supabase required for testing
        </div>
      </div>
    </div>
  );
};

const CameraPage = () => (
  <div className="min-h-screen bg-gradient-to-br from-yellow-50 to-pink-50 flex items-center justify-center p-4">
    <div className="max-w-2xl mx-auto text-center">
      <h1 className="text-3xl font-bold text-gray-800 mb-6">📷 Camera</h1>
      <p className="text-gray-600 mb-8">Camera functionality will be implemented here</p>
      <button 
        onClick={() => window.location.href = '/'}
        className="bg-wedding-gold text-white px-6 py-3 rounded-lg font-semibold hover:bg-yellow-600 transition-colors"
      >
        ← Back to Home
      </button>
    </div>
  </div>
);

const GalleryPage = () => (
  <div className="min-h-screen bg-gradient-to-br from-yellow-50 to-pink-50 flex items-center justify-center p-4">
    <div className="max-w-2xl mx-auto text-center">
      <h1 className="text-3xl font-bold text-gray-800 mb-6">🖼️ Gallery</h1>
      <p className="text-gray-600 mb-8">Photo gallery will be implemented here</p>
      <button 
        onClick={() => window.location.href = '/'}
        className="bg-wedding-gold text-white px-6 py-3 rounded-lg font-semibold hover:bg-yellow-600 transition-colors"
      >
        ← Back to Home
      </button>
    </div>
  </div>
);

const App: React.FC = () => {
  return (
    <Router>
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/camera" element={<CameraPage />} />
        <Route path="/gallery" element={<GalleryPage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </Router>
  );
};

export default App;