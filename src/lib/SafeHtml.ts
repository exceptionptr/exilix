import DOMPurify from "dompurify";

/** Every `innerHTML` goes through this (AGENTS.md). */
export const safeHtml = (html: string) =>
  DOMPurify.sanitize(html, {
    ALLOWED_TAGS: ["span", "b", "i", "em", "strong", "br"],
    ALLOWED_ATTR: ["class"],
  });
