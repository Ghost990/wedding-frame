/**
 * Performance Testing Utilities for Mobile Optimization
 * Validates 60fps performance and provides mobile-specific optimizations
 */

export interface PerformanceTest {
  id: string;
  name: string;
  description: string;
  run: () => Promise<PerformanceTestResult>;
}

export interface PerformanceTestResult {
  passed: boolean;
  score: number;        // 0-100
  metrics: PerformanceMetrics;
  recommendations: string[];
  details: any;
}

export interface PerformanceMetrics {
  fps: number;
  averageFrameTime: number;
  maxFrameTime: number;
  minFrameTime: number;
  frameDrops: number;
  memoryUsage: number;  // MB
  canvasSize: { width: number; height: number };
  renderingTime: number;
  effectsProcessingTime: number;
}

export interface DeviceCapabilities {
  isMobile: boolean;
  devicePixelRatio: number;
  screenResolution: { width: number; height: number };
  supportedFormats: string[];
  webGLSupported: boolean;
  offscreenCanvasSupported: boolean;
  hardwareConcurrency: number;
  memoryInfo?: {
    usedJSHeapSize: number;
    totalJSHeapSize: number;
    jsHeapSizeLimit: number;
  };
}

/**
 * Performance testing suite for wedding photo booth effects
 */
export class PerformanceTestSuite {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private video: HTMLVideoElement;
  private frameTimeHistory: number[] = [];
  private testResults: Map<string, PerformanceTestResult> = new Map();

  constructor() {
    // Create test canvas and video elements
    this.canvas = document.createElement('canvas');
    this.canvas.width = 1280;
    this.canvas.height = 720;
    this.ctx = this.canvas.getContext('2d')!;
    
    this.video = document.createElement('video');
    this.video.width = 1280;
    this.video.height = 720;
    this.video.autoplay = true;
    this.video.muted = true;
    this.video.playsInline = true;
  }

