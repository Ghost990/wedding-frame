// Icon generation script for Wedding Photo Booth PWA
// This script creates SVG-based icons that can be converted to PNG as needed

import fs from 'fs';
import path from 'path';

const iconSizes = [16, 32, 72, 96, 128, 144, 152, 192, 384, 512];
const publicDir = path.join(process.cwd(), 'public');
const iconsDir = path.join(publicDir, 'icons');

// Ensure icons directory exists
if (!fs.existsSync(iconsDir)) {
  fs.mkdirSync(iconsDir, { recursive: true });
}

// Wedding-themed SVG icon template
const createWeddingIconSVG = (size) => `
<svg width="${size}" height="${size}" viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg">
  <!-- Background -->
  <rect width="100" height="100" rx="20" fill="#f8d7da"/>
  
  <!-- Camera body -->
  <rect x="20" y="35" width="60" height="40" rx="8" fill="#374151"/>
  
  <!-- Camera lens -->
  <circle cx="50" cy="55" r="12" fill="#6b7280"/>
  <circle cx="50" cy="55" r="8" fill="#111827"/>
  <circle cx="50" cy="55" r="4" fill="#f3f4f6"/>
  
  <!-- Flash -->
  <rect x="65" y="40" width="8" height="4" rx="2" fill="#fef3c7"/>
  
  <!-- Viewfinder -->
  <rect x="35" y="40" width="6" height="3" rx="1" fill="#4b5563"/>
  
  <!-- Heart decoration -->
  <g transform="translate(50, 20)">
    <path d="M-6,-2 C-8,-6 -12,-6 -12,-2 C-12,2 -6,8 0,10 C6,8 12,2 12,-2 C12,-6 8,-6 6,-2 C4,-4 -4,-4 -6,-2 Z" 
          fill="#ec4899"/>
  </g>
  
  <!-- Wedding rings -->
  <g transform="translate(30, 75)">
    <circle r="4" fill="none" stroke="#fbbf24" stroke-width="1.5"/>
    <circle cx="8" cy="0" r="4" fill="none" stroke="#fbbf24" stroke-width="1.5"/>
  </g>
</svg>
`;

// Generate SVG icons
iconSizes.forEach(size => {
  const svgContent = createWeddingIconSVG(size);
  const filename = `icon-${size}x${size}.svg`;
  const filepath = path.join(iconsDir, filename);
  
  fs.writeFileSync(filepath, svgContent.trim());
  console.log(`Generated ${filename}`);
});

// Create additional specialized icons
const createCameraShortcutIcon = () => `
<svg width="192" height="192" viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg">
  <rect width="100" height="100" rx="20" fill="#3b82f6"/>
  <rect x="15" y="25" width="70" height="50" rx="10" fill="#ffffff"/>
  <circle cx="50" cy="50" r="15" fill="#3b82f6"/>
  <circle cx="50" cy="50" r="10" fill="#ffffff"/>
  <rect x="65" y="30" width="10" height="5" rx="2" fill="#fbbf24"/>
</svg>
`;

const createGalleryShortcutIcon = () => `
<svg width="192" height="192" viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg">
  <rect width="100" height="100" rx="20" fill="#10b981"/>
  <rect x="20" y="20" width="50" height="40" rx="4" fill="#ffffff"/>
  <rect x="30" y="40" width="50" height="40" rx="4" fill="#f3f4f6"/>
  <circle cx="35" cy="35" r="4" fill="#fbbf24"/>
  <path d="M25 50 L35 40 L45 50 L55 35 L65 45" fill="none" stroke="#10b981" stroke-width="2"/>
</svg>
`;

const createJoinShortcutIcon = () => `
<svg width="192" height="192" viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg">
  <rect width="100" height="100" rx="20" fill="#8b5cf6"/>
  <circle cx="40" cy="35" r="8" fill="#ffffff"/>
  <circle cx="60" cy="35" r="8" fill="#ffffff"/>
  <ellipse cx="40" cy="55" rx="12" ry="8" fill="#ffffff"/>
  <ellipse cx="60" cy="55" rx="12" ry="8" fill="#ffffff"/>
  <path d="M50 65 Q45 70 50 75 Q55 70 50 65" fill="#ec4899"/>
</svg>
`;

const createOfflineImagePlaceholder = () => `
<svg width="300" height="200" viewBox="0 0 300 200" xmlns="http://www.w3.org/2000/svg">
  <rect width="300" height="200" fill="#f3f4f6"/>
  <g transform="translate(150, 100)">
    <circle r="30" fill="#d1d5db"/>
    <path d="M-15,-10 L-5,-10 L-5,0 L15,0 L15,10 L5,10 L5,20 L-5,20 L-5,10 L-15,10 Z" fill="#9ca3af"/>
    <rect x="-20" y="15" width="40" height="3" rx="1" fill="#9ca3af"/>
  </g>
  <text x="150" y="150" text-anchor="middle" fill="#6b7280" font-family="sans-serif" font-size="14">
    Image offline
  </text>
</svg>
`;

// Generate shortcut icons
fs.writeFileSync(path.join(iconsDir, 'camera-shortcut.png'), createCameraShortcutIcon());
fs.writeFileSync(path.join(iconsDir, 'gallery-shortcut.png'), createGalleryShortcutIcon());
fs.writeFileSync(path.join(iconsDir, 'join-shortcut.png'), createJoinShortcutIcon());
fs.writeFileSync(path.join(iconsDir, 'offline-image-placeholder.png'), createOfflineImagePlaceholder());

console.log('Generated shortcut icons');

// Create browserconfig.xml for Windows tiles
const browserConfig = `<?xml version="1.0" encoding="utf-8"?>
<browserconfig>
  <msapplication>
    <tile>
      <square70x70logo src="/icons/icon-72x72.png"/>
      <square150x150logo src="/icons/icon-152x152.png"/>
      <square310x310logo src="/icons/icon-512x512.png"/>
      <TileColor>#f8d7da</TileColor>
    </tile>
  </msapplication>
</browserconfig>`;

fs.writeFileSync(path.join(publicDir, 'browserconfig.xml'), browserConfig);
console.log('Generated browserconfig.xml');

// Create a simple ping file for connection testing
fs.writeFileSync(path.join(publicDir, 'ping.txt'), 'pong');
console.log('Generated ping.txt for connection testing');

// Create robots.txt
const robotsTxt = `User-agent: *
Allow: /

# Wedding Photo Booth PWA
Sitemap: https://wedding-frame.app/sitemap.xml`;

fs.writeFileSync(path.join(publicDir, 'robots.txt'), robotsTxt);
console.log('Generated robots.txt');

console.log('\nPWA icon generation complete!');
console.log('\nNote: SVG icons have been generated. For production, consider converting them to PNG using a tool like:');
console.log('- Sharp (Node.js): https://github.com/lovell/sharp');
console.log('- ImageMagick: https://imagemagick.org/');
console.log('- Online converter: https://cloudconvert.com/svg-to-png');
console.log('\nTo convert all SVG icons to PNG, run:');
console.log('npm install sharp');
console.log('node scripts/convertIconsToPng.js');