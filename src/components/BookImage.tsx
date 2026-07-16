import React from 'react';

const IMAGE_STYLE: React.CSSProperties = {
  width: "380px",
  height: "200px",
  objectFit: "cover",
};

/**
 * Named image renderer for ReactMarkdown.
 * Extracted from an inline anonymous component so React DevTools
 * shows "BookImage" instead of "Anonymous" in the component tree.
 */
function BookImage({ node, ...props }: any) {
  return (
    <img
      {...props}
      style={IMAGE_STYLE}
    />
  );
}

BookImage.displayName = 'BookImage';

export default BookImage;
