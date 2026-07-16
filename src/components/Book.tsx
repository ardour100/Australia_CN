import React, { useRef, useState, useEffect, forwardRef, useMemo, useCallback } from 'react';
import HTMLFlipBook from 'react-pageflip';
import ReactMarkdown from 'react-markdown';
import bookData from '../data/chapters.json';
import coverImage from '../assets/cover.png';
import BookImage from './BookImage';
import CollapsibleSection from './CollapsibleSection';
import Navigation from './Navigation';
import './Book.css';

// Import all chapter files
import chapter01 from '../data/chapters/chapter-01.json';
import chapter02 from '../data/chapters/chapter-02.json';
import chapter03 from '../data/chapters/chapter-03.json';
import chapter04 from '../data/chapters/chapter-04.json';
import chapter05 from '../data/chapters/chapter-05.json';
import chapter06 from '../data/chapters/chapter-06.json';
import chapter07 from '../data/chapters/chapter-07.json';
import chapter08 from '../data/chapters/chapter-08.json';
import chapter09 from '../data/chapters/chapter-09.json';
import chapter10 from '../data/chapters/chapter-10.json';
import chapter11 from '../data/chapters/chapter-11.json';
import chapter12 from '../data/chapters/chapter-12.json';
import chapter13 from '../data/chapters/chapter-13.json';
import chapter14 from '../data/chapters/chapter-14.json';
import chapter15 from '../data/chapters/chapter-15.json';
import chapter16 from '../data/chapters/chapter-16.json';
import chapter17 from '../data/chapters/chapter-17.json';
import chapter18 from '../data/chapters/chapter-18.json';
import authorData from '../data/chapters/author.json';

// ── Chapter content map ──
const chapterContents: { [key: number]: any } = {
  1: chapter01, 2: chapter02, 3: chapter03, 4: chapter04,
  5: chapter05, 6: chapter06, 7: chapter07, 8: chapter08,
  9: chapter09, 10: chapter10, 11: chapter11, 12: chapter12,
  13: chapter13, 14: chapter14, 15: chapter15, 16: chapter16,
  17: chapter17, 18: chapter18,
};

// ── Types ──
interface PageProps {
  number: number;
  children: React.ReactNode;
}

type Language = 'zh' | 'zhTraditional' | 'en';

// ── Shared utility ──
/**
 * Select chapter content for the given language.
 * Consolidated from 4 duplicated if/else chains so future changes
 * (e.g. adding a new language) only need one edit point.
 */
function getContentForLanguage(
  chapter: { contentZh?: string[]; contentZhTraditional?: string[]; content?: string[] },
  language: Language,
): string[] {
  if (language === 'zh' && chapter.contentZh) return chapter.contentZh;
  if (language === 'zhTraditional' && chapter.contentZhTraditional) return chapter.contentZhTraditional;
  if (language === 'en') {
    return chapter.content?.length ? chapter.content : chapter.contentZh || [];
  }
  return [];
}

// ── Internal components ──
/**
 * Named forwardRef component used as children of HTMLFlipBook.
 * The explicit displayName ensures React DevTools shows "Page"
 * instead of "Anonymous (ForwardRef)".
 */
const Page = forwardRef<HTMLDivElement, PageProps>(function Page({ number, children }, ref) {
  const isLeftPage = number % 2 !== 0;
  const pageNumberClass = isLeftPage ? 'page-number left' : 'page-number right';
  return (
    <div className="book-page" ref={ref}>
      <div className="page-content">{children}</div>
      {number > 0 && <div className={pageNumberClass}>{number}</div>}
    </div>
  );
});
Page.displayName = 'Page';

