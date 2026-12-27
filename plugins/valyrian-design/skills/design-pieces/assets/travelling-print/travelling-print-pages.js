// The two-page version. A classic script, loaded in the head of both pages: `pagereveal` fires before a module would run.
(() => {
  const KEY = 'travelling-print';
  const note = (v) => { try { return v === undefined ? sessionStorage.getItem(KEY) : sessionStorage.setItem(KEY, v); } catch { return null; } };
  const frameFor = (id) => document.querySelector(`[data-print="${CSS.escape(id || '')}"] .frame`);
  const name = (frame, transition) => {
    if (!frame) return;
    frame.style.viewTransitionName = 'tp-print';
    transition.finished.finally(() => { frame.style.viewTransitionName = ''; });
  };
  // leaving the wall: only the chosen print carries the name
  addEventListener('pageswap', (e) => { if (e.viewTransition) name(frameFor(note()), e.viewTransition); });
  // arriving on the wall, by the link or by the back button: the same print receives the picture
  addEventListener('pagereveal', (e) => { if (e.viewTransition) name(frameFor(note()), e.viewTransition); });
  addEventListener('click', (e) => {
    const print = e.target.closest('a[data-print]');
    if (print) { note(print.dataset.print); try { sessionStorage.setItem(`${KEY}:from`, location.pathname); } catch {} return; }
    // "Back to all six" behaves as the back button when the wall is where we came from, so the scroll position is kept
    const back = e.target.closest('a[data-back]');
    let came = null; try { came = sessionStorage.getItem(`${KEY}:from`); } catch {}
    if (back && came && history.length > 1 && document.referrer && new URL(document.referrer).pathname === came && !e.metaKey && !e.ctrlKey && !e.shiftKey) {
      e.preventDefault(); history.back();
    }
  });
  /** Fills print.html from its address. Called by an inline script straight after the markup, before the first paint. */
  window.travellingPrint = (prints) => {
    const p = prints[new URLSearchParams(location.search).get('p')] || Object.values(prints)[0];
    const id = Object.keys(prints).find((k) => prints[k] === p);
    note(id);
    document.title = p.title;
    document.querySelector('h1').textContent = p.title;
    document.querySelector('.one p').textContent = p.text;
    const frame = document.querySelector('.big'), img = frame.querySelector('img');
    // the small picture is already in the cache from the wall, so there is something to travel while the large one loads
    frame.style.backgroundImage = `url("${id}-s.webp")`;
    const show = () => img.classList.add('in');
    img.alt = p.alt;
    img.addEventListener('load', show);
    img.addEventListener('error', () => { img.remove(); frame.setAttribute('role', 'img'); frame.setAttribute('aria-label', p.alt); });
    img.src = `${id}.webp`;
    if (img.complete && img.naturalWidth) show();
  };
})();
