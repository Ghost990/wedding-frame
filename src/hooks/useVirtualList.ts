import { useState, useMemo, useCallback, useRef, useEffect } from 'react';

interface VirtualItem {
  index: number;
  start: number;
  end: number;
  size: number;
}

interface UseVirtualListOptions {
  itemCount: number;
  itemSize: number | ((index: number) => number);
  containerHeight: number;
  overscan?: number;
  scrollingDelay?: number;
  getScrollElement?: () => HTMLElement | null;
}

interface UseVirtualListResult {
  virtualItems: VirtualItem[];
  totalSize: number;
  scrollElementProps: {
    ref: React.RefCallback<HTMLElement>;
    onScroll: (e: React.UIEvent<HTMLElement>) => void;
    style: React.CSSProperties;
  };
  isScrolling: boolean;
  scrollOffset: number;
  scrollToIndex: (index: number, align?: 'start' | 'center' | 'end' | 'auto') => void;
  scrollToOffset: (offset: number) => void;
}

export const useVirtualList = (options: UseVirtualListOptions): UseVirtualListResult => {
  const {
    itemCount,
    itemSize,
    containerHeight,
    overscan = 5,
    scrollingDelay = 150,
    getScrollElement
  } = options;

  const [scrollOffset, setScrollOffset] = useState(0);
  const [isScrolling, setIsScrolling] = useState(false);
  const scrollElementRef = useRef<HTMLElement | null>(null);
  const scrollingTimeoutRef = useRef<NodeJS.Timeout>();

  // Calculate item sizes and positions
  const itemSizeCache = useRef(new Map<number, number>());
  
  const getItemSize = useCallback((index: number): number => {
    if (typeof itemSize === 'number') {
      return itemSize;
    }
    
    if (!itemSizeCache.current.has(index)) {
      itemSizeCache.current.set(index, itemSize(index));
    }
    
    return itemSizeCache.current.get(index)!;
  }, [itemSize]);

  // Calculate total size and item positions
  const { totalSize, itemOffsets } = useMemo(() => {
    const offsets: number[] = [];
    let offset = 0;
    
    for (let i = 0; i < itemCount; i++) {
      offsets[i] = offset;
      offset += getItemSize(i);
    }
    
    return {
      totalSize: offset,
      itemOffsets: offsets
    };
  }, [itemCount, getItemSize]);

  // Find the range of visible items
  const visibleRange = useMemo(() => {
    const start = Math.max(0, scrollOffset);
    const end = Math.min(totalSize, scrollOffset + containerHeight);
    
    // Binary search for start index
    let startIndex = 0;
    let endIndex = itemCount - 1;
    
    while (startIndex <= endIndex) {
      const middleIndex = Math.floor((startIndex + endIndex) / 2);
      const offset = itemOffsets[middleIndex];
      
      if (offset < start) {
        startIndex = middleIndex + 1;
      } else {
        endIndex = middleIndex - 1;
      }
    }
    
    const visibleStartIndex = Math.max(0, endIndex);
    
    // Find end index
    startIndex = visibleStartIndex;
    endIndex = itemCount - 1;
    
    while (startIndex <= endIndex) {
      const middleIndex = Math.floor((startIndex + endIndex) / 2);
      const offset = itemOffsets[middleIndex] + getItemSize(middleIndex);
      
      if (offset <= end) {
        startIndex = middleIndex + 1;
      } else {
        endIndex = middleIndex - 1;
      }
    }
    
    const visibleEndIndex = Math.min(itemCount - 1, startIndex);
    
    return {
      start: Math.max(0, visibleStartIndex - overscan),
      end: Math.min(itemCount - 1, visibleEndIndex + overscan)
    };
  }, [scrollOffset, containerHeight, totalSize, itemCount, itemOffsets, overscan, getItemSize]);

  // Generate virtual items
  const virtualItems = useMemo((): VirtualItem[] => {
    const items: VirtualItem[] = [];
    
    for (let i = visibleRange.start; i <= visibleRange.end; i++) {
      const start = itemOffsets[i];
      const size = getItemSize(i);
      const end = start + size;
      
      items.push({
        index: i,
        start,
        end,
        size
      });
    }
    
    return items;
  }, [visibleRange, itemOffsets, getItemSize]);

  // Handle scrolling
  const handleScroll = useCallback((e: React.UIEvent<HTMLElement>) => {
    const element = e.currentTarget;
    const offset = element.scrollTop;
    
    setScrollOffset(offset);
    setIsScrolling(true);
    
    if (scrollingTimeoutRef.current) {
      clearTimeout(scrollingTimeoutRef.current);
    }
    
    scrollingTimeoutRef.current = setTimeout(() => {
      setIsScrolling(false);
    }, scrollingDelay);
  }, [scrollingDelay]);

  // Scroll to specific index
  const scrollToIndex = useCallback((
    index: number, 
    align: 'start' | 'center' | 'end' | 'auto' = 'start'
  ) => {
    const element = scrollElementRef.current || getScrollElement?.();
    if (!element) return;
    
    const clampedIndex = Math.max(0, Math.min(itemCount - 1, index));
    const itemOffset = itemOffsets[clampedIndex];
    const itemSize = getItemSize(clampedIndex);
    
    let targetOffset = itemOffset;
    
    switch (align) {
      case 'center':
        targetOffset = itemOffset + itemSize / 2 - containerHeight / 2;
        break;
      case 'end':
        targetOffset = itemOffset + itemSize - containerHeight;
        break;
      case 'auto':
        if (itemOffset < scrollOffset) {
          targetOffset = itemOffset;
        } else if (itemOffset + itemSize > scrollOffset + containerHeight) {
          targetOffset = itemOffset + itemSize - containerHeight;
        } else {
          return; // Item is already visible
        }
        break;
    }
    
    element.scrollTo({
      top: Math.max(0, Math.min(totalSize - containerHeight, targetOffset)),
      behavior: 'smooth'
    });
  }, [itemCount, itemOffsets, getItemSize, containerHeight, scrollOffset, totalSize, getScrollElement]);

  // Scroll to specific offset
  const scrollToOffset = useCallback((offset: number) => {
    const element = scrollElementRef.current || getScrollElement?.();
    if (!element) return;
    
    element.scrollTo({
      top: Math.max(0, Math.min(totalSize - containerHeight, offset)),
      behavior: 'smooth'
    });
  }, [totalSize, containerHeight, getScrollElement]);

  // Ref callback to capture scroll element
  const scrollElementRefCallback = useCallback((element: HTMLElement | null) => {
    scrollElementRef.current = element;
    
    if (element) {
      // Initialize scroll position
      setScrollOffset(element.scrollTop);
    }
  }, []);

  // Cleanup timeout on unmount
  useEffect(() => {
    return () => {
      if (scrollingTimeoutRef.current) {
        clearTimeout(scrollingTimeoutRef.current);
      }
    };
  }, []);

  return {
    virtualItems,
    totalSize,
    scrollElementProps: {
      ref: scrollElementRefCallback,
      onScroll: handleScroll,
      style: {
        overflowY: 'auto',
        height: containerHeight,
        position: 'relative'
      }
    },
    isScrolling,
    scrollOffset,
    scrollToIndex,
    scrollToOffset
  };
};

