/**
 * Wedding Props Library - SVG-based scalable graphics and frame templates
 * Provides pre-defined wedding props, frames, and position management utilities
 */

import { FrameConfig } from '../services/effects';

export interface WeddingProp {
  id: string;
  name: string;
  category: 'rings' | 'hearts' | 'flowers' | 'banners' | 'decorative' | 'text' | 'symbols';
  svgContent: string;
  defaultSize: { width: number; height: number };
  aspectRatio: number;
  color?: string;
  isColorizable: boolean;
  keywords: string[];
  popularity: number; // 1-10 for sorting
}

export interface WeddingFrame {
  id: string;
  name: string;
  category: 'elegant' | 'vintage' | 'modern' | 'romantic' | 'classic' | 'decorative';
  svgPath: string;
  viewBox: string;
  aspectRatio: number;
  borderWidth: number;
  defaultColor: string;
  isColorizable: boolean;
  cornerStyle: 'rounded' | 'sharp' | 'ornate';
  description: string;
}

export interface TextBanner {
  id: string;
  name: string;
  svgContent: string;
  textPath?: string; // For curved text
  maxCharacters: number;
  fontFamily: string;
  fontSize: number;
  defaultText: string;
}

// Wedding Props Collection
export const WEDDING_PROPS: WeddingProp[] = [
  // Hearts
  {
    id: 'heart-classic',
    name: 'Classic Heart',
    category: 'hearts',
    svgContent: `
      <svg viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg">
        <path d="M50 85c-2-2-16-14-25-25-8-10-10-20-5-30 4-8 12-10 20-5 5 3 8 8 10 14 2-6 5-11 10-14 8-5 16-3 20 5 5 10 3 20-5 30-9 11-23 23-25 25z" 
              fill="currentColor" stroke="none"/>
      </svg>
    `,
    defaultSize: { width: 80, height: 80 },
    aspectRatio: 1,
    color: '#e91e63',
    isColorizable: true,
    keywords: ['love', 'romance', 'wedding', 'heart'],
    popularity: 10
  },
  {
    id: 'heart-double',
    name: 'Double Hearts',
    category: 'hearts',
    svgContent: `
      <svg viewBox="0 0 150 100" xmlns="http://www.w3.org/2000/svg">
        <path d="M40 70c-2-2-12-10-18-18-6-7-7-14-3-21 3-6 9-7 14-3 4 2 6 6 7 10 1-4 3-8 7-10 5-4 11-3 14 3 4 7 2 14-3 21-6 8-16 16-18 18z" 
              fill="currentColor" opacity="0.9"/>
        <path d="M110 75c-2-2-12-10-18-18-6-7-7-14-3-21 3-6 9-7 14-3 4 2 6 6 7 10 1-4 3-8 7-10 5-4 11-3 14 3 4 7 2 14-3 21-6 8-16 16-18 18z" 
              fill="currentColor" opacity="0.7"/>
      </svg>
    `,
    defaultSize: { width: 120, height: 80 },
    aspectRatio: 1.5,
    color: '#e91e63',
    isColorizable: true,
    keywords: ['love', 'romance', 'hearts', 'couple'],
    popularity: 8
  },

  // Rings
  {
    id: 'wedding-rings',
    name: 'Wedding Rings',
    category: 'rings',
    svgContent: `
      <svg viewBox="0 0 120 80" xmlns="http://www.w3.org/2000/svg">
        <circle cx="35" cy="40" r="25" fill="none" stroke="currentColor" stroke-width="4"/>
        <circle cx="85" cy="40" r="25" fill="none" stroke="currentColor" stroke-width="4"/>
        <circle cx="35" cy="40" r="15" fill="none" stroke="currentColor" stroke-width="2" opacity="0.6"/>
        <circle cx="85" cy="40" r="15" fill="none" stroke="currentColor" stroke-width="2" opacity="0.6"/>
        <rect x="30" y="20" width="10" height="8" rx="2" fill="currentColor" opacity="0.8"/>
        <rect x="80" y="25" width="10" height="8" rx="2" fill="currentColor" opacity="0.8"/>
      </svg>
    `,
    defaultSize: { width: 100, height: 67 },
    aspectRatio: 1.5,
    color: '#ffd700',
    isColorizable: true,
    keywords: ['wedding', 'rings', 'marriage', 'commitment'],
    popularity: 9
  },

  // Flowers
  {
    id: 'rose-single',
    name: 'Rose',
    category: 'flowers',
    svgContent: `
      <svg viewBox="0 0 80 100" xmlns="http://www.w3.org/2000/svg">
        <path d="M40 20c-8 0-15 7-15 15s7 15 15 15 15-7 15-15-7-15-15-15z" fill="currentColor"/>
        <path d="M40 30c-5 0-10 4-10 10s4 10 10 10 10-4 10-10-4-10-10-10z" fill="currentColor" opacity="0.8"/>
        <path d="M40 35c-3 0-5 2-5 5s2 5 5 5 5-2 5-5-2-5-5-5z" fill="currentColor" opacity="0.6"/>
        <line x1="40" y1="50" x2="40" y2="85" stroke="currentColor" stroke-width="3" stroke-linecap="round"/>
        <path d="M35 65c-5-2-10-1-12 3s1 8 6 6c3-1 5-3 6-6z" fill="currentColor" opacity="0.7"/>
        <path d="M45 70c5-2 10-1 12 3s-1 8-6 6c-3-1-5-3-6-6z" fill="currentColor" opacity="0.7"/>
      </svg>
    `,
    defaultSize: { width: 64, height: 80 },
    aspectRatio: 0.8,
    color: '#e91e63',
    isColorizable: true,
    keywords: ['flower', 'rose', 'romance', 'nature'],
    popularity: 7
  },

  // Decorative Elements
  {
    id: 'flourish-elegant',
    name: 'Elegant Flourish',
    category: 'decorative',
    svgContent: `
      <svg viewBox="0 0 200 60" xmlns="http://www.w3.org/2000/svg">
        <path d="M10 30 C 30 10, 50 50, 70 30 C 90 10, 110 50, 130 30 C 150 10, 170 50, 190 30" 
              fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>
        <circle cx="70" cy="30" r="3" fill="currentColor"/>
        <circle cx="130" cy="30" r="3" fill="currentColor"/>
        <path d="M60 25 C 65 20, 75 20, 80 25" fill="none" stroke="currentColor" stroke-width="1"/>
        <path d="M120 35 C 125 40, 135 40, 140 35" fill="none" stroke="currentColor" stroke-width="1"/>
      </svg>
    `,
    defaultSize: { width: 160, height: 48 },
    aspectRatio: 3.33,
    color: '#d4af37',
    isColorizable: true,
    keywords: ['decorative', 'flourish', 'elegant', 'ornament'],
    popularity: 6
  },

  // Text Banners
  {
    id: 'banner-ribbon',
    name: 'Ribbon Banner',
    category: 'banners',
    svgContent: `
      <svg viewBox="0 0 200 80" xmlns="http://www.w3.org/2000/svg">
        <path d="M20 20 L180 20 L190 40 L180 60 L20 60 L10 40 Z" fill="currentColor" opacity="0.9"/>
        <path d="M20 25 L175 25 L180 40 L175 55 L20 55 L15 40 Z" fill="currentColor" opacity="0.7"/>
        <rect x="30" y="35" width="140" height="10" fill="white" opacity="0.8" rx="2"/>
      </svg>
    `,
    defaultSize: { width: 160, height: 64 },
    aspectRatio: 2.5,
    color: '#d4af37',
    isColorizable: true,
    keywords: ['banner', 'ribbon', 'text', 'label'],
    popularity: 8
  },

  // Symbols
  {
    id: 'dove-peace',
    name: 'Peace Dove',
    category: 'symbols',
    svgContent: `
      <svg viewBox="0 0 100 80" xmlns="http://www.w3.org/2000/svg">
        <path d="M20 40 C 15 35, 20 25, 30 30 L 45 25 C 50 20, 60 25, 65 35 C 70 45, 75 50, 85 45 L 90 50 C 85 55, 75 55, 65 50 L 50 55 C 40 60, 30 55, 25 45 Z" 
              fill="currentColor"/>
        <circle cx="35" cy="35" r="2" fill="white"/>
        <path d="M45 30 L 55 20 L 60 25 L 50 35" fill="currentColor" opacity="0.8"/>
        <path d="M65 35 C 75 30, 85 35, 80 45" fill="none" stroke="currentColor" stroke-width="2"/>
      </svg>
    `,
    defaultSize: { width: 80, height: 64 },
    aspectRatio: 1.25,
    color: '#ffffff',
    isColorizable: true,
    keywords: ['dove', 'peace', 'love', 'freedom'],
    popularity: 5
  }
];

