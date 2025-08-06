# Wedding Frame

A beautiful, modern wedding photo booth web application built with React, TypeScript, and Vite. Create memorable moments with an elegant, easy-to-use photo capture and gallery experience.

## Features

- **📸 Camera Capture**: Easy-to-use camera interface with front/back camera switching
- **🖼️ Beautiful Gallery**: Elegant photo gallery with grid and list views
- **💾 Local Storage**: Photos are stored locally using browser storage
- **📱 Responsive Design**: Works seamlessly on desktop, tablet, and mobile devices
- **🎨 Wedding-Themed UI**: Beautiful color scheme with gold, cream, rose, and sage accents
- **⬇️ Photo Download**: Individual or bulk photo download capabilities
- **🗂️ Photo Management**: Select, organize, and delete photos with ease
- **🔄 State Management**: Robust state management with Zustand
- **☁️ Cloud Ready**: Pre-configured for Supabase integration

## Tech Stack

- **Frontend**: React 18 + TypeScript
- **Build Tool**: Vite
- **Styling**: Tailwind CSS with custom wedding theme
- **State Management**: Zustand with persistence
- **Routing**: React Router DOM
- **Cloud Storage**: Supabase (optional)
- **Camera API**: MediaDevices Web API

## Quick Start

### Prerequisites

- Node.js (v20+ recommended)
- npm or yarn

### Installation

1. Clone the repository:
```bash
git clone <repository-url>
cd wedding-frame
```

2. Install dependencies:
```bash
npm install
```

3. Start the development server:
```bash
npm run dev
```

4. Open your browser to `http://localhost:5173`

### Build for Production

```bash
npm run build
npm run preview
```

## Project Structure

```
src/
├── components/          # React components
│   ├── Layout.tsx      # Main app layout with navigation
│   ├── Home.tsx        # Landing page
│   ├── Camera.tsx      # Camera capture interface
│   └── Gallery.tsx     # Photo gallery and management
├── hooks/              # Custom React hooks
│   ├── useCamera.ts    # Camera functionality
│   └── usePhotoStore.ts # Zustand store for photos
├── services/           # External services
│   └── supabase.ts     # Supabase client configuration
├── types/              # TypeScript type definitions
│   └── index.ts        # Core app types
├── utils/              # Utility functions
│   ├── constants.ts    # App constants
│   └── helpers.ts      # Helper functions
└── styles/             # Global styles (ready for custom styles)
```

## Configuration

### Environment Variables

Create a `.env` file in the root directory for Supabase integration:

```env
VITE_SUPABASE_URL=your_supabase_project_url
VITE_SUPABASE_ANON_KEY=your_supabase_anon_key
```

### Tailwind Theme

The app includes a custom wedding color palette:

- **Gold**: #D4AF37 (Primary accent)
- **Cream**: #F5F5DC (Backgrounds)
- **Rose**: #FFC0CB (Soft accents)
- **Sage**: #9CAF88 (Natural accent)

## Usage

1. **Start a Session**: Enter an event name to begin capturing photos
2. **Take Photos**: Use the camera interface to capture beautiful moments
3. **View Gallery**: Browse photos in grid or list view
4. **Manage Photos**: Select, download, or delete photos as needed
5. **Download**: Save individual photos or download entire albums

## Camera Features

- **Front/Back Camera**: Switch between device cameras
- **High Resolution**: Captures photos at optimal quality
- **Real-time Preview**: See exactly what you're capturing
- **Touch Capture**: Simple tap-to-capture interface
- **Visual Feedback**: Photo preview after capture

## Browser Compatibility

- Chrome 85+
- Firefox 82+
- Safari 14+
- Edge 85+

*Note: Camera functionality requires HTTPS in production and camera permissions from the user.*

## Contributing

1. Fork the repository
2. Create a feature branch: `git checkout -b feature/amazing-feature`
3. Commit your changes: `git commit -m 'Add amazing feature'`
4. Push to the branch: `git push origin feature/amazing-feature`
5. Open a Pull Request

## License

This project is licensed under the MIT License - see the [LICENSE](LICENSE) file for details.

## Support

For support, please create an issue on GitHub or contact the development team.

---

**Wedding Frame** - Making moments memorable ✨
