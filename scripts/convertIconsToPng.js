// Convert SVG icons to PNG using Sharp
// Run: npm install sharp && node scripts/convertIconsToPng.js

import fs from 'fs';
import path from 'path';

async function convertIcons() {
  try {
    const sharp = await import('sharp');
    
    const iconsDir = path.join(process.cwd(), 'public', 'icons');
    const svgFiles = fs.readdirSync(iconsDir).filter(file => file.endsWith('.svg'));
    
    console.log(`Converting ${svgFiles.length} SVG icons to PNG...`);
    
    for (const svgFile of svgFiles) {
      const svgPath = path.join(iconsDir, svgFile);
      const pngFile = svgFile.replace('.svg', '.png');
      const pngPath = path.join(iconsDir, pngFile);
      
      // Extract size from filename (e.g., icon-192x192.svg)
      const sizeMatch = svgFile.match(/(\d+)x\d+/);
      const size = sizeMatch ? parseInt(sizeMatch[1]) : 192;
      
      try {
        await sharp.default(svgPath)
          .resize(size, size)
          .png({ quality: 90, compressionLevel: 6 })
          .toFile(pngPath);
          
        console.log(`✓ Converted ${svgFile} to ${pngFile}`);
      } catch (error) {
        console.error(`✗ Failed to convert ${svgFile}:`, error.message);
      }
    }
    
    // Generate additional required icons
    const baseSvg = path.join(iconsDir, 'icon-192x192.svg');
    if (fs.existsSync(baseSvg)) {
      // Apple touch icon (180x180)
      await sharp.default(baseSvg)
        .resize(180, 180)
        .png()
        .toFile(path.join(iconsDir, 'icon-180x180.png'));
      console.log('✓ Generated Apple touch icon (180x180)');
      
      // Favicon sizes
      await sharp.default(baseSvg)
        .resize(32, 32)
        .png()
        .toFile(path.join(iconsDir, 'icon-32x32.png'));
        
      await sharp.default(baseSvg)
        .resize(16, 16)
        .png()
        .toFile(path.join(iconsDir, 'icon-16x16.png'));
      
      console.log('✓ Generated favicon icons');
      
      // Badge icon (monochrome, smaller)
      await sharp.default(baseSvg)
        .resize(72, 72)
        .png()
        .toFile(path.join(iconsDir, 'badge-72x72.png'));
      console.log('✓ Generated badge icon');
      
      // Social preview (larger)
      await sharp.default(baseSvg)
        .resize(1200, 630)
        .png()
        .toFile(path.join(iconsDir, 'social-preview.png'));
      console.log('✓ Generated social preview image');
    }
    
    console.log('\n🎉 All icons converted successfully!');
    console.log('\nGenerated icons:');
    
    const pngFiles = fs.readdirSync(iconsDir)
      .filter(file => file.endsWith('.png'))
      .sort((a, b) => {
        const aSize = parseInt(a.match(/\d+/) || '0');
        const bSize = parseInt(b.match(/\d+/) || '0');
        return aSize - bSize;
      });
      
    pngFiles.forEach(file => {
      const stats = fs.statSync(path.join(iconsDir, file));
      const sizeKB = Math.round(stats.size / 1024);
      console.log(`  ${file} (${sizeKB}KB)`);
    });
    
  } catch (error) {
    if (error.code === 'MODULE_NOT_FOUND') {
      console.error('\n❌ Sharp not found. Please install it first:');
      console.error('npm install sharp');
      console.error('\nThen run this script again.');
    } else {
      console.error('❌ Error converting icons:', error);
    }
    process.exit(1);
  }
}

convertIcons();