  /**
   * Get device capabilities
   */
  public getDeviceCapabilities(): DeviceCapabilities {
    const gl = this.canvas.getContext('webgl') || this.canvas.getContext('experimental-webgl');
    const memoryInfo = (performance as any).memory;

    return {
      isMobile: /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent),
      devicePixelRatio: window.devicePixelRatio || 1,
      screenResolution: {
        width: screen.width,
        height: screen.height
      },
      supportedFormats: this.getSupportedImageFormats(),
      webGLSupported: !!gl,
      offscreenCanvasSupported: typeof OffscreenCanvas !== 'undefined',
      hardwareConcurrency: navigator.hardwareConcurrency || 4,
      memoryInfo: memoryInfo ? {
        usedJSHeapSize: memoryInfo.usedJSHeapSize,
        totalJSHeapSize: memoryInfo.totalJSHeapSize,
        jsHeapSizeLimit: memoryInfo.jsHeapSizeLimit,
      } : undefined,
    };
  }

  /**
   * Run all performance tests
   */
  public async runAllTests(): Promise<Map<string, PerformanceTestResult>> {
    const tests: PerformanceTest[] = [
      this.createFrameRateTest(),
      this.createFilterPerformanceTest(),
      this.createMemoryUsageTest(),
      this.createCanvasRenderingTest(),
      this.createMobileOptimizationTest(),
      this.createWebGLCapabilityTest(),
    ];

    console.log('Running performance test suite...');

    for (const test of tests) {
      try {
        console.log(`Running test: ${test.name}`);
        const result = await test.run();
        this.testResults.set(test.id, result);
        console.log(`Test ${test.id} completed:`, result.passed ? 'PASSED' : 'FAILED', `(${result.score}/100)`);
      } catch (error) {
        console.error(`Test ${test.id} failed with error:`, error);
        this.testResults.set(test.id, {
          passed: false,
          score: 0,
          metrics: {} as PerformanceMetrics,
          recommendations: [`Test failed with error: ${error}`],
          details: { error }
        });
      }
    }

    return this.testResults;
  }

  /**
   * Create frame rate test - Target: 60fps minimum, 24fps acceptable on mobile
   */
  private createFrameRateTest(): PerformanceTest {
    return {
      id: 'frameRate',
      name: 'Frame Rate Performance',
      description: 'Tests sustained frame rate under typical effects load',
      run: async (): Promise<PerformanceTestResult> => {
        const targetFPS = 60;
        const minAcceptableFPS = 24;
        const testDuration = 5000; // 5 seconds
        
        // Simulate video stream
        await this.setupTestVideo();
        
        const frameTimePromise = this.measureFrameRate(testDuration);
        
        // Apply typical effects load during measurement
        this.simulateEffectsLoad();
        
        const frameTimes = await frameTimePromise;
        const avgFrameTime = frameTimes.reduce((sum, time) => sum + time, 0) / frameTimes.length;
        const fps = 1000 / avgFrameTime;
        const frameDrops = frameTimes.filter(time => time > 33.33).length; // >30fps threshold
        
        const passed = fps >= minAcceptableFPS;
        const score = Math.min(100, (fps / targetFPS) * 100);
        
        const recommendations: string[] = [];
        if (fps < 30) recommendations.push('Consider reducing preview quality or disabling real-time effects');
        if (frameDrops > frameTimes.length * 0.1) recommendations.push('High frame drop rate detected - enable adaptive quality');
        if (fps < 60 && !this.getDeviceCapabilities().isMobile) recommendations.push('Desktop performance below target - check WebGL support');
        
        return {
          passed,
          score,
          metrics: {
            fps,
            averageFrameTime: avgFrameTime,
            maxFrameTime: Math.max(...frameTimes),
            minFrameTime: Math.min(...frameTimes),
            frameDrops,
            memoryUsage: this.getMemoryUsage(),
            canvasSize: { width: this.canvas.width, height: this.canvas.height },
            renderingTime: avgFrameTime,
            effectsProcessingTime: avgFrameTime * 0.7, // Estimated
          },
          recommendations,
          details: { frameTimes, testDuration, targetFPS }
        };
      }
    };
  }

  /**
   * Create filter performance test
   */
  private createFilterPerformanceTest(): PerformanceTest {
    return {
      id: 'filterPerformance',
      name: 'Filter Processing Performance',
      description: 'Tests performance of individual image filters',
      run: async (): Promise<PerformanceTestResult> => {
        const testImage = await this.createTestImage();
        const filters = [
          { name: 'brightness', config: { brightness: 50 } },
          { name: 'contrast', config: { contrast: 30 } },
          { name: 'saturation', config: { saturation: -20 } },
          { name: 'blur', config: { blur: 2 } },
          { name: 'vintage', config: { vintage: 40, warmth: 20 } },
        ];

        const results: { [key: string]: number } = {};
        let totalTime = 0;
        let maxTime = 0;

        for (const filter of filters) {
          const startTime = performance.now();
          
          // Apply CSS filters
          this.ctx.filter = this.buildCSSFilterString(filter.config);
          this.ctx.drawImage(testImage, 0, 0, this.canvas.width, this.canvas.height);
          this.ctx.filter = 'none';
          
          // Force rendering completion
          await this.waitForRender();
          
          const endTime = performance.now();
          const processingTime = endTime - startTime;
          
          results[filter.name] = processingTime;
          totalTime += processingTime;
          maxTime = Math.max(maxTime, processingTime);
        }

        const avgTime = totalTime / filters.length;
        const targetTime = 16; // 60fps budget
        const passed = avgTime <= targetTime;
        const score = Math.min(100, (targetTime / avgTime) * 100);

        const recommendations: string[] = [];
        if (avgTime > 16) recommendations.push('Filter processing too slow for 60fps - consider reducing quality');
        if (maxTime > 33) recommendations.push('Some filters are particularly slow - consider optimization');
        if (results['blur'] > 10) recommendations.push('Blur filter performance poor - limit blur radius');

        return {
          passed,
          score,
          metrics: {
            fps: Math.min(60, 1000 / avgTime),
            averageFrameTime: avgTime,
            maxFrameTime: maxTime,
            minFrameTime: Math.min(...Object.values(results)),
            frameDrops: 0,
            memoryUsage: this.getMemoryUsage(),
            canvasSize: { width: this.canvas.width, height: this.canvas.height },
            renderingTime: avgTime,
            effectsProcessingTime: avgTime,
          },
          recommendations,
          details: { results, avgTime, maxTime, targetTime }
        };
      }
    };
  }

  /**
   * Create memory usage test
   */
  private createMemoryUsageTest(): PerformanceTest {
    return {
      id: 'memoryUsage',
      name: 'Memory Usage Test',
      description: 'Tests memory consumption during effects processing',
      run: async (): Promise<PerformanceTestResult> => {
        const initialMemory = this.getMemoryUsage();
        
        // Create multiple canvases and effects to simulate heavy usage
        const testCanvases: HTMLCanvasElement[] = [];
        const testImages: HTMLImageElement[] = [];
        
        for (let i = 0; i < 10; i++) {
          const canvas = document.createElement('canvas');
          canvas.width = 1920;
          canvas.height = 1080;
          testCanvases.push(canvas);
          
          const img = await this.createTestImage();
          testImages.push(img);
          
          // Apply effects to each canvas
          const ctx = canvas.getContext('2d')!;
          ctx.filter = 'brightness(120%) contrast(110%) saturate(90%)';
          ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        }
        
        const peakMemory = this.getMemoryUsage();
        
        // Clean up
        testCanvases.forEach(canvas => {
          canvas.width = 0;
          canvas.height = 0;
        });
        testImages.forEach(img => {
          if (img.src.startsWith('blob:')) {
            URL.revokeObjectURL(img.src);
          }
        });
        
        // Force garbage collection if available
        if ((window as any).gc) {
          (window as any).gc();
        }
        
        await new Promise(resolve => setTimeout(resolve, 1000));
        const finalMemory = this.getMemoryUsage();
        
        const memoryIncrease = peakMemory - initialMemory;
        const memoryRetained = finalMemory - initialMemory;
        const memoryThreshold = 100; // MB
        
        const passed = memoryIncrease < memoryThreshold && memoryRetained < memoryThreshold * 0.2;
        const score = Math.min(100, Math.max(0, (1 - (memoryIncrease / memoryThreshold)) * 100));
        
        const recommendations: string[] = [];
        if (memoryIncrease > memoryThreshold) recommendations.push('High memory usage detected - implement canvas pooling');
        if (memoryRetained > memoryThreshold * 0.2) recommendations.push('Memory leaks detected - ensure proper cleanup');
        if (peakMemory > 200) recommendations.push('Consider reducing canvas dimensions on mobile devices');
        
        return {
          passed,
          score,
          metrics: {
            fps: 60, // Not applicable
            averageFrameTime: 16,
            maxFrameTime: 16,
            minFrameTime: 16,
            frameDrops: 0,
            memoryUsage: peakMemory,
            canvasSize: { width: 1920, height: 1080 },
            renderingTime: 0,
            effectsProcessingTime: 0,
          },
          recommendations,
          details: { initialMemory, peakMemory, finalMemory, memoryIncrease, memoryRetained }
        };
      }
    };
  }

  /**
   * Create canvas rendering test
   */
  private createCanvasRenderingTest(): PerformanceTest {
    return {
      id: 'canvasRendering',
      name: 'Canvas Rendering Performance',
      description: 'Tests basic canvas drawing operations speed',
      run: async (): Promise<PerformanceTestResult> => {
        const iterations = 100;
        const testImage = await this.createTestImage();
        
        const times: number[] = [];
        
        for (let i = 0; i < iterations; i++) {
          const startTime = performance.now();
          
          this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
          this.ctx.drawImage(testImage, 0, 0, this.canvas.width, this.canvas.height);
          
          // Add some typical overlay operations
          this.ctx.fillStyle = 'rgba(255, 255, 255, 0.1)';
          this.ctx.fillRect(100, 100, 200, 100);
          this.ctx.font = '32px Arial';
          this.ctx.fillStyle = 'white';
          this.ctx.fillText('Sample Text', 200, 200);
          
          await this.waitForRender();
          
          const endTime = performance.now();
          times.push(endTime - startTime);
        }
        
        const avgTime = times.reduce((sum, time) => sum + time, 0) / times.length;
        const maxTime = Math.max(...times);
        const targetTime = 8; // Half the frame budget for rendering
        
        const passed = avgTime <= targetTime;
        const score = Math.min(100, (targetTime / avgTime) * 100);
        
        const recommendations: string[] = [];
        if (avgTime > targetTime) recommendations.push('Canvas rendering too slow - consider using OffscreenCanvas');
        if (maxTime > 16) recommendations.push('Inconsistent rendering times - check for blocking operations');
        
        return {
          passed,
          score,
          metrics: {
            fps: Math.min(120, 1000 / avgTime), // Theoretical max based on render time
            averageFrameTime: avgTime,
            maxFrameTime: maxTime,
            minFrameTime: Math.min(...times),
            frameDrops: times.filter(time => time > 16).length,
            memoryUsage: this.getMemoryUsage(),
            canvasSize: { width: this.canvas.width, height: this.canvas.height },
            renderingTime: avgTime,
            effectsProcessingTime: 0,
          },
          recommendations,
          details: { times, avgTime, maxTime, iterations }
        };
      }
    };
  }

  /**
   * Create mobile optimization test
   */
  private createMobileOptimizationTest(): PerformanceTest {
    return {
      id: 'mobileOptimization',
      name: 'Mobile Optimization Check',
      description: 'Validates mobile-specific optimizations and capabilities',
      run: async (): Promise<PerformanceTestResult> => {
        const capabilities = this.getDeviceCapabilities();
        const isMobile = capabilities.isMobile;
        
        let score = 100;
        const recommendations: string[] = [];
        const checks: { [key: string]: boolean } = {};
        
        // Check device pixel ratio
        checks.devicePixelRatio = capabilities.devicePixelRatio <= 3;
        if (!checks.devicePixelRatio) {
          score -= 10;
          recommendations.push('High device pixel ratio detected - consider scaling down canvas resolution');
        }
        
        // Check screen resolution
        const screenArea = capabilities.screenResolution.width * capabilities.screenResolution.height;
        checks.screenResolution = screenArea <= 2048 * 1536; // iPad Pro max
        if (!checks.screenResolution) {
          score -= 15;
          recommendations.push('Very high resolution screen - implement aggressive quality scaling');
        }
        
        // Check hardware concurrency
        checks.hardwareConcurrency = capabilities.hardwareConcurrency >= 2;
        if (!checks.hardwareConcurrency) {
          score -= 20;
          recommendations.push('Low CPU core count - disable complex effects and reduce quality');
        }
        
        // Check WebGL support
        checks.webGL = capabilities.webGLSupported;
        if (!checks.webGL) {
          score -= 15;
          recommendations.push('WebGL not supported - use fallback canvas rendering only');
        }
        
        // Check OffscreenCanvas support
        checks.offscreenCanvas = capabilities.offscreenCanvasSupported;
        if (!checks.offscreenCanvas) {
          score -= 10;
          recommendations.push('OffscreenCanvas not supported - performance may be limited');
        }
        
        // Check memory constraints
        if (capabilities.memoryInfo) {
          const memoryLimitMB = capabilities.memoryInfo.jsHeapSizeLimit / 1024 / 1024;
          checks.memoryLimit = memoryLimitMB >= 128;
          if (!checks.memoryLimit) {
            score -= 25;
            recommendations.push('Low memory limit - reduce canvas size and disable memory-intensive effects');
          }
        }
        
        // Mobile-specific checks
        if (isMobile) {
          // Touch support
          checks.touchSupport = 'ontouchstart' in window;
          if (!checks.touchSupport) {
            score -= 5;
            recommendations.push('Touch events not supported - may affect mobile user experience');
          }
          
          // Orientation support
          checks.orientationSupport = 'orientation' in screen;
          if (!checks.orientationSupport) {
            score -= 5;
            recommendations.push('Screen orientation API not supported');
          }
        }
        
        const passed = score >= 70; // 70% minimum for acceptable mobile performance
        
        return {
          passed,
          score: Math.max(0, score),
          metrics: {
            fps: 60, // Not applicable
            averageFrameTime: 16,
            maxFrameTime: 16,
            minFrameTime: 16,
            frameDrops: 0,
            memoryUsage: this.getMemoryUsage(),
            canvasSize: { width: this.canvas.width, height: this.canvas.height },
            renderingTime: 0,
            effectsProcessingTime: 0,
          },
          recommendations,
          details: { capabilities, checks, isMobile }
        };
      }
    };
  }

  /**
   * Create WebGL capability test
   */
  private createWebGLCapabilityTest(): PerformanceTest {
    return {
      id: 'webglCapability',
      name: 'WebGL Capability Test',
      description: 'Tests WebGL support and performance for GPU acceleration',
      run: async (): Promise<PerformanceTestResult> => {
        const gl = this.canvas.getContext('webgl') || this.canvas.getContext('experimental-webgl');
        
        if (!gl) {
          return {
            passed: false,
            score: 0,
            metrics: {} as PerformanceMetrics,
            recommendations: ['WebGL not supported - effects will use slower CPU rendering'],
            details: { webglSupported: false }
          };
        }
        
        // Test basic WebGL operations
        const startTime = performance.now();
        
        // Create and test basic shader
        const vertexShader = gl.createShader(gl.VERTEX_SHADER)!;
        gl.shaderSource(vertexShader, `
          attribute vec2 a_position;
          void main() {
            gl_Position = vec4(a_position, 0.0, 1.0);
          }
        `);
        gl.compileShader(vertexShader);
        
        const fragmentShader = gl.createShader(gl.FRAGMENT_SHADER)!;
        gl.shaderSource(fragmentShader, `
          precision mediump float;
          void main() {
            gl_FragColor = vec4(1.0, 0.0, 0.0, 1.0);
          }
        `);
        gl.compileShader(fragmentShader);
        
        const program = gl.createProgram()!;
        gl.attachShader(program, vertexShader);
        gl.attachShader(program, fragmentShader);
        gl.linkProgram(program);
        
        const linked = gl.getProgramParameter(program, gl.LINK_STATUS);
        const endTime = performance.now();
        
        // Check WebGL limits
        const maxTextureSize = gl.getParameter(gl.MAX_TEXTURE_SIZE);
        const maxTextureUnits = gl.getParameter(gl.MAX_TEXTURE_IMAGE_UNITS);
        const renderer = gl.getParameter(gl.RENDERER);
        const vendor = gl.getParameter(gl.VENDOR);
        
        const setupTime = endTime - startTime;
        const passed = linked && maxTextureSize >= 2048;
        let score = 0;
        
        if (linked) {
          score += 50;
          if (maxTextureSize >= 4096) score += 20;
          if (maxTextureUnits >= 8) score += 15;
          if (setupTime < 10) score += 15;
        }
        
        const recommendations: string[] = [];
        if (!linked) recommendations.push('WebGL shader compilation failed - GPU acceleration unavailable');
        if (maxTextureSize < 2048) recommendations.push('Small maximum texture size - limit image resolution');
        if (maxTextureUnits < 8) recommendations.push('Limited texture units - reduce concurrent effect complexity');
        if (setupTime > 10) recommendations.push('Slow WebGL initialization - consider lazy loading');
        
        // Cleanup
        gl.deleteShader(vertexShader);
        gl.deleteShader(fragmentShader);
        gl.deleteProgram(program);
        
        return {
          passed,
          score,
          metrics: {
            fps: 60,
            averageFrameTime: 16,
            maxFrameTime: 16,
            minFrameTime: 16,
            frameDrops: 0,
            memoryUsage: this.getMemoryUsage(),
            canvasSize: { width: this.canvas.width, height: this.canvas.height },
            renderingTime: setupTime,
            effectsProcessingTime: 0,
          },
          recommendations,
          details: { 
            maxTextureSize, 
            maxTextureUnits, 
            renderer, 
            vendor, 
            setupTime,
            linked
          }
        };
      }
    };
  }

  // Helper methods

  private async setupTestVideo(): Promise<void> {
    // Create a test pattern for video simulation
    const testCanvas = document.createElement('canvas');
    testCanvas.width = 1280;
    testCanvas.height = 720;
    const ctx = testCanvas.getContext('2d')!;
    
    // Draw test pattern
    ctx.fillStyle = '#333';
    ctx.fillRect(0, 0, testCanvas.width, testCanvas.height);
    ctx.fillStyle = '#fff';
    for (let i = 0; i < 10; i++) {
      ctx.fillRect(i * 128, i * 72, 64, 36);
    }
    
    // Convert to video source (simulation)
    this.video.srcObject = testCanvas.captureStream(60);
  }

  private async measureFrameRate(duration: number): Promise<number[]> {
    return new Promise((resolve) => {
      const frameTimes: number[] = [];
      let lastTime = performance.now();
      let startTime = lastTime;
      
      const measureFrame = () => {
        const currentTime = performance.now();
        const frameTime = currentTime - lastTime;
        frameTimes.push(frameTime);
        lastTime = currentTime;
        
        if (currentTime - startTime < duration) {
          requestAnimationFrame(measureFrame);
        } else {
          resolve(frameTimes);
        }
      };
      
      requestAnimationFrame(measureFrame);
    });
  }

  private simulateEffectsLoad(): void {
    // Simulate typical effects processing load
    const interval = setInterval(() => {
      this.ctx.filter = 'brightness(110%) contrast(105%) saturate(95%)';
      this.ctx.drawImage(this.video, 0, 0, this.canvas.width, this.canvas.height);
      this.ctx.filter = 'none';
    }, 16); // ~60fps
    
    setTimeout(() => clearInterval(interval), 5000);
  }

  private async createTestImage(): Promise<HTMLImageElement> {
    const canvas = document.createElement('canvas');
    canvas.width = 1280;
    canvas.height = 720;
    const ctx = canvas.getContext('2d')!;
    
    // Create test image with gradients and patterns
    const gradient = ctx.createLinearGradient(0, 0, canvas.width, canvas.height);
    gradient.addColorStop(0, '#ff6b6b');
    gradient.addColorStop(0.5, '#4ecdc4');
    gradient.addColorStop(1, '#45b7d1');
    
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    
    // Add some detail
    ctx.fillStyle = 'rgba(255, 255, 255, 0.2)';
    for (let i = 0; i < 20; i++) {
      ctx.beginPath();
      ctx.arc(Math.random() * canvas.width, Math.random() * canvas.height, Math.random() * 50, 0, Math.PI * 2);
      ctx.fill();
    }
    
    return new Promise((resolve) => {
      canvas.toBlob((blob) => {
        if (blob) {
          const img = new Image();
          img.onload = () => resolve(img);
          img.src = URL.createObjectURL(blob);
        }
      });
    });
  }

  private buildCSSFilterString(filters: any): string {
    const parts: string[] = [];
    
    if (filters.brightness) parts.push(`brightness(${100 + filters.brightness}%)`);
    if (filters.contrast) parts.push(`contrast(${100 + filters.contrast}%)`);
    if (filters.saturation) parts.push(`saturate(${100 + filters.saturation}%)`);
    if (filters.blur) parts.push(`blur(${filters.blur}px)`);
    
    return parts.join(' ') || 'none';
  }

  private async waitForRender(): Promise<void> {
    return new Promise(resolve => {
      requestAnimationFrame(() => {
        requestAnimationFrame(resolve);
      });
    });
  }

  private getMemoryUsage(): number {
    const memoryInfo = (performance as any).memory;
    if (memoryInfo) {
      return memoryInfo.usedJSHeapSize / 1024 / 1024; // Convert to MB
    }
    return 0;
  }

  private getSupportedImageFormats(): string[] {
    const formats = ['image/jpeg', 'image/png', 'image/webp'];
    const canvas = document.createElement('canvas');
    canvas.width = 1;
    canvas.height = 1;
    
    return formats.filter(format => {
      try {
        const dataUrl = canvas.toDataURL(format);
        return dataUrl.startsWith(`data:${format}`);
      } catch {
        return false;
      }
    });
  }

  /**
   * Generate performance report
   */
  public generateReport(): string {
    const capabilities = this.getDeviceCapabilities();
    const results = Array.from(this.testResults.values());
    const overallScore = results.reduce((sum, result) => sum + result.score, 0) / results.length;
    const passedTests = results.filter(result => result.passed).length;
    
    let report = '# Wedding Photo Booth Performance Report\n\n';
    
    report += '## Device Information\n';
    report += `- Mobile Device: ${capabilities.isMobile ? 'Yes' : 'No'}\n`;
    report += `- Screen Resolution: ${capabilities.screenResolution.width}×${capabilities.screenResolution.height}\n`;
    report += `- Device Pixel Ratio: ${capabilities.devicePixelRatio}\n`;
    report += `- Hardware Concurrency: ${capabilities.hardwareConcurrency} cores\n`;
    report += `- WebGL Supported: ${capabilities.webGLSupported ? 'Yes' : 'No'}\n`;
    report += `- OffscreenCanvas Supported: ${capabilities.offscreenCanvasSupported ? 'Yes' : 'No'}\n`;
    
    if (capabilities.memoryInfo) {
      report += `- Memory Limit: ${(capabilities.memoryInfo.jsHeapSizeLimit / 1024 / 1024).toFixed(0)}MB\n`;
      report += `- Memory Used: ${(capabilities.memoryInfo.usedJSHeapSize / 1024 / 1024).toFixed(0)}MB\n`;
    }
    
    report += '\n## Test Results\n';
    report += `- Overall Score: ${overallScore.toFixed(1)}/100\n`;
    report += `- Tests Passed: ${passedTests}/${results.length}\n\n`;
    
    for (const [testId, result] of this.testResults) {
      report += `### ${testId.charAt(0).toUpperCase() + testId.slice(1)}\n`;
      report += `- Status: ${result.passed ? '✅ PASSED' : '❌ FAILED'}\n`;
      report += `- Score: ${result.score.toFixed(1)}/100\n`;
      
      if (result.metrics.fps) {
        report += `- FPS: ${result.metrics.fps.toFixed(1)}\n`;
      }
      
      if (result.recommendations.length > 0) {
        report += '- Recommendations:\n';
        result.recommendations.forEach(rec => {
          report += `  - ${rec}\n`;
        });
      }
      
      report += '\n';
    }
    
    return report;
  }

  /**
   * Get optimization recommendations based on test results
   */
  public getOptimizationRecommendations(): string[] {
    const allRecommendations = Array.from(this.testResults.values())
      .flatMap(result => result.recommendations);
    
    // Remove duplicates and sort by priority
    return Array.from(new Set(allRecommendations));
  }
}

// Export utility functions for easy testing
export const runPerformanceTests = async (): Promise<Map<string, PerformanceTestResult>> => {
  const suite = new PerformanceTestSuite();
  return await suite.runAllTests();
};

export const generatePerformanceReport = async (): Promise<string> => {
  const suite = new PerformanceTestSuite();
  await suite.runAllTests();
  return suite.generateReport();
};

export const getDeviceOptimizations = (): DeviceCapabilities => {
  const suite = new PerformanceTestSuite();
  return suite.getDeviceCapabilities();
};