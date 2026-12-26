/* ============================================================
   أيقونات التنقّل ووسوم مساعدة
   ============================================================ */
const ICON = {
  chevronRight: '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M9 4.5 16.5 12 9 19.5" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  chevronLeft: '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M15 4.5 7.5 12 15 19.5" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>',
};

/* عدد كلمات الجواب: كلمة واحدة، كلمتان، ثلاث كلمات… */
const WORD_COUNT_LABELS = [
  '', 'كلمة واحدة', 'كلمتان', 'ثلاث كلمات', 'أربع كلمات',
  'خمس كلمات', 'ست كلمات', 'سبع كلمات', 'ثمان كلمات', 'تسع كلمات', 'عشر كلمات',
];
const wordCount = (text) => String(text).trim().split(/\s+/).filter(Boolean).length;
function wordCountLabel(text) {
  const n = wordCount(text);
  return WORD_COUNT_LABELS[n] || `${ar(n)} كلمة`;
}