// ── Book component ──
const Book: React.FC = function Book() {
  // ── Refs ──
  const bookRef = useRef<any>(null);

  // Ref pattern for event listeners: store latest values in refs so
  // effects don't need to re-register on every state change, eliminating
  // stale closures without expensive effect re-subscriptions.
  const currentPageRef = useRef(0);
  const totalPagesRef = useRef(0);
  const dynamicPageSizesRef = useRef({ firstPageParagraphs: 0, otherPageParagraphs: 0 });

  // Touch tracking for smart scroll/swipe detection
  const touchStartX = useRef(0);
  const touchStartY = useRef(0);
  const isScrolling = useRef(false);

  // ── State ──
  const [currentPage, setCurrentPage] = useState(0);
  const [prefaceLanguage, setPrefaceLanguage] = useState<Language>('zh');
  const [fontSize, setFontSize] = useState<'small' | 'medium' | 'large'>('medium');
  const [pageToRestore, setPageToRestore] = useState<number | null>(null);
  const [flippingTime, setFlippingTime] = useState(1000);

  // Dynamic page sizes based on viewport height
  const [dynamicPageSizes, setDynamicPageSizes] = useState(() => calculateDynamicPageSizes());

  // ── Dynamic page size calculation ──
  function calculateDynamicPageSizes() {
    const viewportHeight = window.innerHeight;
    const estimatedParagraphHeight = 220;
    const chapterHeaderHeight = 200;
    const pageTopBottomPadding = 32;
    const safetyMargin = 100;
    const totalAvailableHeight = viewportHeight - pageTopBottomPadding - safetyMargin;
    const firstPageContentHeight = totalAvailableHeight - chapterHeaderHeight;
    const firstPageParagraphs = Math.max(1, Math.floor(firstPageContentHeight / estimatedParagraphHeight));
    const otherPageParagraphs = Math.max(2, Math.floor(totalAvailableHeight / estimatedParagraphHeight));

    console.log('📖 Dynamic page size calculation (NO overflow):', {
      viewportHeight, totalAvailableHeight, firstPageContentHeight,
      firstPageParagraphs, otherPageParagraphs,
      note: 'Conservative estimates to prevent scrollbars',
    });

    return { firstPageParagraphs, otherPageParagraphs };
  }

  // ── Resize handler (stable subscription, no re-registration) ──
  // Previous code had [dynamicPageSizes] in the dependency array,
  // so every resize that changed pagination would remove/re-add the listener.
  // Now the handler uses a ref for comparison; the effect runs once.
  useEffect(() => {
    const handleResize = () => {
      const newSizes = calculateDynamicPageSizes();
      const current = dynamicPageSizesRef.current;
      if (newSizes.firstPageParagraphs !== current.firstPageParagraphs ||
          newSizes.otherPageParagraphs !== current.otherPageParagraphs) {
        console.log('🔄 Screen resized - updating page layout');
        setDynamicPageSizes(newSizes);
      }
    };
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // ── Content helpers ──
  function isSectionHeader(paragraph: string): boolean {
    return paragraph.trim().startsWith('▶▶▶');
  }

  function extractSectionTitle(paragraph: string): string {
    const match = paragraph.match(/^▶▶▶\s*(.+?)(?:\n|$)/);
    return match ? match[1].trim() : '';
  }

  function splitContentIntoPages(content: string[], firstPageParagraphs?: number, otherPageParagraphs?: number) {
    const pages: string[][] = [];
    if (content.length === 0) return [[]];

    const firstPage = firstPageParagraphs ?? dynamicPageSizes.firstPageParagraphs;
    const otherPages = otherPageParagraphs ?? dynamicPageSizes.otherPageParagraphs;

    pages.push(content.slice(0, firstPage));
    for (let i = firstPage; i < content.length; i += otherPages) {
      pages.push(content.slice(i, i + otherPages));
    }
    return pages;
  }

  function calculateTotalPages() {
    let pageCount = 3; // cover + preface + catalog
    bookData.chapters.forEach((chapter: any) => {
      const content = getContentForLanguage(chapterContents[chapter.id], prefaceLanguage);
      pageCount += content.length > 0 ? splitContentIntoPages(content).length : 1;
    });
    pageCount += 2; // author + back cover
    return pageCount;
  }

  const [totalPages, setTotalPages] = useState(calculateTotalPages());

  // ── Sync refs (must come after all state declarations) ──
  // Keep event-listener refs in sync with latest state so effects with []
  // deps never go stale. These assignments run on every render.
  currentPageRef.current = currentPage;
  totalPagesRef.current = totalPages;
  dynamicPageSizesRef.current = dynamicPageSizes;

  useEffect(() => {
    setTotalPages(calculateTotalPages());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dynamicPageSizes, prefaceLanguage]);

  // ── Stabilized callbacks ──
  const onFlip = useCallback((e: any) => {
    setCurrentPage(e.data);
  }, []);

  function getChapterPageIndex(chapterIndex: number) {
    let pageIndex = 3;
    for (let i = 0; i < chapterIndex; i++) {
      const chapter = bookData.chapters[i];
      const content = getContentForLanguage(chapterContents[chapter.id], prefaceLanguage);
      pageIndex += content.length > 0 ? splitContentIntoPages(content).length : 1;
    }
    return pageIndex;
  }

  const handleChapterClick = useCallback((chapterIndex: number) => {
    const pageIndex = getChapterPageIndex(chapterIndex);
    setFlippingTime(0);
    setTimeout(() => {
      bookRef.current?.pageFlip().turnToPage(pageIndex);
      setTimeout(() => setFlippingTime(1000), 50);
    }, 0);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [prefaceLanguage, dynamicPageSizes]);

  const handleLanguageChange = useCallback((newLanguage: Language) => {
    if (newLanguage !== prefaceLanguage) {
      setPageToRestore(currentPage);
      setPrefaceLanguage(newLanguage);
    }
  }, [prefaceLanguage, currentPage]);

  // Restore page after HTMLFlipBook remounts (triggered by key change on language/pagination)
  useEffect(() => {
    if (pageToRestore !== null && bookRef.current) {
      setTimeout(() => {
        bookRef.current?.pageFlip().turnToPage(pageToRestore);
        setPageToRestore(null);
      }, 100);
    }
  }, [prefaceLanguage, pageToRestore]);

  // ── Keyboard navigation (stable subscription, refs avoid re-registration) ──
  // Previously had [currentPage, totalPages] deps → listener re-registered on every page flip.
  // Now uses refs that are synced on every render without re-subscribing the listener.
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft' && currentPageRef.current > 0) {
        bookRef.current?.pageFlip().flipPrev();
      } else if (e.key === 'ArrowRight' && currentPageRef.current < totalPagesRef.current - 1) {
        bookRef.current?.pageFlip().flipNext();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  // ── Smart touch handling (stable subscription, refs avoid re-registration) ──
  useEffect(() => {
    const flipbookElement = document.querySelector('.flipbook-wrapper');
    if (!flipbookElement) return;

    const handleTouchStart = (e: Event) => {
      const touchEvent = e as TouchEvent;
      touchStartX.current = touchEvent.touches[0].clientX;
      touchStartY.current = touchEvent.touches[0].clientY;
      isScrolling.current = false;
    };

    const handleTouchMove = (e: Event) => {
      if (!touchStartX.current || !touchStartY.current) return;
      const touchEvent = e as TouchEvent;
      const deltaX = Math.abs(touchEvent.touches[0].clientX - touchStartX.current);
      const deltaY = Math.abs(touchEvent.touches[0].clientY - touchStartY.current);
      if (deltaY > deltaX && deltaY > 10) isScrolling.current = true;
    };

    const handleTouchEnd = (e: Event) => {
      if (!touchStartX.current || !touchStartY.current) return;
      const touchEvent = e as TouchEvent;
      const endX = touchEvent.changedTouches[0].clientX;
      const deltaX = endX - touchStartX.current;
      const deltaY = touchEvent.changedTouches[0].clientY - touchStartY.current;
      const absDeltaX = Math.abs(deltaX);
      const absDeltaY = Math.abs(deltaY);

      if (absDeltaX > absDeltaY && !isScrolling.current && absDeltaX > 50) {
        if (deltaX > 0 && currentPageRef.current > 0) {
          bookRef.current?.pageFlip().flipPrev();
        } else if (deltaX < 0 && currentPageRef.current < totalPagesRef.current - 1) {
          bookRef.current?.pageFlip().flipNext();
        }
      }
      touchStartX.current = 0;
      touchStartY.current = 0;
      isScrolling.current = false;
    };

    flipbookElement.addEventListener('touchstart', handleTouchStart, { passive: true });
    flipbookElement.addEventListener('touchmove', handleTouchMove, { passive: true });
    flipbookElement.addEventListener('touchend', handleTouchEnd, { passive: true });

    return () => {
      flipbookElement.removeEventListener('touchstart', handleTouchStart);
      flipbookElement.removeEventListener('touchmove', handleTouchMove);
      flipbookElement.removeEventListener('touchend', handleTouchEnd);
    };
  }, []);

  // ── Memoized chapter pages ──
  // Only recomputed when language or pagination changes.
  // Without this useMemo, every state change (currentPage, drag, etc.)
  // would regenerate all Page elements for all 18 chapters.
  const chapterPages = useMemo(() => {
    let currentPageNumber = 1;
    const pages: React.ReactElement[] = [];

    bookData.chapters.forEach((chapter: any) => {
      const fullChapter = chapterContents[chapter.id];
      const content = getContentForLanguage(fullChapter, prefaceLanguage);
      const contentPages = content.length > 0 ? splitContentIntoPages(content) : [[]];

      contentPages.forEach((pageContent: string[], pageIndex: number) => {
        const isFirstPage = pageIndex === 0;

        pages.push(
          <Page key={`${chapter.id}-${pageIndex}`} number={currentPageNumber}>
            <div className="content-page">
              {isFirstPage && (
                <div className="chapter-header">
                  <div className="chapter-number">Chapter {chapter.id}</div>
                  <h2>{chapter.title}</h2>
                  <div className="chapter-title-cn">{chapter.chineseTitle} / {chapter.chineseTitleTraditional}</div>
                </div>
              )}
              {pageContent.length > 0 ? (
                pageContent.map((paragraph: string, pIndex: number) => {
                  if (isSectionHeader(paragraph)) {
                    return (
                      <CollapsibleSection
                        key={pIndex}
                        title={extractSectionTitle(paragraph)}
                        content={paragraph.replace(/^▶▶▶\s*.+?\n/, '')}
                      />
                    );
                  }
                  return (
                    <div key={pIndex} className="markdown-content">
                      <ReactMarkdown components={{ img: BookImage }}>
                        {paragraph}
                      </ReactMarkdown>
                    </div>
                  );
                })
              ) : (
                fullChapter?.placeholder && (
                  <div className="placeholder-text">{fullChapter.placeholder}</div>
                )
              )}
              {isFirstPage && fullChapter?.note && (
                <div className="page-note">
                  <strong>Note:</strong> {fullChapter.note}
                </div>
              )}
            </div>
          </Page>
        );
        currentPageNumber++;
      });
    });

    return pages;
  }, [dynamicPageSizes, prefaceLanguage]);

  // ── Render ──
  return (
    <div className={`book-container font-size-${fontSize}`}>
      <div className="flipbook-wrapper">
        <HTMLFlipBook
          key={`${prefaceLanguage}-${dynamicPageSizes.firstPageParagraphs}-${dynamicPageSizes.otherPageParagraphs}`}
          ref={bookRef}
          width={715}
          height={935}
          size="stretch"
          minWidth={330}
          maxWidth={880}
          minHeight={440}
          maxHeight={1100}
          maxShadowOpacity={0.5}
          showCover={true}
          mobileScrollSupport={false}
          onFlip={onFlip}
          className="flip-book"
          usePortrait={true}
          startPage={0}
          drawShadow={true}
          flippingTime={flippingTime}
          style={{}}
          startZIndex={0}
          autoSize={true}
          clickEventForward={true}
          useMouseEvents={false}
          swipeDistance={50}
          showPageCorners={true}
          disableFlipByClick={false}
        >
          {/* Cover Page */}
          <Page number={0}>
            <div className="cover-page">
              <img src={coverImage} alt="Book Cover" className="cover-image" />
            </div>
          </Page>

          {/* Preface Page */}
          <Page number={0}>
            <div className="content-page preface-page">
              <div className="language-toggle">
                <button
                  className={`lang-btn ${prefaceLanguage === 'zh' ? 'active' : ''}`}
                  onClick={() => handleLanguageChange('zh')}
                >
                  简体
                </button>
                <button
                  className={`lang-btn ${prefaceLanguage === 'zhTraditional' ? 'active' : ''}`}
                  onClick={() => handleLanguageChange('zhTraditional')}
                >
                  繁體
                </button>
                <button
                  className={`lang-btn ${prefaceLanguage === 'en' ? 'active' : ''}`}
                  onClick={() => handleLanguageChange('en')}
                >
                  EN
                </button>
              </div>
              <h2>{bookData.preface.title[prefaceLanguage]}</h2>
              {bookData.preface.content[prefaceLanguage] && Array.isArray(bookData.preface.content[prefaceLanguage]) ? (
                bookData.preface.content[prefaceLanguage].map((paragraph: string, index: number) => (
                  <div key={index} className="markdown-content">
                    <ReactMarkdown components={{ img: BookImage }}>{paragraph}</ReactMarkdown>
                  </div>
                ))
              ) : (
                <p>内容加载中...</p>
              )}
              <p className="signature">{bookData.preface.signature}</p>
            </div>
          </Page>

          {/* Catalog Page */}
          <Page number={0}>
            <div className="catalog-page">
              <h2 className="catalog-title">Table of Contents<br/>目录 / 目錄</h2>
              <div className="catalog-list">
                {bookData.chapters.map((chapter: any, index: number) => (
                  <div
                    key={chapter.id}
                    className="catalog-item"
                    onClick={() => handleChapterClick(index)}
                    role="button"
                    tabIndex={0}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        handleChapterClick(index);
                      }
                    }}
                  >
                    <span className="chapter-number">{chapter.id}</span>
                    <div className="chapter-titles">
                      <div className="chapter-title-en">{chapter.title}</div>
                      <div className="chapter-title-zh">
                        {chapter.chineseTitle} / {chapter.chineseTitleTraditional}
                      </div>
                    </div>
                    <span className="chapter-page">{getChapterPageIndex(index) - 2}</span>
                  </div>
                ))}

                {/* Author Introduction Entry */}
                <div
                  className="catalog-item author-catalog-item"
                  onClick={() => bookRef.current?.pageFlip().turnToPage(totalPages - 2)}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      bookRef.current?.pageFlip().turnToPage(totalPages - 2);
                    }
                  }}
                >
                  <span className="chapter-number">📖</span>
                  <div className="chapter-titles">
                    <div className="chapter-title-en">{authorData.title}</div>
                    <div className="chapter-title-zh">{authorData.chineseTitle} / {authorData.chineseTitleTraditional}</div>
                  </div>
                  <span className="chapter-page">{totalPages - 4}</span>
                </div>
              </div>
            </div>
          </Page>

          {/* Dynamic Chapter Pages */}
          {chapterPages}

          {/* Author Introduction Page */}
          <Page number={0}>
            <div className="content-page">
              <div className="chapter-header">
                <h2>{authorData.title}</h2>
                <div className="chapter-title-cn">{authorData.chineseTitle} / {authorData.chineseTitleTraditional}</div>
              </div>
              {getContentForLanguage(authorData, prefaceLanguage).map((paragraph: string, index: number) => (
                <div key={index} className="markdown-content">
                  <ReactMarkdown components={{ img: BookImage }}>{paragraph}</ReactMarkdown>
                </div>
              ))}
            </div>
          </Page>

          {/* Back Cover */}
          <Page number={0}>
            <div className="back-cover">
              <div className="back-cover-content">
                <h3>{bookData.backCover.title[prefaceLanguage]}</h3>
                {bookData.backCover.content[prefaceLanguage] && Array.isArray(bookData.backCover.content[prefaceLanguage]) ? (
                  bookData.backCover.content[prefaceLanguage].map((paragraph: string, index: number) => (
                    <p key={index}>{paragraph}</p>
                  ))
                ) : (
                  <p>内容加载中...</p>
                )}
                <p className="back-note">{bookData.backCover.note[prefaceLanguage]}</p>
              </div>
            </div>
          </Page>
        </HTMLFlipBook>
      </div>

      {/* Extracted Navigation — its own state changes (drag, input) no longer re-render Book */}
      <Navigation
        bookRef={bookRef}
        currentPage={currentPage}
        totalPages={totalPages}
        fontSize={fontSize}
        onFontSizeChange={setFontSize}
      />
    </div>
  );
};

Book.displayName = 'Book';
export default Book;
