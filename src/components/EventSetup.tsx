/**
 * EventSetup Component
 * Allows users to create a new wedding event or join an existing one
 */

import React, { useState, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { useEvent } from '../hooks/useEvent';
import { Button, Modal } from './UI';
import { ROUTES } from '../utils/constants';

const EventSetup: React.FC = () => {
  const navigate = useNavigate();
  const { createEvent, joinEvent, createGuestSession, isLoading, error, clearError } = useEvent();
  
  // State
  const [activeTab, setActiveTab] = useState<'create' | 'join'>('join');
  const [showAdvancedSettings, setShowAdvancedSettings] = useState(false);
  
  // Create event form
  const [eventForm, setEventForm] = useState({
    name: '',
    date: '',
    venue: '',
    coupleNames: '',
    hashtag: '',
    maxGuests: '',
    enableGuestNames: true,
    enableEffects: true,
    enableProps: true,
    moderatePhotos: false,
    allowGuestDownloads: true,
  });
  
  // Join event form
  const [joinForm, setJoinForm] = useState({
    eventCode: '',
    guestNames: '',
  });

  // Handle create event
  const handleCreateEvent = useCallback(async (e: React.FormEvent) => {
    e.preventDefault();
    clearError();

    if (!eventForm.name.trim() || !eventForm.date) {
      return;
    }

    try {
      const event = await createEvent({
        name: eventForm.name.trim(),
        date: eventForm.date,
        venue: eventForm.venue.trim() || undefined,
        coupleNames: eventForm.coupleNames.trim() || undefined,
        hashtag: eventForm.hashtag.trim() || undefined,
        maxGuests: eventForm.maxGuests ? parseInt(eventForm.maxGuests) : undefined,
        settings: {
          enableGuestNames: eventForm.enableGuestNames,
          enableEffects: eventForm.enableEffects,
          enableProps: eventForm.enableProps,
          moderatePhotos: eventForm.moderatePhotos,
          allowGuestDownloads: eventForm.allowGuestDownloads,
          enableRealTimeGallery: true,
          theme: 'classic',
        },
      });

      // Create a host session
      await createGuestSession(event.id, ['Host']);
      
      // Navigate to camera
      navigate(ROUTES.CAMERA);
    } catch (error) {
      // Error is handled by the hook and displayed via toast
      console.error('Create event error:', error);
    }
  }, [eventForm, createEvent, createGuestSession, navigate, clearError]);

  // Handle join event
  const handleJoinEvent = useCallback(async (e: React.FormEvent) => {
    e.preventDefault();
    clearError();

    if (!joinForm.eventCode.trim()) {
      return;
    }

    try {
      await joinEvent(joinForm.eventCode.trim());
      
      // Create guest session with names if provided
      const guestNames = joinForm.guestNames.trim()
        ? joinForm.guestNames.split(',').map(name => name.trim()).filter(Boolean)
        : undefined;
      
      await createGuestSession(undefined, guestNames);
      
      // Navigate to camera
      navigate(ROUTES.CAMERA);
    } catch (error) {
      // Error is handled by the hook and displayed via toast
      console.error('Join event error:', error);
    }
  }, [joinForm, joinEvent, createGuestSession, navigate, clearError]);

  // Update event form
  const updateEventForm = useCallback((field: string, value: any) => {
    setEventForm(prev => ({ ...prev, [field]: value }));
  }, []);

  // Update join form
  const updateJoinForm = useCallback((field: string, value: string) => {
    setJoinForm(prev => ({ ...prev, [field]: value }));
  }, []);

  return (
    <div className="min-h-screen bg-gradient-to-br from-yellow-50 to-pink-50 flex items-center justify-center p-4">
      <div className="max-w-2xl mx-auto">
        {/* Header */}
        <div className="text-center mb-8">
          <h1 className="text-4xl font-elegant font-bold text-gray-900 mb-4">
            Wedding Photo Booth
          </h1>
          <p className="text-xl text-gray-600">
            Create or join a wedding event to start capturing memories
          </p>
        </div>

        {/* Tab Navigation */}
        <div className="bg-white rounded-t-2xl shadow-lg">
          <div className="flex border-b border-gray-200">
            <button
              onClick={() => setActiveTab('join')}
              className={`flex-1 py-4 px-6 text-center font-medium transition-colors ${
                activeTab === 'join'
                  ? 'text-wedding-gold border-b-2 border-wedding-gold bg-yellow-50'
                  : 'text-gray-600 hover:text-gray-800'
              }`}
            >
              Join Event
            </button>
            <button
              onClick={() => setActiveTab('create')}
              className={`flex-1 py-4 px-6 text-center font-medium transition-colors ${
                activeTab === 'create'
                  ? 'text-wedding-gold border-b-2 border-wedding-gold bg-yellow-50'
                  : 'text-gray-600 hover:text-gray-800'
              }`}
            >
              Create Event
            </button>
          </div>

          <div className="p-8">
            {/* Join Event Tab */}
            {activeTab === 'join' && (
              <div>
                <h2 className="text-2xl font-semibold text-gray-900 mb-6">
                  Join Wedding Event
                </h2>
                <p className="text-gray-600 mb-6">
                  Enter the event code provided by the wedding organizer to join the photo booth.
                </p>

                <form onSubmit={handleJoinEvent} className="space-y-6">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Event Code *
                    </label>
                    <input
                      type="text"
                      value={joinForm.eventCode}
                      onChange={(e) => updateJoinForm('eventCode', e.target.value.toUpperCase())}
                      placeholder="Enter 6-digit event code"
                      className="w-full p-4 border border-gray-300 rounded-xl text-center text-2xl font-mono tracking-widest uppercase focus:ring-2 focus:ring-wedding-gold focus:border-transparent"
                      maxLength={6}
                      pattern="[A-Z0-9]{6}"
                      required
                    />
                    <p className="text-xs text-gray-500 mt-1">
                      Example: ABC123
                    </p>
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Your Names (Optional)
                    </label>
                    <input
                      type="text"
                      value={joinForm.guestNames}
                      onChange={(e) => updateJoinForm('guestNames', e.target.value)}
                      placeholder="John, Jane (separate names with commas)"
                      className="w-full p-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-wedding-gold focus:border-transparent"
                    />
                    <p className="text-xs text-gray-500 mt-1">
                      This helps identify your photos in the gallery
                    </p>
                  </div>

                  {error && (
                    <div className="bg-red-50 border border-red-200 rounded-lg p-4">
                      <p className="text-red-800 text-sm">{error}</p>
                    </div>
                  )}

                  <Button
                    type="submit"
                    loading={isLoading}
                    className="w-full btn-primary py-4 text-lg"
                    disabled={!joinForm.eventCode.trim()}
                  >
                    Join Event
                  </Button>
                </form>
              </div>
            )}

            {/* Create Event Tab */}
            {activeTab === 'create' && (
              <div>
                <h2 className="text-2xl font-semibold text-gray-900 mb-6">
                  Create Wedding Event
                </h2>
                <p className="text-gray-600 mb-6">
                  Set up a new wedding photo booth event for your special day.
                </p>

                <form onSubmit={handleCreateEvent} className="space-y-6">
                  <div className="grid md:grid-cols-2 gap-6">
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-2">
                        Event Name *
                      </label>
                      <input
                        type="text"
                        value={eventForm.name}
                        onChange={(e) => updateEventForm('name', e.target.value)}
                        placeholder="Sarah & John's Wedding"
                        className="w-full p-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-wedding-gold focus:border-transparent"
                        required
                      />
                    </div>

                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-2">
                        Wedding Date *
                      </label>
                      <input
                        type="date"
                        value={eventForm.date}
                        onChange={(e) => updateEventForm('date', e.target.value)}
                        className="w-full p-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-wedding-gold focus:border-transparent"
                        required
                      />
                    </div>
                  </div>

                  <div className="grid md:grid-cols-2 gap-6">
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-2">
                        Venue
                      </label>
                      <input
                        type="text"
                        value={eventForm.venue}
                        onChange={(e) => updateEventForm('venue', e.target.value)}
                        placeholder="Grand Ballroom"
                        className="w-full p-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-wedding-gold focus:border-transparent"
                      />
                    </div>

                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-2">
                        Couple Names
                      </label>
                      <input
                        type="text"
                        value={eventForm.coupleNames}
                        onChange={(e) => updateEventForm('coupleNames', e.target.value)}
                        placeholder="Sarah & John"
                        className="w-full p-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-wedding-gold focus:border-transparent"
                      />
                    </div>
                  </div>

                  <div className="grid md:grid-cols-2 gap-6">
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-2">
                        Wedding Hashtag
                      </label>
                      <input
                        type="text"
                        value={eventForm.hashtag}
                        onChange={(e) => updateEventForm('hashtag', e.target.value)}
                        placeholder="#SarahAndJohn2024"
                        className="w-full p-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-wedding-gold focus:border-transparent"
                      />
                    </div>

                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-2">
                        Max Guests
                      </label>
                      <input
                        type="number"
                        value={eventForm.maxGuests}
                        onChange={(e) => updateEventForm('maxGuests', e.target.value)}
                        placeholder="100"
                        min="1"
                        max="1000"
                        className="w-full p-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-wedding-gold focus:border-transparent"
                      />
                    </div>
                  </div>

                  {/* Advanced Settings */}
                  <div>
                    <button
                      type="button"
                      onClick={() => setShowAdvancedSettings(!showAdvancedSettings)}
                      className="flex items-center text-wedding-gold hover:text-yellow-700 font-medium"
                    >
                      <svg
                        className={`w-4 h-4 mr-2 transition-transform ${
                          showAdvancedSettings ? 'rotate-90' : ''
                        }`}
                        fill="none"
                        stroke="currentColor"
                        viewBox="0 0 24 24"
                      >
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                      </svg>
                      Advanced Settings
                    </button>

                    {showAdvancedSettings && (
                      <div className="mt-4 p-4 bg-gray-50 rounded-lg space-y-4">
                        <div className="grid md:grid-cols-2 gap-4">
                          <label className="flex items-center">
                            <input
                              type="checkbox"
                              checked={eventForm.enableGuestNames}
                              onChange={(e) => updateEventForm('enableGuestNames', e.target.checked)}
                              className="mr-3 rounded"
                            />
                            <span className="text-sm text-gray-700">Enable guest names</span>
                          </label>

                          <label className="flex items-center">
                            <input
                              type="checkbox"
                              checked={eventForm.enableEffects}
                              onChange={(e) => updateEventForm('enableEffects', e.target.checked)}
                              className="mr-3 rounded"
                            />
                            <span className="text-sm text-gray-700">Enable photo effects</span>
                          </label>

                          <label className="flex items-center">
                            <input
                              type="checkbox"
                              checked={eventForm.enableProps}
                              onChange={(e) => updateEventForm('enableProps', e.target.checked)}
                              className="mr-3 rounded"
                            />
                            <span className="text-sm text-gray-700">Enable wedding props</span>
                          </label>

                          <label className="flex items-center">
                            <input
                              type="checkbox"
                              checked={eventForm.allowGuestDownloads}
                              onChange={(e) => updateEventForm('allowGuestDownloads', e.target.checked)}
                              className="mr-3 rounded"
                            />
                            <span className="text-sm text-gray-700">Allow guest downloads</span>
                          </label>

                          <label className="flex items-center">
                            <input
                              type="checkbox"
                              checked={eventForm.moderatePhotos}
                              onChange={(e) => updateEventForm('moderatePhotos', e.target.checked)}
                              className="mr-3 rounded"
                            />
                            <span className="text-sm text-gray-700">Moderate photos</span>
                          </label>
                        </div>
                      </div>
                    )}
                  </div>

                  {error && (
                    <div className="bg-red-50 border border-red-200 rounded-lg p-4">
                      <p className="text-red-800 text-sm">{error}</p>
                    </div>
                  )}

                  <Button
                    type="submit"
                    loading={isLoading}
                    className="w-full btn-primary py-4 text-lg"
                    disabled={!eventForm.name.trim() || !eventForm.date}
                  >
                    Create Event
                  </Button>
                </form>
              </div>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="text-center mt-8">
          <p className="text-gray-500 text-sm">
            Need help? Contact your wedding organizer for the event code.
          </p>
        </div>
      </div>
    </div>
  );
};

export default EventSetup;