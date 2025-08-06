import React from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { usePhotoStore } from '../hooks/usePhotoStore';
import { useEvent } from '../hooks/useEvent';
import { toast } from '../components/UI/Toast';
import { ROUTES } from '../utils/constants';

const Home: React.FC = () => {
  const navigate = useNavigate();
  const { currentSession, createSession } = usePhotoStore();
  const { currentEvent, currentGuestSession, leaveEvent, getEventStats } = useEvent();
  const [eventStats, setEventStats] = React.useState<any>(null);

  // Load event stats if we're in an event
  React.useEffect(() => {
    const loadStats = async () => {
      if (currentEvent) {
        try {
          const stats = await getEventStats();
          setEventStats(stats);
        } catch (error) {
          console.error('Failed to load event stats:', error);
        }
      }
    };
    
    loadStats();
    const interval = setInterval(loadStats, 30000); // Update every 30 seconds
    
    return () => clearInterval(interval);
  }, [currentEvent, getEventStats]);

  const handleCreateEvent = () => {
    navigate('/event-setup');
  };

  const handleJoinEvent = () => {
    navigate('/event-join');
  };

  const handleLeaveEvent = async () => {
    if (confirm('Are you sure you want to leave this event? You will need the event code to rejoin.')) {
      try {
        await leaveEvent();
        toast.success('Left the event successfully');
      } catch (error) {
        toast.error('Failed to leave event properly');
      }
    }
  };

  return (
    <div className="text-center">
      <div className="max-w-4xl mx-auto">
        {/* Hero Section */}
        <div className="mb-16">
          <h1 className="text-6xl font-elegant font-bold text-gray-900 mb-6">
            Wedding Frame
          </h1>
          <p className="text-xl text-gray-600 mb-8 leading-relaxed">
            Capture precious moments from your special day with our elegant photo booth experience.
            Create lasting memories that you and your guests will treasure forever.
          </p>
          
          <div className="flex flex-col sm:flex-row justify-center gap-4">
            {!currentEvent ? (
              <>
                <button
                  onClick={handleJoinEvent}
                  className="btn-primary text-lg px-8 py-4 rounded-xl"
                >
                  Join Wedding Event
                </button>
                <button
                  onClick={handleCreateEvent}
                  className="btn-secondary text-lg px-8 py-4 rounded-xl"
                >
                  Create New Event
                </button>
              </>
            ) : (
              <>
                <Link
                  to={ROUTES.CAMERA}
                  className="btn-primary text-lg px-8 py-4 rounded-xl inline-block text-center"
                >
                  Take Photos
                </Link>
                <Link
                  to={ROUTES.GALLERY}
                  className="btn-secondary text-lg px-8 py-4 rounded-xl inline-block text-center"
                >
                  View Gallery
                </Link>
                <button
                  onClick={handleLeaveEvent}
                  className="btn-ghost text-lg px-8 py-4 rounded-xl text-gray-600 hover:text-gray-800"
                >
                  Leave Event
                </button>
              </>
            )}
          </div>
        </div>

        {/* Current Session Info */}
        {currentSession && (
          <div className="bg-white/60 backdrop-blur-sm rounded-2xl p-8 border border-yellow-200 shadow-lg mb-16">
            <h2 className="text-2xl font-elegant font-semibold text-gray-900 mb-4">
              Current Session
            </h2>
            <div className="grid md:grid-cols-3 gap-6 text-center">
              <div className="bg-yellow-50 rounded-lg p-4">
                <h3 className="font-semibold text-yellow-600 mb-2">Event</h3>
                <p className="text-gray-700">{currentSession.eventName}</p>
              </div>
              <div className="bg-pink-50 rounded-lg p-4">
                <h3 className="font-semibold text-yellow-600 mb-2">Photos Taken</h3>
                <p className="text-2xl font-bold text-gray-900">{currentSession.photos.length}</p>
              </div>
              <div className="bg-green-50 rounded-lg p-4">
                <h3 className="font-semibold text-yellow-600 mb-2">Started</h3>
                <p className="text-gray-700">
                  {currentSession.createdAt.toLocaleDateString()}
                </p>
              </div>
            </div>
          </div>
        )}

        {/* Features */}
        <div className="grid md:grid-cols-3 gap-8">
          <div className="text-center">
            <div className="w-16 h-16 bg-yellow-600 rounded-full mx-auto mb-4 flex items-center justify-center">
              <svg className="w-8 h-8 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 9a2 2 0 012-2h.93a2 2 0 001.664-.89l.812-1.22A2 2 0 0110.07 4h3.86a2 2 0 011.664.89l.812 1.22A2 2 0 0018.07 7H19a2 2 0 012 2v9a2 2 0 01-2 2H5a2 2 0 01-2-2V9z" />
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 13a3 3 0 11-6 0 3 3 0 016 0z" />
              </svg>
            </div>
            <h3 className="text-lg font-semibold text-gray-900 mb-2">Easy Photo Capture</h3>
            <p className="text-gray-600">Simple one-click photo capture with professional-quality results.</p>
          </div>

          <div className="text-center">
            <div className="w-16 h-16 bg-pink-400 rounded-full mx-auto mb-4 flex items-center justify-center">
              <svg className="w-8 h-8 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
              </svg>
            </div>
            <h3 className="text-lg font-semibold text-gray-900 mb-2">Beautiful Gallery</h3>
            <p className="text-gray-600">Elegant gallery view to browse and download all captured moments.</p>
          </div>

          <div className="text-center">
            <div className="w-16 h-16 bg-green-500 rounded-full mx-auto mb-4 flex items-center justify-center">
              <svg className="w-8 h-8 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M9 19l3 3m0 0l3-3m-3 3V10" />
              </svg>
            </div>
            <h3 className="text-lg font-semibold text-gray-900 mb-2">Instant Download</h3>
            <p className="text-gray-600">Download individual photos or entire albums instantly.</p>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Home;