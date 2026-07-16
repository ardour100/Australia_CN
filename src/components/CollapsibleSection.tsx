import React, { useState, useCallback } from 'react';
import ReactMarkdown from 'react-markdown';
import BookImage from './BookImage';

interface CollapsibleSectionProps {
  title: string;
  content: string;
}

/**
 * Renders a collapsible markdown section within a chapter page.
 *
 * Wrapped in React.memo because CollapsibleSection instances are rendered
 * many times across chapter pages. When the parent Book component re-renders
 * (e.g. on every page flip or drag move), props `title` and `content` —
 * both primitive strings — remain referentially identical. React.memo skips
 * the re-render, avoiding expensive ReactMarkdown reprocessing.
 */
const CollapsibleSection: React.FC<CollapsibleSectionProps> = React.memo(function CollapsibleSection({ title, content }) {
  const [isExpanded, setIsExpanded] = useState(false);

  const toggleExpanded = useCallback(() => {
    setIsExpanded(prev => !prev);
  }, []);

  return (
    <div className="collapsible-section">
      <div
        className="section-header"
        onClick={toggleExpanded}
        style={{ cursor: 'pointer' }}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            toggleExpanded();
          }
        }}
        role="button"
        tabIndex={0}
        aria-expanded={isExpanded}
      >
        <span className="collapse-icon">{isExpanded ? '▼' : '▶'}</span>
        <h3>{title}</h3>
      </div>
      {isExpanded && (
        <div className="section-content markdown-content">
          <ReactMarkdown
            components={{ img: BookImage }}
          >
            {content}
          </ReactMarkdown>
        </div>
      )}
    </div>
  );
});

CollapsibleSection.displayName = 'CollapsibleSection';

export default CollapsibleSection;