// Hook for virtual grid (2D virtualization)
interface UseVirtualGridOptions {
  rowCount: number;
  columnCount: number;
  rowHeight: number | ((index: number) => number);
  columnWidth: number | ((index: number) => number);
  containerWidth: number;
  containerHeight: number;
  overscanRows?: number;
  overscanColumns?: number;
}

export const useVirtualGrid = (options: UseVirtualGridOptions) => {
  const {
    rowCount,
    columnCount,
    rowHeight,
    columnWidth,
    containerWidth,
    containerHeight,
    overscanRows = 2,
    overscanColumns = 2
  } = options;

  const [scrollTop, setScrollTop] = useState(0);
  const [scrollLeft, setScrollLeft] = useState(0);

  // Calculate row and column sizes
  const getRowHeight = useCallback((index: number): number => {
    return typeof rowHeight === 'number' ? rowHeight : rowHeight(index);
  }, [rowHeight]);

  const getColumnWidth = useCallback((index: number): number => {
    return typeof columnWidth === 'number' ? columnWidth : columnWidth(index);
  }, [columnWidth]);

  // Calculate visible ranges
  const visibleRowRange = useMemo(() => {
    let startRow = 0;
    let offset = 0;
    
    while (offset < scrollTop && startRow < rowCount) {
      offset += getRowHeight(startRow);
      startRow++;
    }
    startRow = Math.max(0, startRow - 1);
    
    let endRow = startRow;
    offset = scrollTop;
    
    while (offset < scrollTop + containerHeight && endRow < rowCount) {
      offset += getRowHeight(endRow);
      endRow++;
    }
    
    return {
      start: Math.max(0, startRow - overscanRows),
      end: Math.min(rowCount - 1, endRow + overscanRows)
    };
  }, [scrollTop, containerHeight, rowCount, getRowHeight, overscanRows]);

  const visibleColumnRange = useMemo(() => {
    let startCol = 0;
    let offset = 0;
    
    while (offset < scrollLeft && startCol < columnCount) {
      offset += getColumnWidth(startCol);
      startCol++;
    }
    startCol = Math.max(0, startCol - 1);
    
    let endCol = startCol;
    offset = scrollLeft;
    
    while (offset < scrollLeft + containerWidth && endCol < columnCount) {
      offset += getColumnWidth(endCol);
      endCol++;
    }
    
    return {
      start: Math.max(0, startCol - overscanColumns),
      end: Math.min(columnCount - 1, endCol + overscanColumns)
    };
  }, [scrollLeft, containerWidth, columnCount, getColumnWidth, overscanColumns]);

  // Generate virtual cells
  const virtualCells = useMemo(() => {
    const cells = [];
    let rowOffset = 0;
    
    // Calculate row offset
    for (let i = 0; i < visibleRowRange.start; i++) {
      rowOffset += getRowHeight(i);
    }
    
    for (let row = visibleRowRange.start; row <= visibleRowRange.end; row++) {
      let columnOffset = 0;
      
      // Calculate column offset
      for (let i = 0; i < visibleColumnRange.start; i++) {
        columnOffset += getColumnWidth(i);
      }
      
      for (let col = visibleColumnRange.start; col <= visibleColumnRange.end; col++) {
        cells.push({
          rowIndex: row,
          columnIndex: col,
          x: columnOffset,
          y: rowOffset,
          width: getColumnWidth(col),
          height: getRowHeight(row),
          key: `${row}-${col}`
        });
        
        columnOffset += getColumnWidth(col);
      }
      
      rowOffset += getRowHeight(row);
    }
    
    return cells;
  }, [visibleRowRange, visibleColumnRange, getRowHeight, getColumnWidth]);

  const handleScroll = useCallback((e: React.UIEvent<HTMLElement>) => {
    const element = e.currentTarget;
    setScrollTop(element.scrollTop);
    setScrollLeft(element.scrollLeft);
  }, []);

  return {
    virtualCells,
    visibleRowRange,
    visibleColumnRange,
    handleScroll,
    scrollTop,
    scrollLeft
  };
};

export default useVirtualList;