/* Landing-page enhancements only. No storage, analytics or network access. */
(() => {
  const studio = document.getElementById('appearanceStudio');
  const shortcut = document.getElementById('studioShortcut');
  const nav = document.getElementById('primaryNav');
  const toggle = document.getElementById('navToggle');
  if (studio && shortcut) {
    const summary = studio.querySelector('summary');
    const cta = studio.querySelector('.studio-cta');
    const syncCta = () => { if (cta) cta.textContent = studio.open ? 'Close demo' : 'Open demo'; };
    studio.addEventListener('toggle', () => { shortcut.setAttribute('aria-expanded', String(studio.open)); syncCta(); });
    syncCta();
    shortcut.setAttribute('aria-expanded', String(studio.open));
    shortcut.addEventListener('click', () => {
      studio.open = true;
      summary.focus({preventScroll:true});
      studio.scrollIntoView({block:'start',behavior:'instant'});
    });
  }
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && nav?.classList.contains('is-open')) {
      nav.classList.remove('is-open'); toggle.setAttribute('aria-expanded','false'); toggle.focus();
    }
  });
  document.addEventListener('click', e => {
    if (!nav?.classList.contains('is-open') || nav.contains(e.target) || toggle.contains(e.target)) return;
    nav.classList.remove('is-open'); toggle.setAttribute('aria-expanded','false');
  });
})();
/* The top navigation is already visible at the start. Keep the chapter dock out
   of the preview until the reader begins moving down the page. */
(() => {
  const dock = document.getElementById('chapterDock');
  if (!dock || !('IntersectionObserver' in window)) return;
  document.documentElement.classList.add('has-overview-rail');
  const mark = document.querySelector('.hero-cta-row');
  if (!mark) return;
  const io = new IntersectionObserver(([e]) => {
    if (!dock.contains(document.activeElement)) dock.hidden = e.boundingClientRect.top >= 0;
  });
  io.observe(mark);
})();