// Wedding Frame Templates
export const WEDDING_FRAMES: WeddingFrame[] = [
  {
    id: 'elegant-classic',
    name: 'Elegant Classic',
    category: 'elegant',
    svgPath: 'M20 20 L380 20 L380 280 L20 280 Z M40 40 L360 40 L360 260 L40 260 Z',
    viewBox: '0 0 400 300',
    aspectRatio: 4/3,
    borderWidth: 20,
    defaultColor: '#d4af37',
    isColorizable: true,
    cornerStyle: 'sharp',
    description: 'Classic elegant frame with double border'
  },
  {
    id: 'vintage-ornate',
    name: 'Vintage Ornate',
    category: 'vintage',
    svgPath: 'M10 10 Q 15 5, 25 10 L 375 10 Q 390 5, 390 15 L 390 285 Q 395 295, 385 295 L 25 295 Q 10 300, 10 285 Z M30 30 L 370 30 L 370 270 L 30 270 Z',
    viewBox: '0 0 400 300',
    aspectRatio: 4/3,
    borderWidth: 25,
    defaultColor: '#8b4513',
    isColorizable: true,
    cornerStyle: 'ornate',
    description: 'Ornate vintage frame with curved corners'
  },
  {
    id: 'modern-minimal',
    name: 'Modern Minimal',
    category: 'modern',
    svgPath: 'M15 15 L385 15 L385 285 L15 285 Z M25 25 L375 25 L375 275 L25 275 Z',
    viewBox: '0 0 400 300',
    aspectRatio: 4/3,
    borderWidth: 10,
    defaultColor: '#2c2c2c',
    isColorizable: true,
    cornerStyle: 'sharp',
    description: 'Clean modern frame with minimal design'
  },
  {
    id: 'romantic-heart',
    name: 'Romantic Hearts',
    category: 'romantic',
    svgPath: 'M20 20 L380 20 L380 280 L20 280 Z M35 35 L365 35 L365 265 L35 265 Z',
    viewBox: '0 0 400 300',
    aspectRatio: 4/3,
    borderWidth: 15,
    defaultColor: '#e91e63',
    isColorizable: true,
    cornerStyle: 'rounded',
    description: 'Romantic frame with heart decorations'
  },
  {
    id: 'floral-wreath',
    name: 'Floral Wreath',
    category: 'decorative',
    svgPath: 'M25 25 L375 25 L375 275 L25 275 Z M40 40 L360 40 L360 260 L40 260 Z',
    viewBox: '0 0 400 300',
    aspectRatio: 4/3,
    borderWidth: 20,
    defaultColor: '#228b22',
    isColorizable: true,
    cornerStyle: 'ornate',
    description: 'Decorative frame with floral elements'
  }
];

