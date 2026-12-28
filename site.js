// 21+ gate: asked once, remembered for 30 days.
// window.name is the fallback when the page is opened straight from a folder.
const gate = document.getElementById('agegate');
let ok = window.name.includes('sr-age-ok');
try { ok = ok || Date.now() < Number(localStorage.getItem('sr-age-ok') || 0); } catch (e) {}
if (!ok) {
  const behind = [...document.querySelectorAll('main, footer, .bar, .skip')];
  const yes = document.getElementById('ag-yes');
  gate.hidden = false;
  behind.forEach(el => el.inert = true);
  yes.focus();
  yes.addEventListener('click', () => {
    try { localStorage.setItem('sr-age-ok', Date.now() + 30 * 864e5); } catch (e) {}
    window.name += ' sr-age-ok';
    behind.forEach(el => el.inert = false);
    gate.hidden = true;
    // Keyboard users start at the top of the page, not wherever the hidden button was
    document.body.tabIndex = -1;
    document.body.focus({ preventScroll: true });
    document.dispatchEvent(new Event('gate-open')); // roots.js starts growing
  });
}

// The small logo in the header shows once the big one has scrolled away
new IntersectionObserver(([e]) => document.getElementById('bar').classList.toggle('past-hero', !e.isIntersecting),
  { rootMargin: '-80px 0px 0px' }).observe(document.querySelector('.hero-lockup'));
