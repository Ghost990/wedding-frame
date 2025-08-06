import { useEffect, useRef, useState, useCallback } from 'react';

interface UseIntersectionObserverOptions extends IntersectionObserverInit {
  threshold?: number | number[];
  root?: Element | null;
  rootMargin?: string;
  freezeOnceVisible?: boolean;
}

interface UseIntersectionObserverResult {
  isIntersecting: boolean;
  entry?: IntersectionObserverEntry;
  observer?: IntersectionObserver;
}

export const useIntersectionObserver = (
  options: UseIntersectionObserverOptions = {}
): [React.RefCallback<Element>, UseIntersectionObserverResult] => {
  const {
    threshold = 0.1,
    root = null,
    rootMargin = '0px',
    freezeOnceVisible = false,
    ...otherOptions
  } = options;

  const [entry, setEntry] = useState<IntersectionObserverEntry | undefined>();
  const [isIntersecting, setIsIntersecting] = useState(false);
  const [observer, setObserver] = useState<IntersectionObserver | undefined>();
  
  const elementRef = useRef<Element | null>(null);
  const frozen = useRef(false);

  const cleanupObserver = useCallback(() => {
    if (observer && elementRef.current) {
      observer.unobserve(elementRef.current);
    }
  }, [observer]);

  const ref = useCallback((element: Element | null) => {
    // Cleanup previous observer
    cleanupObserver();

    if (!element || (frozen.current && freezeOnceVisible)) {
      return;
    }

    elementRef.current = element;

    const observerInstance = new IntersectionObserver(
      ([entry]) => {
        const isElementIntersecting = entry.isIntersecting;
        
        setEntry(entry);
        setIsIntersecting(isElementIntersecting);

        if (isElementIntersecting && freezeOnceVisible) {
          frozen.current = true;
          observerInstance.disconnect();
        }
      },
      {
        threshold,
        root,
        rootMargin,
        ...otherOptions
      }
    );

    observerInstance.observe(element);
    setObserver(observerInstance);
  }, [threshold, root, rootMargin, freezeOnceVisible, cleanupObserver, otherOptions]);

  useEffect(() => {
    return () => {
      cleanupObserver();
    };
  }, [cleanupObserver]);

  return [ref, { isIntersecting, entry, observer }];
};

// Hook for lazy loading images
export const useLazyImage = (src: string, placeholder?: string) => {
  const [imageSrc, setImageSrc] = useState(placeholder || '');
  const [isLoaded, setIsLoaded] = useState(false);
  const [error, setError] = useState<string | null>(null);
  
  const [ref, { isIntersecting }] = useIntersectionObserver({
    threshold: 0.1,
    freezeOnceVisible: true,
    rootMargin: '50px'
  });

  useEffect(() => {
    if (!isIntersecting || isLoaded) return;

    const img = new Image();
    img.onload = () => {
      setImageSrc(src);
      setIsLoaded(true);
      setError(null);
    };
    img.onerror = () => {
      setError('Failed to load image');
      setIsLoaded(false);
    };
    img.src = src;
  }, [isIntersecting, src, isLoaded]);

  return {
    ref,
    src: imageSrc,
    isLoaded,
    isIntersecting,
    error
  };
};

// Hook for infinite scrolling
export const useInfiniteScroll = (
  callback: () => void,
  options: {
    threshold?: number;
    rootMargin?: string;
    hasMore?: boolean;
    loading?: boolean;
  } = {}
) => {
  const {
    threshold = 1.0,
    rootMargin = '0px',
    hasMore = true,
    loading = false
  } = options;

  const [ref, { isIntersecting }] = useIntersectionObserver({
    threshold,
    rootMargin
  });

  useEffect(() => {
    if (isIntersecting && hasMore && !loading) {
      callback();
    }
  }, [isIntersecting, hasMore, loading, callback]);

  return ref;
};

export default useIntersectionObserver;