// Text Banner Templates
export const TEXT_BANNERS: TextBanner[] = [
  {
    id: 'classic-ribbon',
    name: 'Classic Ribbon',
    svgContent: `
      <svg viewBox="0 0 300 60" xmlns="http://www.w3.org/2000/svg">
        <path d="M20 15 L280 15 L290 30 L280 45 L20 45 L10 30 Z" fill="currentColor"/>
        <text x="150" y="35" text-anchor="middle" font-family="{fontFamily}" font-size="{fontSize}" fill="white">
          {text}
        </text>
      </svg>
    `,
    maxCharacters: 20,
    fontFamily: 'serif',
    fontSize: 16,
    defaultText: 'Just Married'
  },
  {
    id: 'curved-banner',
    name: 'Curved Banner',
    svgContent: `
      <svg viewBox="0 0 300 80" xmlns="http://www.w3.org/2000/svg">
        <path id="curve" d="M 50 50 Q 150 20 250 50" fill="none"/>
        <text font-family="{fontFamily}" font-size="{fontSize}" fill="currentColor">
          <textPath href="#curve" startOffset="50%" text-anchor="middle">
            {text}
          </textPath>
        </text>
      </svg>
    `,
    textPath: 'curve',
    maxCharacters: 25,
    fontFamily: 'serif',
    fontSize: 18,
    defaultText: 'Happily Ever After'
  }
];

// Utility Functions

/**
 * Get props by category
 */
export const getPropsByCategory = (category: WeddingProp['category']): WeddingProp[] => {
  return WEDDING_PROPS.filter(prop => prop.category === category)
    .sort((a, b) => b.popularity - a.popularity);
};

/**
 * Search props by keywords
 */
export const searchProps = (query: string): WeddingProp[] => {
  const lowercaseQuery = query.toLowerCase();
  return WEDDING_PROPS.filter(prop => 
    prop.name.toLowerCase().includes(lowercaseQuery) ||
    prop.keywords.some(keyword => keyword.toLowerCase().includes(lowercaseQuery))
  ).sort((a, b) => b.popularity - a.popularity);
};

/**
 * Get most popular props
 */
export const getPopularProps = (limit: number = 10): WeddingProp[] => {
  return [...WEDDING_PROPS]
    .sort((a, b) => b.popularity - a.popularity)
    .slice(0, limit);
};

/**
 * Get frames by category
 */
