import React, { useState, useEffect, useRef, useCallback } from 'react';

interface NavigationProps {
  bookRef: React.RefObject<any>;
  currentPage: number;
  totalPages: number;
  fontSize: 'small' | 'medium' | 'large';
  onFontSizeChange: (size: 'small' | 'medium' | 'large') => void;
}

/**
 * Floating draggable navigation overlay for the book.
 *
 * Isolated from the Book component so that drag-move state updates
 * (which fire on every mousemove / touchmove pixel) only re-render
 * this component, NOT the entire Book (which includes all chapter
 * pages, ReactMarkdown, and the HTMLFlipBook).
 */
const Navigation: React.FC<NavigationProps> = function Navigation({
  bookRef,
  currentPage,
  totalPages,
  fontSize,
  onFontSizeChange,
}) {
  const isMobile = useCallback(() => window.innerWidth <= 768, []);

  const [isNavExpanded, setIsNavExpanded] = useState(!isMobile());
  const [hasAutoCollapsed, setHasAutoCollapsed] = useState(false);
  const [goToPageInput, setGoToPageInput] = useState('');
  const [isDragging, setIsDragging] = useState(false);
  const [dragOffset, setDragOffset] = useState({ x: 0, y: 0 });
  const [dragMoved, setDragMoved] = useState(false);
  const [navPosition, setNavPosition] = useState(() => {
    const saved = localStorage.getItem('navPosition');
    return saved ? JSON.parse(saved) : { x: 32, y: 32 };
  });
  const navRef = useRef<HTMLDivElement>(null);

  // Auto-collapse once when leaving the cover page
  useEffect(() => {
    if (currentPage > 0 && isNavExpanded && !hasAutoCollapsed) {
      setIsNavExpanded(false);
      setHasAutoCollapsed(true);
    }
  }, [currentPage]);

  // Drag handlers
  const handleDragStart = useCallback((e: React.MouseEvent | React.TouchEvent) => {
    setIsDragging(true);
    setDragMoved(false);
    const clientX = 'touches' in e ? e.touches[0].clientX : e.clientX;
    const clientY = 'touches' in e ? e.touches[0].clientY : e.clientY;
    setDragOffset({
      x: clientX - navPosition.x,
      y: clientY - navPosition.y,
    });
  }, [navPosition]);

  // Use refs for dragging state to avoid stale closures
  const isDraggingRef = useRef(isDragging);
  const dragOffsetRef = useRef(dragOffset);
  const navPositionRef = useRef(navPosition);
  isDraggingRef.current = isDragging;
  dragOffsetRef.current = dragOffset;
  navPositionRef.current = navPosition;

  const handleDragMove = useCallback((e: MouseEvent | TouchEvent) => {
    if (!isDraggingRef.current) return;
    e.preventDefault();
    setDragMoved(true);
    const clientX = 'touches' in e ? (e as TouchEvent).touches[0].clientX : (e as MouseEvent).clientX;
    const clientY = 'touches' in e ? (e as TouchEvent).touches[0].clientY : (e as MouseEvent).clientY;

    const newX = clientX - dragOffsetRef.current.x;
    const newY = clientY - dragOffsetRef.current.y;

    const maxX = window.innerWidth - (navRef.current?.offsetWidth || 0);
    const maxY = window.innerHeight - (navRef.current?.offsetHeight || 0);

    const boundedX = Math.max(0, Math.min(newX, maxX));
    const boundedY = Math.max(0, Math.min(newY, maxY));

    setNavPosition({ x: boundedX, y: boundedY });
  }, []);

  const handleDragEnd = useCallback(() => {
    if (isDraggingRef.current) {
      setIsDragging(false);
      localStorage.setItem('navPosition', JSON.stringify(navPositionRef.current));
    }
  }, []);

  // Drag event listeners — only active while dragging
  useEffect(() => {
    if (isDragging) {
      window.addEventListener('mousemove', handleDragMove);
      window.addEventListener('mouseup', handleDragEnd);
      window.addEventListener('touchmove', handleDragMove, { passive: false });
      window.addEventListener('touchend', handleDragEnd);
      return () => {
        window.removeEventListener('mousemove', handleDragMove);
        window.removeEventListener('mouseup', handleDragEnd);
        window.removeEventListener('touchmove', handleDragMove);
        window.removeEventListener('touchend', handleDragEnd);
      };
    }
  }, [isDragging, handleDragMove, handleDragEnd]);

  const toggleNav = useCallback(() => {
    setIsNavExpanded(prev => !prev);
  }, []);

  const handleToggleClick = useCallback(() => {
    if (!dragMoved) {
      toggleNav();
    }
    setDragMoved(false);
  }, [dragMoved, toggleNav]);

  const handleGoToPage = useCallback((e: React.FormEvent) => {
    e.preventDefault();
    const pageNum = parseInt(goToPageInput, 10);
    const pageIndex = 2 + pageNum;
    if (!isNaN(pageNum) && pageNum >= 1 && pageIndex < totalPages) {
      bookRef.current?.pageFlip().turnToPage(pageIndex);
      setGoToPageInput('');
    }
  }, [goToPageInput, totalPages, bookRef]);

  const handlePageInputChange = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    const value = e.target.value;
    if (value === '' || /^\d+$/.test(value)) {
      setGoToPageInput(value);
    }
  }, []);

  return (
    <div
      ref={navRef}
      className={`floating-nav ${isNavExpanded ? 'expanded' : ''} ${isDragging ? 'dragging' : ''}`}
      style={{
        left: `${navPosition.x}px`,
        top: `${navPosition.y}px`,
      }}
    >
      <button
        className="nav-toggle"
        onClick={handleToggleClick}
        onMouseDown={handleDragStart}
        onTouchStart={handleDragStart}
        aria-label="Toggle navigation (drag to move)"
        style={{ cursor: isDragging ? 'grabbing' : 'grab' }}
      >
        {isNavExpanded ? '✕' : '📖'}
      </button>

      {isNavExpanded && (
        <div className="nav-content">
          <div className="current-page-display">
            {(() => {
              if (currentPage <= 2) return 'Front Matter';
              const authorIndex = totalPages - 2;
              if (currentPage >= authorIndex) return 'Back Matter';
              const pageNumber = currentPage - 2;
              const totalContentPages = totalPages - 4;
              return `Page ${pageNumber} of ${totalContentPages}`;
            })()}
          </div>
          <form onSubmit={handleGoToPage} className="go-to-page-form">
            <label htmlFor="page-input">Go to page:</label>
            <input
              id="page-input"
              type="text"
              inputMode="numeric"
              pattern="[0-9]*"
              value={goToPageInput}
              onChange={handlePageInputChange}
              placeholder="Enter page number"
              className="page-input"
            />
            <button type="submit" className="go-button">Go</button>
          </form>

          <div className="font-size-control">
            <label>Font size:</label>
            <div className="font-size-buttons">
              {(['small', 'medium', 'large'] as const).map((size) => (
                <button
                  key={size}
                  type="button"
                  className={`font-size-btn ${fontSize === size ? 'active' : ''}`}
                  onClick={() => onFontSizeChange(size)}
                  aria-label={`${size} font`}
                >
                  Aa
                </button>
              ))}
            </div>
          </div>
          <div className="usage-instructions">
            <h4>How to Use</h4>
            <ul>
              <li>← → Arrow keys</li>
              <li>Click page to flip</li>
            </ul>
          </div>
        </div>
      )}
    </div>
  );
};

Navigation.displayName = 'Navigation';

export default Navigation;
