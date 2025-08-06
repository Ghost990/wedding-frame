/**
 * EffectsPanel Component - Filter and effects selection UI
 * Provides intuitive interface for applying photo effects, filters, and wedding-themed enhancements
 */

import React, { useState, useCallback, useMemo } from 'react';
import { FilterValues, FilterConfig, FILTER_PRESETS } from '../services/effects';
import { 
  WEDDING_FRAMES, 
  WEDDING_PROPS, 
  getPropsByCategory, 
  getFramesByCategory,
  WEDDING_COLOR_PALETTE 
} from '../utils/weddingProps';

interface EffectsPanelProps {
  currentFilters: FilterValues;
  selectedPreset: string;
  onFilterChange: (key: keyof FilterValues, value: number) => void;
  onFiltersChange: (filters: Partial<FilterValues>) => void;
  onPresetChange: (presetId: string) => void;
  onFrameSelect: (frameId: string | null) => void;
  onPropAdd: (propId: string) => void;
  onTextAdd: () => void;
  selectedFrame?: string | null;
  className?: string;
  isMobile?: boolean;
  isRealTimeEnabled?: boolean;
  onRealTimeToggle?: () => void;
}

type TabType = 'filters' | 'frames' | 'props' | 'text';

const EffectsPanel: React.FC<EffectsPanelProps> = ({
  currentFilters,
  selectedPreset,
  onFilterChange,
  onFiltersChange,
  onPresetChange,
  onFrameSelect,
  onPropAdd,
  onTextAdd,
  selectedFrame,
  className = '',
  isMobile = false,
  isRealTimeEnabled = true,
  onRealTimeToggle,
}) => {
  const [activeTab, setActiveTab] = useState<TabType>('filters');
  const [selectedPropCategory, setSelectedPropCategory] = useState<string>('hearts');
  const [selectedFrameCategory, setSelectedFrameCategory] = useState<string>('elegant');
  const [showAdvancedFilters, setShowAdvancedFilters] = useState(false);

  // Get categorized props and frames
  const propsByCategory = useMemo(() => 
    getPropsByCategory(selectedPropCategory as any), 
    [selectedPropCategory]
  );
  
  const framesByCategory = useMemo(() => 
    getFramesByCategory(selectedFrameCategory as any), 
    [selectedFrameCategory]
  );

  // Handle preset selection
  const handlePresetChange = useCallback((presetId: string) => {
    onPresetChange(presetId);
  }, [onPresetChange]);

  // Handle individual filter changes
  const handleFilterChange = useCallback((key: keyof FilterValues, value: number) => {
    onFilterChange(key, value);
  }, [onFilterChange]);

  // Reset filters to default
  const resetFilters = useCallback(() => {
    onFiltersChange({
      brightness: 0,
      contrast: 0,
      saturation: 0,
      blur: 0,
      sepia: 0,
      hue: 0,
      gamma: 1,
      opacity: 100,
      vintage: 0,
      warmth: 0,
    });
  }, [onFiltersChange]);

  // Filter slider component
  const FilterSlider: React.FC<{
    label: string;
    value: number;
    min: number;
    max: number;
    step?: number;
    unit?: string;
    onChange: (value: number) => void;
  }> = ({ label, value, min, max, step = 1, unit = '', onChange }) => (
    <div className="space-y-2">
      <div className="flex justify-between items-center">
        <label className="text-sm font-medium text-gray-700">{label}</label>
        <span className="text-sm text-gray-500">{value}{unit}</span>
      </div>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="w-full h-2 bg-gray-200 rounded-lg appearance-none cursor-pointer slider"
      />
    </div>
  );

  // Tab navigation
  const tabs = [
    { id: 'filters' as TabType, label: 'Filters', icon: '🎨' },
    { id: 'frames' as TabType, label: 'Frames', icon: '🖼️' },
    { id: 'props' as TabType, label: 'Props', icon: '💍' },
    { id: 'text' as TabType, label: 'Text', icon: '📝' },
  ];

  return (
    <div className={`bg-white rounded-lg shadow-lg border ${className}`}>
      {/* Header with tabs */}
      <div className="border-b border-gray-200">
        <div className="flex space-x-1 p-2">
          {tabs.map((tab) => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`flex-1 flex items-center justify-center space-x-2 py-2 px-3 rounded-md text-sm font-medium transition-colors ${
                activeTab === tab.id
                  ? 'bg-wedding-gold text-white shadow-sm'
                  : 'text-gray-600 hover:text-gray-900 hover:bg-gray-100'
              }`}
            >
              <span>{tab.icon}</span>
              {!isMobile && <span>{tab.label}</span>}
            </button>
          ))}
        </div>

        {/* Real-time preview toggle */}
        {onRealTimeToggle && (
          <div className="px-4 pb-2">
            <label className="flex items-center space-x-2 cursor-pointer">
              <input
                type="checkbox"
                checked={isRealTimeEnabled}
                onChange={onRealTimeToggle}
                className="rounded border-gray-300 text-wedding-gold focus:ring-wedding-gold"
              />
              <span className="text-sm text-gray-700">Real-time preview</span>
            </label>
          </div>
        )}
      </div>

      {/* Content */}
      <div className="p-4 max-h-96 overflow-y-auto">
        {/* Filters Tab */}
        {activeTab === 'filters' && (
          <div className="space-y-6">
            {/* Filter Presets */}
            <div>
              <h3 className="text-sm font-semibold text-gray-900 mb-3">Filter Presets</h3>
              <div className="grid grid-cols-2 gap-2">
                {FILTER_PRESETS.map((preset) => (
                  <button
                    key={preset.id}
                    onClick={() => handlePresetChange(preset.id)}
                    className={`p-3 rounded-lg border text-left transition-all ${
                      selectedPreset === preset.id
                        ? 'border-wedding-gold bg-yellow-50 shadow-sm'
                        : 'border-gray-200 hover:border-gray-300 hover:bg-gray-50'
                    }`}
                  >
                    <div className="flex items-center space-x-2">
                      <span className="text-lg">{preset.icon}</span>
                      <div>
                        <div className="font-medium text-sm text-gray-900">{preset.name}</div>
                        <div className="text-xs text-gray-500 truncate">{preset.description}</div>
                      </div>
                    </div>
                  </button>
                ))}
              </div>
            </div>

            {/* Manual Filter Controls */}
            <div>
              <div className="flex items-center justify-between mb-3">
                <h3 className="text-sm font-semibold text-gray-900">Manual Adjustments</h3>
                <button
                  onClick={() => setShowAdvancedFilters(!showAdvancedFilters)}
                  className="text-xs text-wedding-gold hover:text-yellow-700"
                >
                  {showAdvancedFilters ? 'Simple' : 'Advanced'}
                </button>
              </div>

              <div className="space-y-4">
                {/* Basic Filters */}
                <FilterSlider
                  label="Brightness"
                  value={currentFilters.brightness}
                  min={-100}
                  max={100}
                  onChange={(value) => handleFilterChange('brightness', value)}
                />
                <FilterSlider
                  label="Contrast"
                  value={currentFilters.contrast}
                  min={-100}
                  max={100}
                  onChange={(value) => handleFilterChange('contrast', value)}
                />
                <FilterSlider
                  label="Saturation"
                  value={currentFilters.saturation}
                  min={-100}
                  max={100}
                  onChange={(value) => handleFilterChange('saturation', value)}
                />

                {/* Advanced Filters */}
                {showAdvancedFilters && (
                  <>
                    <FilterSlider
                      label="Warmth"
                      value={currentFilters.warmth}
                      min={-100}
                      max={100}
                      onChange={(value) => handleFilterChange('warmth', value)}
                    />
                    <FilterSlider
                      label="Blur"
                      value={currentFilters.blur}
                      min={0}
                      max={20}
                      step={0.5}
                      unit="px"
                      onChange={(value) => handleFilterChange('blur', value)}
                    />
                    <FilterSlider
                      label="Sepia"
                      value={currentFilters.sepia}
                      min={0}
                      max={100}
                      unit="%"
                      onChange={(value) => handleFilterChange('sepia', value)}
                    />
                    <FilterSlider
                      label="Hue Rotate"
                      value={currentFilters.hue}
                      min={-180}
                      max={180}
                      unit="°"
                      onChange={(value) => handleFilterChange('hue', value)}
                    />
                    <FilterSlider
                      label="Vintage"
                      value={currentFilters.vintage}
                      min={0}
                      max={100}
                      unit="%"
                      onChange={(value) => handleFilterChange('vintage', value)}
                    />
                  </>
                )}
              </div>

              <button
                onClick={resetFilters}
                className="w-full mt-4 py-2 px-4 border border-gray-300 rounded-md text-sm font-medium text-gray-700 hover:bg-gray-50 transition-colors"
              >
                Reset Filters
              </button>
            </div>
          </div>
        )}

        {/* Frames Tab */}
        {activeTab === 'frames' && (
          <div className="space-y-4">
            {/* Frame Categories */}
            <div>
              <h3 className="text-sm font-semibold text-gray-900 mb-3">Categories</h3>
              <div className="flex flex-wrap gap-2">
                {['elegant', 'vintage', 'modern', 'romantic', 'classic', 'decorative'].map((category) => (
                  <button
                    key={category}
                    onClick={() => setSelectedFrameCategory(category)}
                    className={`px-3 py-1 rounded-full text-xs font-medium capitalize transition-colors ${
                      selectedFrameCategory === category
                        ? 'bg-wedding-gold text-white'
                        : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                    }`}
                  >
                    {category}
                  </button>
                ))}
              </div>
            </div>

            {/* Frame Selection */}
            <div>
              <h3 className="text-sm font-semibold text-gray-900 mb-3">Select Frame</h3>
              <div className="grid grid-cols-2 gap-3">
                {/* No Frame Option */}
                <button
                  onClick={() => onFrameSelect(null)}
                  className={`aspect-square border-2 rounded-lg flex items-center justify-center transition-all ${
                    !selectedFrame
                      ? 'border-wedding-gold bg-yellow-50'
                      : 'border-gray-200 hover:border-gray-300'
                  }`}
                >
                  <div className="text-center">
                    <div className="text-2xl mb-1">🚫</div>
                    <div className="text-xs font-medium">No Frame</div>
                  </div>
                </button>

                {/* Frame Options */}
                {framesByCategory.map((frame) => (
                  <button
                    key={frame.id}
                    onClick={() => onFrameSelect(frame.id)}
                    className={`aspect-square border-2 rounded-lg p-2 transition-all ${
                      selectedFrame === frame.id
                        ? 'border-wedding-gold bg-yellow-50'
                        : 'border-gray-200 hover:border-gray-300'
                    }`}
                  >
                    <div className="w-full h-full border-4 rounded" 
                         style={{ borderColor: frame.defaultColor }}>
                      <div className="w-full h-full flex items-center justify-center text-xs text-center">
                        {frame.name}
                      </div>
                    </div>
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* Props Tab */}
        {activeTab === 'props' && (
          <div className="space-y-4">
            {/* Prop Categories */}
            <div>
              <h3 className="text-sm font-semibold text-gray-900 mb-3">Categories</h3>
              <div className="flex flex-wrap gap-2">
                {['hearts', 'rings', 'flowers', 'banners', 'decorative', 'symbols'].map((category) => (
                  <button
                    key={category}
                    onClick={() => setSelectedPropCategory(category)}
                    className={`px-3 py-1 rounded-full text-xs font-medium capitalize transition-colors ${
                      selectedPropCategory === category
                        ? 'bg-wedding-gold text-white'
                        : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                    }`}
                  >
                    {category}
                  </button>
                ))}
              </div>
            </div>

            {/* Props Grid */}
            <div>
              <h3 className="text-sm font-semibold text-gray-900 mb-3">Add Props</h3>
              <div className="grid grid-cols-3 gap-3">
                {propsByCategory.map((prop) => (
                  <button
                    key={prop.id}
                    onClick={() => onPropAdd(prop.id)}
                    className="aspect-square border border-gray-200 rounded-lg p-3 hover:border-wedding-gold hover:bg-yellow-50 transition-all group"
                    title={prop.description || prop.name}
                  >
                    <div 
                      className="w-full h-full flex items-center justify-center text-lg"
                      style={{ color: prop.color }}
                      dangerouslySetInnerHTML={{ __html: prop.svgContent }}
                    />
                    <div className="text-xs text-center mt-1 text-gray-600 group-hover:text-gray-900 truncate">
                      {prop.name}
                    </div>
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* Text Tab */}
        {activeTab === 'text' && (
          <div className="space-y-4">
            <div className="text-center py-8">
              <div className="text-4xl mb-4">✨</div>
              <h3 className="text-lg font-medium text-gray-900 mb-2">Add Text</h3>
              <p className="text-sm text-gray-600 mb-6">
                Add custom text overlays to your wedding photos
              </p>
              
              <button
                onClick={onTextAdd}
                className="inline-flex items-center space-x-2 px-6 py-3 bg-wedding-gold hover:bg-yellow-600 text-white font-medium rounded-lg transition-colors"
              >
                <span>📝</span>
                <span>Add Text Overlay</span>
              </button>
            </div>

            {/* Text Style Presets */}
            <div>
              <h4 className="text-sm font-semibold text-gray-900 mb-3">Quick Text Ideas</h4>
              <div className="grid grid-cols-1 gap-2">
                {[
                  'Just Married ❤️',
                  'Happily Ever After ✨',
                  'Love Always Wins 💕',
                  'Forever & Always 💍',
                  'Best Day Ever! 🎉',
                  'Mr. & Mrs. 👫'
                ].map((text, index) => (
                  <button
                    key={index}
                    onClick={() => {
                      const textId = onTextAdd();
                      // Note: This would need to be handled by the parent component
                      // to set the text content after the overlay is created
                    }}
                    className="text-left p-3 border border-gray-200 rounded-lg hover:border-wedding-gold hover:bg-yellow-50 transition-all"
                  >
                    <div className="font-medium text-sm">{text}</div>
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Footer with color palette for mobile */}
      {isMobile && (
        <div className="border-t border-gray-200 p-3">
          <div className="flex items-center justify-between">
            <span className="text-xs text-gray-600">Colors</span>
            <div className="flex space-x-1">
              {WEDDING_COLOR_PALETTE.slice(0, 6).map((color, index) => (
                <button
                  key={index}
                  className="w-6 h-6 rounded-full border border-gray-300"
                  style={{ backgroundColor: color }}
                  title={color}
                />
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Custom CSS for slider styling */}
      <style jsx>{`
        .slider::-webkit-slider-thumb {
          appearance: none;
          height: 16px;
          width: 16px;
          border-radius: 50%;
          background: #d4af37;
          cursor: pointer;
          border: 2px solid white;
          box-shadow: 0 2px 4px rgba(0, 0, 0, 0.2);
        }
        
        .slider::-moz-range-thumb {
          height: 16px;
          width: 16px;
          border-radius: 50%;
          background: #d4af37;
          cursor: pointer;
          border: 2px solid white;
          box-shadow: 0 2px 4px rgba(0, 0, 0, 0.2);
        }
      `}</style>
    </div>
  );
};

export default EffectsPanel;