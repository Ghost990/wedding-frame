import React from 'react';
import { BrowserRouter as Router, Routes, Route } from 'react-router-dom';

// Simple Home component for testing
const SimpleHome = () => (
  <div className="min-h-screen bg-gradient-to-br from-yellow-50 to-pink-50 flex items-center justify-center p-4">
    <div className="max-w-2xl mx-auto text-center">
      <h1 className="text-4xl font-bold text-gray-800 mb-6">
        🎉 Wedding Frame 📸
      </h1>
      <p className="text-xl text-gray-600 mb-8">
        Your mobile photo booth for capturing wedding memories
      </p>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 max-w-md mx-auto">
        <button className="bg-wedding-gold text-white px-6 py-3 rounded-lg font-semibold hover:bg-yellow-600 transition-colors">
          Create Event
        </button>
        <button className="bg-wedding-rose text-white px-6 py-3 rounded-lg font-semibold hover:bg-pink-600 transition-colors">
          Join Event
        </button>
      </div>
      <div className="mt-8 text-sm text-gray-500">
        ✅ App is working! The complex components are being loaded...
      </div>
    </div>
  </div>
);

const SimpleApp: React.FC = () => {
  return (
    <Router>
      <Routes>
        <Route path="*" element={<SimpleHome />} />
      </Routes>
    </Router>
  );
};

export default SimpleApp;