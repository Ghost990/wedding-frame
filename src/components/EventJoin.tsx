/**
 * EventJoin Component
 * Simplified component for quickly joining an event via URL parameter or QR code
 */

import React, { useState, useEffect, useCallback } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useEvent } from '../hooks/useEvent';
import { Button } from './UI';
import { ROUTES } from '../utils/constants';

const EventJoin: React.FC = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { joinEvent, createGuestSession, isLoading, error, clearError } = useEvent();
  
  // State
  const [eventCode, setEventCode] = useState('');
  const [guestNames, setGuestNames] = useState('');
  const [autoJoining, setAutoJoining] = useState(false);

  // Check for event code in URL parameters
  useEffect(() => {
    const codeFromUrl = searchParams.get('code') || searchParams.get('event');
    if (codeFromUrl) {
      setEventCode(codeFromUrl.toUpperCase());
      setAutoJoining(true);
      handleAutoJoin(codeFromUrl);
    }
  }, [searchParams]);

  // Auto-join if code is provided in URL
  const handleAutoJoin = useCallback(async (code: string) => {
    clearError();
    
    try {
      await joinEvent(code.trim());
      await createGuestSession(undefined, undefined);
      navigate(ROUTES.CAMERA);
    } catch (error) {
      setAutoJoining(false);
      console.error('Auto-join error:', error);
    }
  }, [joinEvent, createGuestSession, navigate, clearError]);

  // Handle manual join
  const handleManualJoin = useCallback(async (e: React.FormEvent) => {
    e.preventDefault();
    clearError();

    if (!eventCode.trim()) return;

    try {
      await joinEvent(eventCode.trim());
      
      const names = guestNames.trim()
        ? guestNames.split(',').map(name => name.trim()).filter(Boolean)
        : undefined;
      
      await createGuestSession(undefined, names);
      navigate(ROUTES.CAMERA);
    } catch (error) {
      console.error('Manual join error:', error);
    }
  }, [eventCode, guestNames, joinEvent, createGuestSession, navigate, clearError]);

  // Show loading state for auto-join
  if (autoJoining) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-yellow-50 to-pink-50 flex items-center justify-center p-4">
        <div className="max-w-md mx-auto text-center">
          <div className="animate-spin rounded-full h-16 w-16 border-b-2 border-wedding-gold mx-auto mb-6"></div>
          <h1 className="text-2xl font-bold text-gray-900 mb-4">
            Joining Wedding Event
          </h1>
          <p className="text-gray-600 mb-4">
            Code: <span className="font-mono font-bold text-wedding-gold">{eventCode}</span>
          </p>
          <p className="text-gray-500 text-sm">
            Please wait while we connect you to the event...
          </p>
          
          {error && (
            <div className="mt-6 bg-red-50 border border-red-200 rounded-lg p-4">
              <p className="text-red-800 text-sm">{error}</p>
              <button
                onClick={() => {
                  setAutoJoining(false);
                  clearError();
                }}
                className="mt-3 btn-secondary text-sm"
              >
                Try Again Manually
              </button>
            </div>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-yellow-50 to-pink-50 flex items-center justify-center p-4">
      <div className="max-w-lg mx-auto">
        {/* Header */}
        <div className="text-center mb-8">
          <div className="w-20 h-20 bg-wedding-gold rounded-full mx-auto mb-4 flex items-center justify-center">
            <svg className="w-10 h-10 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4.354a4 4 0 110 5.292M15 21H3v-1a6 6 0 0112 0v1zm0 0h6v-1a6 6 0 00-9-5.197m13.5-9a2.5 2.5 0 11-5 0 2.5 2.5 0 015 0z" />
            </svg>
          </div>
          <h1 className="text-3xl font-elegant font-bold text-gray-900 mb-2">
            Join Wedding Event
          </h1>
          <p className="text-lg text-gray-600">
            Enter your event code to join the photo booth
          </p>
        </div>

        {/* Main Form */}
        <div className="bg-white rounded-2xl shadow-lg p-8">
          <form onSubmit={handleManualJoin} className="space-y-6">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-3">
                Event Code
              </label>
              <input
                type="text"
                value={eventCode}
                onChange={(e) => setEventCode(e.target.value.toUpperCase())}
                placeholder="ABC123"
                className="w-full p-4 border-2 border-gray-300 rounded-xl text-center text-3xl font-mono tracking-widest uppercase focus:ring-2 focus:ring-wedding-gold focus:border-wedding-gold transition-colors"
                maxLength={6}
                pattern="[A-Z0-9]{6}"
                autoComplete="off"
                autoFocus
                required
              />
              <p className="text-xs text-gray-500 mt-2 text-center">
                Ask your wedding organizer for the 6-character code
              </p>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Your Names (Optional)
              </label>
              <input
                type="text"
                value={guestNames}
                onChange={(e) => setGuestNames(e.target.value)}
                placeholder="John, Jane"
                className="w-full p-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-wedding-gold focus:border-transparent"
              />
              <p className="text-xs text-gray-500 mt-1">
                Separate multiple names with commas to identify your photos
              </p>
            </div>

            {error && (
              <div className="bg-red-50 border border-red-200 rounded-lg p-4">
                <div className="flex items-center">
                  <svg className="w-5 h-5 text-red-600 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                  </svg>
                  <p className="text-red-800 text-sm">{error}</p>
                </div>
              </div>
            )}

            <Button
              type="submit"
              loading={isLoading}
              className="w-full btn-primary py-4 text-lg"
              disabled={!eventCode.trim()}
            >
              Join Event & Start Taking Photos
            </Button>
          </form>
        </div>

        {/* Quick Actions */}
        <div className="mt-8 text-center space-y-4">
          <p className="text-gray-500 text-sm">
            Don't have an event code?
          </p>
          
          <div className="flex flex-col sm:flex-row gap-3 justify-center">
            <button
              onClick={() => navigate('/event-setup')}
              className="btn-secondary py-2 px-4"
            >
              Create New Event
            </button>
            
            <button
              onClick={() => navigate('/')}
              className="btn-ghost py-2 px-4"
            >
              Back to Home
            </button>
          </div>
        </div>

        {/* QR Code Instructions */}
        <div className="mt-8 bg-blue-50 rounded-lg p-4">
          <div className="flex items-start space-x-3">
            <div className="flex-shrink-0">
              <svg className="w-6 h-6 text-blue-600 mt-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
            </div>
            <div>
              <h3 className="text-sm font-medium text-blue-900 mb-1">
                Pro Tip: QR Code Access
              </h3>
              <p className="text-sm text-blue-800">
                If you scanned a QR code to get here, the event code should automatically fill in. 
                If not, check with your wedding organizer for the correct code.
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default EventJoin;