export const getFramesByCategory = (category: WeddingFrame['category']): WeddingFrame[] => {
  return WEDDING_FRAMES.filter(frame => frame.category === category);
};

/**
 * Create SVG data URL from prop
 */
export const createPropSVGDataUrl = (prop: WeddingProp, color?: string): string => {
  let svgContent = prop.svgContent;
  
  if (color && prop.isColorizable) {
    svgContent = svgContent.replace(/currentColor/g, color);
  } else if (prop.color) {
    svgContent = svgContent.replace(/currentColor/g, prop.color);
  }

  const blob = new Blob([svgContent], { type: 'image/svg+xml' });
  return URL.createObjectURL(blob);
};

/**
 * Create frame SVG data URL
 */
export const createFrameSVGDataUrl = (frame: WeddingFrame, color?: string): string => {
  const frameColor = color || frame.defaultColor;
  const svg = `
    <svg viewBox="${frame.viewBox}" xmlns="http://www.w3.org/2000/svg">
      <path d="${frame.svgPath}" fill="none" stroke="${frameColor}" stroke-width="${frame.borderWidth}" />
    </svg>
  `;

  const blob = new Blob([svg], { type: 'image/svg+xml' });
  return URL.createObjectURL(blob);
};

/**
 * Create text banner SVG
 */
export const createTextBannerSVG = (
  banner: TextBanner,
  text: string,
  color: string = '#d4af37',
  textColor: string = 'white'
): string => {
  let svg = banner.svgContent
    .replace(/{text}/g, text.substring(0, banner.maxCharacters))
    .replace(/{fontFamily}/g, banner.fontFamily)
    .replace(/{fontSize}/g, banner.fontSize.toString())
    .replace(/currentColor/g, color)
    .replace(/fill="white"/g, `fill="${textColor}"`);

  return svg;
};

/**
 * Calculate optimal prop size based on canvas dimensions
 */
export const calculateOptimalPropSize = (
  prop: WeddingProp,
  canvasWidth: number,
  canvasHeight: number,
  scaleFactor: number = 0.2
): { width: number; height: number } => {
  const maxWidth = canvasWidth * scaleFactor;
  const maxHeight = canvasHeight * scaleFactor;
  
  let { width, height } = prop.defaultSize;
  const currentRatio = width / height;
  
  // Scale to fit within max dimensions while maintaining aspect ratio
  if (width > maxWidth) {
    width = maxWidth;
    height = width / currentRatio;
  }
  
  if (height > maxHeight) {
    height = maxHeight;
    width = height * currentRatio;
  }
  
  return { width: Math.round(width), height: Math.round(height) };
};

/**
 * Get random wedding props for quick selection
 */
export const getRandomWeddingProps = (count: number = 6): WeddingProp[] => {
  const shuffled = [...WEDDING_PROPS].sort(() => 0.5 - Math.random());
  return shuffled.slice(0, count);
};

/**
 * Validate prop position within canvas bounds
 */
export const validatePropPosition = (
  x: number,
  y: number,
  width: number,
  height: number,
  canvasWidth: number,
  canvasHeight: number
): { x: number; y: number } => {
  const minX = 0;
  const minY = 0;
  const maxX = canvasWidth - width;
  const maxY = canvasHeight - height;
  
  return {
    x: Math.max(minX, Math.min(maxX, x)),
    y: Math.max(minY, Math.min(maxY, y))
  };
};

// Export collections for easy access
export const WEDDING_PROP_CATEGORIES = [
  'hearts', 'rings', 'flowers', 'banners', 'decorative', 'text', 'symbols'
] as const;

export const WEDDING_FRAME_CATEGORIES = [
  'elegant', 'vintage', 'modern', 'romantic', 'classic', 'decorative'
] as const;

// Default wedding color palette
export const WEDDING_COLOR_PALETTE = [
  '#d4af37', // Gold
  '#ffffff', // White
  '#f8f8ff', // Ghost White
  '#e91e63', // Rose
  '#ff69b4', // Hot Pink
  '#dda0dd', // Plum
  '#8b4513', // Saddle Brown
  '#2c2c2c', // Dark Gray
  '#228b22', // Forest Green
  '#4169e1', // Royal Blue
];

export default {
  WEDDING_PROPS,
  WEDDING_FRAMES,
  TEXT_BANNERS,
  getPropsByCategory,
  searchProps,
  getPopularProps,
  getFramesByCategory,
  createPropSVGDataUrl,
  createFrameSVGDataUrl,
  createTextBannerSVG,
  calculateOptimalPropSize,
  getRandomWeddingProps,
  validatePropPosition,
  WEDDING_COLOR_PALETTE
};