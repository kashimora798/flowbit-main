import katex from 'katex';
import 'katex/dist/katex.min.css';
import DOMPurify from 'dompurify';

// Allow KaTeX-generated class names and styles through DOMPurify
const PURIFY_CONFIG = {
  ADD_TAGS: ['span', 'math', 'semantics', 'mrow', 'mi', 'mo', 'mn', 'msup', 'msub', 'mfrac', 'mover', 'munder', 'msqrt', 'mroot', 'mtable', 'mtr', 'mtd', 'mtext', 'annotation'],
  ADD_ATTR: ['class', 'style', 'aria-hidden', 'xmlns', 'encoding', 'mathvariant', 'stretchy', 'fence', 'separator', 'lspace', 'rspace', 'accent', 'displaystyle', 'scriptlevel', 'columnalign'],
};

/**
 * Sanitize HTML to prevent XSS while preserving KaTeX output.
 */
function sanitize(html: string): string {
  return DOMPurify.sanitize(html, PURIFY_CONFIG);
}

/**
 * Render LaTeX delimiters ($, $$, \[, \() to KaTeX HTML.
 * Output is sanitized to prevent XSS.
 */
export function renderLatex(text: string): string {
  if (!text) return '';
  // $$...$$ display math
  let result = text.replace(/\$\$([\s\S]*?)\$\$/g, (_, expr) => {
    try { return katex.renderToString(expr.trim(), { displayMode: true, throwOnError: false }); }
    catch { return `$$${expr}$$`; }
  });
  // $...$ inline math
  result = result.replace(/(?<!\$)\$(?!\$)((?:[^$\\]|\\.)+?)\$/g, (_, expr) => {
    try { return katex.renderToString(expr.trim(), { displayMode: false, throwOnError: false }); }
    catch { return `$${expr}$`; }
  });
  // \[...\] display math
  result = result.replace(/\\\[([\s\S]*?)\\\]/g, (_, expr) => {
    try { return katex.renderToString(expr.trim(), { displayMode: true, throwOnError: false }); }
    catch { return `\\[${expr}\\]`; }
  });
  // \(...\) inline math
  result = result.replace(/\\\(([\s\S]*?)\\\)/g, (_, expr) => {
    try { return katex.renderToString(expr.trim(), { displayMode: false, throwOnError: false }); }
    catch { return `\\(${expr}\\)`; }
  });
  return sanitize(result);
}

/**
 * Simple markdown-to-HTML for AI analysis text. Output is sanitized.
 */
export function markdownToHtml(md: string): string {
  return renderLatex(
    md
      .replace(/^### (.+)$/gm, '<h3 class="font-semibold text-base mt-4 mb-1">$1</h3>')
      .replace(/^## (.+)$/gm, '<h2 class="font-bold text-lg mt-4 mb-2">$1</h2>')
      .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
      .replace(/\*(.+?)\*/g, '<em>$1</em>')
      .replace(/^- (.+)$/gm, '<li class="ml-4">$1</li>')
      .replace(/^(\d+)\. (.+)$/gm, '<li class="ml-4">$2</li>')
      .replace(/\n\n/g, '<br/><br/>')
      .replace(/\n/g, '<br/>')
  );
}

/**
 * React component that renders HTML + LaTeX content safely (sanitized).
 */
export const RichContent = ({ text, className = '' }: { text: string; className?: string }) => (
  <div
    className={`prose prose-sm max-w-none dark:prose-invert [&_.katex]:text-inherit ${className}`}
    dangerouslySetInnerHTML={{ __html: renderLatex(text) }}
  />
);
