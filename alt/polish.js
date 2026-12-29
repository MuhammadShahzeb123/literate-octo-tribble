/* Landing-page enhancements only. No storage, analytics or network access. */
(() => {
  const studio = document.getElementById('appearanceStudio');
  const shortcut = document.getElementById('studioShortcut');
  const nav = document.getElementById('primaryNav');
  const toggle = document.getElementById('navToggle');
  if (studio && shortcut) {
    const summary = studio.querySelector('summary');
    studio.addEventListener('toggle', () => shortcut.setAttribute('aria-expanded', String(studio.open)));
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
/* Subtle WAAPI sliding-pill & directional panel micro-interaction on platform tabs.
   Strict CSP safe: zero inline style mutations; respects prefers-reduced-motion. */
(() => {
  const tabsWrap = document.querySelector('.platform-tabs');
  if (!tabsWrap || typeof MutationObserver !== 'function') return;
  const reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)');
  let activeTab = tabsWrap.querySelector('.platform-tab[aria-selected="true"]');
  let tabAnim = null;
  let panelAnim = null;

  const observer = new MutationObserver(() => {
    const nextTab = tabsWrap.querySelector('.platform-tab[aria-selected="true"]');
    if (!nextTab || nextTab === activeTab) return;
    const prevTab = activeTab;
    activeTab = nextTab;
    if ((reduced && reduced.matches) || typeof nextTab.animate !== 'function') return;

    let dx = 0;
    let sameRow = true;
    if (prevTab) {
      const prevRect = prevTab.getBoundingClientRect();
      const nextRect = nextTab.getBoundingClientRect();
      dx = prevRect.left - nextRect.left;
      sameRow = Math.abs(prevRect.top - nextRect.top) < 8;
    }

    if (tabAnim) tabAnim.cancel();
    const shift = sameRow ? Math.max(-10, Math.min(10, dx * 0.08)) : 0;
    tabAnim = nextTab.animate(
      [
        { transform: 'translateX(' + shift.toFixed(1) + 'px) scale(0.975)' },
        { transform: 'translateX(0) scale(1)' }
      ],
      { duration: 200, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' }
    );

    const panelId = nextTab.getAttribute('aria-controls');
    const panel = panelId ? document.getElementById(panelId) : null;
    if (panel && !panel.hidden && typeof panel.animate === 'function') {
      if (panelAnim) panelAnim.cancel();
      const dir = dx < 0 ? 1 : -1;
      panelAnim = panel.animate(
        [
          { opacity: 0.55, transform: 'translateX(' + (sameRow ? dir * 8 : 0) + 'px)' },
          { opacity: 1, transform: 'translateX(0)' }
        ],
        { duration: 200, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' }
      );
    }
  });

  observer.observe(tabsWrap, {
    attributes: true,
    subtree: true,
    attributeFilter: ['aria-selected']
  });
})();
