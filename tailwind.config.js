/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        'wedding-gold': '#D4AF37',
        'wedding-cream': '#F5F5DC',
        'wedding-rose': '#FFC0CB',
        'wedding-sage': '#9CAF88',
      },
      fontFamily: {
        elegant: ['Playfair Display', 'serif'],
        modern: ['Inter', 'sans-serif'],
      },
      screens: {
        'xs': '375px',
        'sm': '640px',
        'md': '768px',
        'lg': '1024px',
        'xl': '1280px',
        '2xl': '1536px',
        // Mobile-first breakpoints
        'mobile': '480px',
        'tablet': '768px',
        'desktop': '1024px',
        // Orientation-based breakpoints
        'landscape': { 'raw': '(orientation: landscape)' },
        'portrait': { 'raw': '(orientation: portrait)' },
        // High DPI breakpoints
        'retina': { 'raw': '(-webkit-min-device-pixel-ratio: 2), (min-resolution: 192dpi)' },
        // Interaction-based breakpoints
        'touch': { 'raw': '(hover: none) and (pointer: coarse)' },
        'no-touch': { 'raw': '(hover: hover) and (pointer: fine)' },
      },
      spacing: {
        '18': '4.5rem',
        '88': '22rem',
        '128': '32rem',
        // Safe area spacing
        'safe-top': 'env(safe-area-inset-top)',
        'safe-bottom': 'env(safe-area-inset-bottom)',
        'safe-left': 'env(safe-area-inset-left)',
        'safe-right': 'env(safe-area-inset-right)',
      },
      minHeight: {
        'screen-mobile': ['100vh', '100dvh'],
        'touch': '44px',
      },
      maxHeight: {
        'screen-mobile': ['100vh', '100dvh'],
      },
      minWidth: {
        'touch': '44px',
      },
      aspectRatio: {
        'photo': '4/3',
        'portrait': '3/4',
        'square': '1/1',
        'video': '16/9',
        'mobile-video': '9/16',
      },
      borderRadius: {
        'xl': '0.75rem',
        '2xl': '1rem',
        '3xl': '1.5rem',
        '4xl': '2rem',
      },
      fontSize: {
        'xs': ['0.75rem', { lineHeight: '1rem' }],
        'sm': ['0.875rem', { lineHeight: '1.25rem' }],
        'base': ['1rem', { lineHeight: '1.5rem' }],
        'lg': ['1.125rem', { lineHeight: '1.75rem' }],
        'xl': ['1.25rem', { lineHeight: '1.75rem' }],
        '2xl': ['1.5rem', { lineHeight: '2rem' }],
        '3xl': ['1.875rem', { lineHeight: '2.25rem' }],
        '4xl': ['2.25rem', { lineHeight: '2.5rem' }],
        '5xl': ['3rem', { lineHeight: '1' }],
        '6xl': ['3.75rem', { lineHeight: '1' }],
        // Responsive text sizes
        'responsive-sm': 'clamp(0.75rem, 2vw, 0.875rem)',
        'responsive': 'clamp(0.875rem, 2.5vw, 1rem)',
        'responsive-lg': 'clamp(1rem, 3vw, 1.125rem)',
        'responsive-xl': 'clamp(1.125rem, 4vw, 1.5rem)',
        'responsive-2xl': 'clamp(1.5rem, 5vw, 2.25rem)',
      },
      animation: {
        'fade-in': 'fadeIn 0.2s ease-out',
        'fade-out': 'fadeOut 0.2s ease-out',
        'slide-in-left': 'slideInLeft 0.3s ease-out',
        'slide-in-right': 'slideInRight 0.3s ease-out',
        'slide-in-up': 'slideInUp 0.3s ease-out',
        'slide-in-down': 'slideInDown 0.3s ease-out',
        'scale-in': 'scaleIn 0.2s ease-out',
        'scale-out': 'scaleOut 0.2s ease-out',
        'bounce-gentle': 'bounceGentle 0.6s ease-out',
        'pulse-slow': 'pulse 3s cubic-bezier(0.4, 0, 0.6, 1) infinite',
        'wiggle': 'wiggle 1s ease-in-out infinite',
        'camera-flash': 'cameraFlash 0.3s ease-out',
        'shimmer': 'shimmer 2s linear infinite',
      },
      keyframes: {
        fadeIn: {
          '0%': { opacity: '0' },
          '100%': { opacity: '1' },
        },
        fadeOut: {
          '0%': { opacity: '1' },
          '100%': { opacity: '0' },
        },
        slideInLeft: {
          '0%': { transform: 'translateX(-100%)', opacity: '0' },
          '100%': { transform: 'translateX(0)', opacity: '1' },
        },
        slideInRight: {
          '0%': { transform: 'translateX(100%)', opacity: '0' },
          '100%': { transform: 'translateX(0)', opacity: '1' },
        },
        slideInUp: {
          '0%': { transform: 'translateY(100%)', opacity: '0' },
          '100%': { transform: 'translateY(0)', opacity: '1' },
        },
        slideInDown: {
          '0%': { transform: 'translateY(-100%)', opacity: '0' },
          '100%': { transform: 'translateY(0)', opacity: '1' },
        },
        scaleIn: {
          '0%': { transform: 'scale(0.8)', opacity: '0' },
          '100%': { transform: 'scale(1)', opacity: '1' },
        },
        scaleOut: {
          '0%': { transform: 'scale(1)', opacity: '1' },
          '100%': { transform: 'scale(0.8)', opacity: '0' },
        },
        bounceGentle: {
          '0%, 20%, 53%, 80%, 100%': { transform: 'translateY(0)' },
          '40%, 43%': { transform: 'translateY(-8px)' },
          '70%': { transform: 'translateY(-4px)' },
          '90%': { transform: 'translateY(-2px)' },
        },
        wiggle: {
          '0%, 100%': { transform: 'rotate(-3deg)' },
          '50%': { transform: 'rotate(3deg)' },
        },
        cameraFlash: {
          '0%': { opacity: '0' },
          '10%': { opacity: '0.9' },
          '100%': { opacity: '0' },
        },
        shimmer: {
          '0%': { transform: 'translateX(-100%)' },
          '100%': { transform: 'translateX(100%)' },
        },
      },
      backdropBlur: {
        'xs': '2px',
      },
      blur: {
        'xs': '2px',
      },
      dropShadow: {
        'glow': [
          '0 0px 20px rgba(255, 255, 0, 0.35)',
          '0 0px 65px rgba(255, 255, 0, 0.2)'
        ],
        'glow-sm': '0 0px 10px rgba(255, 255, 0, 0.25)',
      },
      zIndex: {
        '60': '60',
        '70': '70',
        '80': '80',
        '90': '90',
        '100': '100',
      },
      transitionProperty: {
        'height': 'height',
        'spacing': 'margin, padding',
        'size': 'width, height',
      },
      transitionTimingFunction: {
        'bounce-in': 'cubic-bezier(0.68, -0.55, 0.265, 1.55)',
        'ease-out-quart': 'cubic-bezier(0.25, 1, 0.5, 1)',
        'ease-in-quart': 'cubic-bezier(0.5, 0, 0.75, 0)',
      },
      transitionDelay: {
        '2000': '2000ms',
      },
    },
  },
  plugins: [
    // Custom plugin for mobile utilities
    function({ addUtilities, addComponents, theme }) {
      // Touch-friendly utilities
      addUtilities({
        '.touch-manipulation': {
          'touch-action': 'manipulation',
        },
        '.touch-pan-x': {
          'touch-action': 'pan-x',
        },
        '.touch-pan-y': {
          'touch-action': 'pan-y',
        },
        '.touch-pinch-zoom': {
          'touch-action': 'pinch-zoom',
        },
        '.touch-none': {
          'touch-action': 'none',
        },
        '.no-tap-highlight': {
          '-webkit-tap-highlight-color': 'transparent',
        },
        '.no-touch-callout': {
          '-webkit-touch-callout': 'none',
        },
        '.no-user-select': {
          '-webkit-user-select': 'none',
          'user-select': 'none',
        },
        '.hardware-acceleration': {
          '-webkit-transform': 'translateZ(0)',
          'transform': 'translateZ(0)',
        },
        '.smooth-scroll': {
          '-webkit-overflow-scrolling': 'touch',
          'scroll-behavior': 'smooth',
        },
        '.momentum-scroll': {
          '-webkit-overflow-scrolling': 'touch',
          'overflow-scrolling': 'touch',
        },
        '.overscroll-none': {
          'overscroll-behavior': 'none',
        },
        '.overscroll-contain': {
          'overscroll-behavior': 'contain',
        },
      });

      // Mobile-specific components
      addComponents({
        '.mobile-container': {
          'width': '100%',
          'max-width': '100vw',
          'margin-left': 'auto',
          'margin-right': 'auto',
          'padding-left': theme('spacing.4'),
          'padding-right': theme('spacing.4'),
          '@media (min-width: 640px)': {
            'padding-left': theme('spacing.6'),
            'padding-right': theme('spacing.6'),
          },
          '@media (min-width: 1024px)': {
            'max-width': theme('screens.lg'),
          },
          '@media (min-width: 1280px)': {
            'max-width': theme('screens.xl'),
          },
        },
        '.touch-button': {
          'min-height': '44px',
          'min-width': '44px',
          'display': 'inline-flex',
          'align-items': 'center',
          'justify-content': 'center',
          'touch-action': 'manipulation',
          '-webkit-tap-highlight-color': 'transparent',
          'transition-property': 'all',
          'transition-duration': '200ms',
          'transition-timing-function': 'cubic-bezier(0.4, 0, 0.2, 1)',
          '&:active': {
            'transform': 'scale(0.95)',
          },
        },
        '.mobile-modal': {
          '@media (max-width: 767px)': {
            'margin': '0',
            'max-width': '100%',
            'max-height': '100%',
            'border-radius': '0',
            'position': 'fixed',
            'inset': '0',
          },
        },
        '.safe-area-insets': {
          'padding-top': 'env(safe-area-inset-top)',
          'padding-bottom': 'env(safe-area-inset-bottom)',
          'padding-left': 'env(safe-area-inset-left)',
          'padding-right': 'env(safe-area-inset-right)',
        },
        '.photo-grid-mobile': {
          'display': 'grid',
          'gap': theme('spacing.2'),
          'grid-template-columns': 'repeat(2, 1fr)',
          '@media (min-width: 640px)': {
            'gap': theme('spacing.4'),
            'grid-template-columns': 'repeat(3, 1fr)',
          },
          '@media (min-width: 1024px)': {
            'grid-template-columns': 'repeat(4, 1fr)',
          },
          '@media (min-width: 1280px)': {
            'grid-template-columns': 'repeat(5, 1fr)',
          },
        },
      });
    },
  ],
}