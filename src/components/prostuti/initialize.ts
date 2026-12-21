import { isDarkTheme, setTheme, syncFavicon } from './theme';

/** Enhances the supplied static page without replacing its original appearance. */
export function initializeProstuti(container: HTMLElement, options: { onLogin?: () => void; onAdmin?: () => void; onStart?: () => void; onLevelTest?: () => void; onReview?: (review: { rating: number; name: string; role: string; message: string }) => Promise<{ ok: true } | { ok: false; message: string }> } = {}) {
  const root = document.documentElement;
  const controller = new AbortController();
  const { signal } = controller;
  const observers: IntersectionObserver[] = [];
  const frames = new Set<number>();
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const theme = container.querySelector<HTMLButtonElement>('#tg');
  try {
    const stored = localStorage.getItem('prostuti-theme');
    if (stored === 'dark' || stored === 'light') root.dataset['theme'] = stored;
  } catch { /* Theme remains usable when storage is unavailable. */ }
  syncFavicon();
  theme?.setAttribute('aria-pressed', String(isDarkTheme()));
  theme?.addEventListener('click', () => {
    const next = isDarkTheme() ? 'light' : 'dark';
    setTheme(next);
    theme.setAttribute('aria-pressed', String(next === 'dark'));
  }, { signal });

  const bn = (value: string) => value.replace(/\d/g, c => '০১২৩৪৫৬৭৮৯'[Number(c)] ?? c);
  const tick = () => {
    if (document.hidden) return;
    const now = new Date();
    const time = bn(`${now.getHours() % 12 || 12}:${String(now.getMinutes()).padStart(2, '0')}`);
    container.querySelectorAll('#clock, .clk').forEach(el => { el.textContent = time; });
  };
  tick();
  const timer = window.setInterval(tick, 30000);
  const visibility = () => {
    container.classList.toggle('page-hidden', document.hidden);
    if (!document.hidden) tick();
  };
  document.addEventListener('visibilitychange', visibility, { signal });

  const count = (target: Element) => {
    const label = target.querySelector<HTMLElement>('[data-count]');
    if (!label) return;
    const total = Number(label.dataset['count']);
    if (reduced.matches) { label.textContent = bn(String(total)) + '%'; return; }
    let start: number | undefined;
    const step = (time: number) => {
      start ??= time;
      const fraction = Math.min((time - start) / 2000, 1);
      label.textContent = bn(String(Math.round(total * (1 - (1 - fraction) ** 3)))) + '%';
      if (fraction < 1) schedule(step);
    };
    schedule(step);
  };
  const schedule = (callback: FrameRequestCallback) => {
    const id = requestAnimationFrame(time => { frames.delete(id); callback(time); });
    frames.add(id);
  };

  if ('IntersectionObserver' in window && !reduced.matches) {
    const pause = new IntersectionObserver(entries => {
      entries.forEach(entry => entry.target.classList.toggle('off', !entry.isIntersecting));
    }, { rootMargin: '120px' });
    container.querySelectorAll('.stage,.pstage,.tut,.mq,.courses,.online').forEach(el => pause.observe(el));
    observers.push(pause);
    const reveal = new IntersectionObserver(entries => {
      entries.forEach(entry => {
        if (!entry.isIntersecting) return;
        entry.target.classList.add('in');
        count(entry.target);
        reveal.unobserve(entry.target);
      });
    }, { threshold: .06, rootMargin: '0px 0px -4% 0px' });
    container.querySelectorAll('.rv').forEach(el => reveal.observe(el));
    observers.push(reveal);
  } else {
    container.querySelectorAll('.rv').forEach(el => { el.classList.add('in'); count(el); });
  }

  // Glass navigation and scroll progress share one passive, frame-throttled scroll handler.
  const nav = container.querySelector<HTMLElement>('nav');
  const progress = container.querySelector<HTMLElement>('.pbar');
  let scrollQueued = false;
  const applyScroll = () => {
    nav?.classList.toggle('stuck', window.scrollY > 24);
    const max = document.documentElement.scrollHeight - window.innerHeight;
    progress?.style.setProperty('--sp', String(max > 0 ? Math.min(window.scrollY / max, 1) : 0));
  };
  const onScroll = () => {
    if (scrollQueued) return;
    scrollQueued = true;
    schedule(() => { scrollQueued = false; applyScroll(); });
  };
  window.addEventListener('scroll', onScroll, { passive: true, signal });
  applyScroll();
  // Gentle pointer tilt on the phone stage (mouse only, never with reduced motion).
  const stage = container.querySelector<HTMLElement>('.stage');
  if (stage && !reduced.matches && matchMedia('(hover: hover)').matches) {
    stage.addEventListener('pointermove', event => {
      const box = stage.getBoundingClientRect();
      stage.style.setProperty('--px', String(((event.clientX - box.left) / box.width - .5) * 2));
      stage.style.setProperty('--py', String(((event.clientY - box.top) / box.height - .5) * 2));
    }, { passive: true, signal });
    stage.addEventListener('pointerleave', () => { stage.style.setProperty('--px', '0'); stage.style.setProperty('--py', '0'); }, { signal });
  }

  const motion = container.querySelector<HTMLButtonElement>('#motion-toggle');
  motion?.addEventListener('click', () => {
    const paused = container.classList.toggle('motion-paused');
    motion.setAttribute('aria-pressed', String(paused));
    motion.textContent = paused ? 'অ্যানিমেশন চালাও' : 'অ্যানিমেশন থামাও';
  }, { signal });

  const notice = container.querySelector<HTMLDialogElement>('#link-notice');
  const message = container.querySelector('#notice-message');
  const showNotice = (text: string) => {
    if (message) message.textContent = text;
    notice?.showModal();
  };
  container.querySelector('#ft-admin')?.addEventListener('click', event => { event.preventDefault(); options.onAdmin?.(); }, { signal });
  container.querySelector('.right .login')?.addEventListener('click', () => options.onLogin?.(), { signal });
  container.querySelector('.btn.s')?.addEventListener('click', () => showNotice('অ্যাপ ডাউনলোডের লিংক এখনও যুক্ত করা হয়নি।'), { signal });
  container.querySelector('#notice-close')?.addEventListener('click', () => notice?.close(), { signal });
  // "Start today" opens sign-in (or the dashboard when already signed in); without a handler it shows the courses.
  container.querySelector('.btn.p')?.addEventListener('click', () => {
    if (options.onStart) options.onStart();
    else container.querySelector('#courses')?.scrollIntoView({ behavior: reduced.matches ? 'instant' : 'smooth' });
  }, { signal });
  // The level-test call to action follows the same path as "Start today".
  container.querySelectorAll('.lvl-go').forEach(btn => btn.addEventListener('click', () => {
    if (options.onLevelTest) options.onLevelTest();
    else if (options.onStart) options.onStart();
    else container.querySelector('#courses')?.scrollIntoView({ behavior: reduced.matches ? 'instant' : 'smooth' });
  }, { signal }));
  // In-page menu links glide to their section, clear of the top bar, and keep the address bar tidy.
  container.querySelectorAll<HTMLAnchorElement>('a[href^="#"]').forEach(link => {
    link.addEventListener('click', event => {
      const target = container.querySelector<HTMLElement>(link.getAttribute('href') ?? '');
      if (!target) return;
      event.preventDefault();
      const top = target.getBoundingClientRect().top + window.scrollY - 24;
      window.scrollTo({ top, behavior: reduced.matches ? 'instant' : 'smooth' });
      history.replaceState(null, '', link.getAttribute('href'));
    }, { signal });
  });
  // The logo goes back to the top of the page instead of reloading it.
  container.querySelectorAll<HTMLAnchorElement>('a.logo').forEach(logo => logo.addEventListener('click', event => {
    event.preventDefault();
    window.scrollTo({ top: 0, behavior: reduced.matches ? 'instant' : 'smooth' });
    if (location.hash) history.replaceState(null, '', location.pathname);
  }, { signal }));
  // A visitor arriving with #section in the address lands on that section once the page is ready.
  if (location.hash) {
    try { container.querySelector(location.hash)?.scrollIntoView(); } catch { /* not a section id */ }
  }

  // ── Review dialog: star rating, short form, honest result ──
  const reviewDialog = container.querySelector<HTMLDialogElement>('#review-dialog');
  const reviewForm = container.querySelector<HTMLFormElement>('#review-form');
  const timeouts = new Set<number>();
  const later = (fn: () => void, ms: number) => { const id = window.setTimeout(() => { timeouts.delete(id); fn(); }, ms); timeouts.add(id); };
  if (reviewDialog && reviewForm) {
    const RATING_TEXT = ['', 'আরও ভালো হতে পারত', 'মোটামুটি', 'ভালো', 'খুব ভালো', 'দুর্দান্ত!'];
    const ratingText = reviewForm.querySelector<HTMLElement>('#rv-rating-text');
    const counter = reviewForm.querySelector<HTMLElement>('#rv-count');
    const errorBox = reviewForm.querySelector<HTMLElement>('#rv-error');
    const submit = reviewForm.querySelector<HTMLButtonElement>('#review-submit');
    const textarea = reviewForm.querySelector<HTMLTextAreaElement>('textarea');
    const nameInput = reviewForm.querySelector<HTMLInputElement>('input[name="name"]');
    const COOLDOWN_KEY = 'prostuti-review-at';
    const setError = (text: string, field?: HTMLElement | null) => {
      if (!errorBox) return;
      errorBox.textContent = text;
      errorBox.hidden = !text;
      reviewForm.querySelectorAll('[aria-invalid]').forEach(el => el.removeAttribute('aria-invalid'));
      if (field) { field.setAttribute('aria-invalid', 'true'); field.focus?.(); }
    };
    reviewForm.addEventListener('input', () => { if (errorBox && !errorBox.hidden) setError(''); }, { signal });
    const openReview = () => {
      reviewForm.reset();
      reviewForm.classList.remove('is-done', 'is-busy');
      reviewForm.querySelector<HTMLElement>('.rdlg-done')?.setAttribute('hidden', '');
      reviewForm.querySelector<HTMLElement>('.rdlg-form')?.removeAttribute('hidden');
      if (ratingText) ratingText.textContent = 'তারা ছুঁয়ে রেটিং দিন';
      if (counter) counter.textContent = bn('0') + '/' + bn('400');
      setError('');
      reviewDialog.classList.remove('closing');
      if (!reviewDialog.open) reviewDialog.showModal();
    };
    const closeReview = () => {
      if (!reviewDialog.open || reviewDialog.classList.contains('closing')) return;
      if (reduced.matches) { reviewDialog.close(); return; }
      reviewDialog.classList.add('closing');
      later(() => { reviewDialog.close(); reviewDialog.classList.remove('closing'); }, 240);
    };
    container.querySelectorAll('#review-open').forEach(btn => btn.addEventListener('click', openReview, { signal }));
    reviewForm.querySelectorAll('#review-close, #review-cancel, #review-done').forEach(btn => btn.addEventListener('click', closeReview, { signal }));
    reviewDialog.addEventListener('click', event => { if (event.target === reviewDialog) closeReview(); }, { signal });
    reviewDialog.addEventListener('cancel', event => { event.preventDefault(); closeReview(); }, { signal });
    reviewForm.querySelectorAll<HTMLInputElement>('input[name="rating"]').forEach(input => input.addEventListener('change', () => {
      if (ratingText) ratingText.textContent = RATING_TEXT[Number(input.value)] ?? '';
      reviewForm.querySelector('.rstars-row')?.setAttribute('data-picked', input.value);
      setError('');
    }, { signal }));
    textarea?.addEventListener('input', () => { if (counter) counter.textContent = bn(String(textarea.value.length)) + '/' + bn('400'); }, { signal });
    reviewForm.addEventListener('submit', async event => {
      event.preventDefault();
      if (reviewForm.classList.contains('is-busy')) return;
      const data = new FormData(reviewForm);
      if (data.get('website')) { reviewForm.classList.add('is-done'); return; } // a bot filled the hidden field
      const rating = Number(data.get('rating') ?? 0);
      const name = String(data.get('name') ?? '').trim();
      const role = String(data.get('role') ?? '').trim();
      const text = String(data.get('message') ?? '').trim();
      if (!rating) return setError('আগে তারা ছুঁয়ে একটি রেটিং দিন।', reviewForm.querySelector<HTMLElement>('input[name="rating"]'));
      if (name.length < 2) return setError('আপনার নামটি লিখুন।', nameInput);
      if (!role) return setError('আপনি কে, তা বেছে নিন।', reviewForm.querySelector<HTMLElement>('input[name="role"]'));
      if (text.length < 10) return setError('মতামত অন্তত ১০ অক্ষরের লিখুন।', textarea);
      try {
        const last = Number(localStorage.getItem(COOLDOWN_KEY) ?? 0);
        if (Date.now() - last < 60000) return setError('একটু আগেই রিভিউ পাঠানো হয়েছে। এক মিনিট পরে আবার চেষ্টা করুন।');
      } catch { /* storage unavailable: skip the pause */ }
      if (!options.onReview) return setError('রিভিউ নেওয়ার ব্যবস্থা এখনো চালু হয়নি।');
      setError('');
      reviewForm.classList.add('is-busy');
      if (submit) submit.disabled = true;
      const result = await options.onReview({ rating, name, role, message: text });
      reviewForm.classList.remove('is-busy');
      if (submit) submit.disabled = false;
      if (!result.ok) return setError(result.message);
      try { localStorage.setItem(COOLDOWN_KEY, String(Date.now())); } catch { /* ignore */ }
      reviewForm.querySelector<HTMLElement>('.rdlg-form')?.setAttribute('hidden', '');
      const done = reviewForm.querySelector<HTMLElement>('.rdlg-done');
      done?.removeAttribute('hidden');
      reviewForm.classList.add('is-done');
      done?.querySelector<HTMLElement>('button')?.focus();
    }, { signal });
  }

  // Footer: back to top.
  container.querySelector('#to-top')?.addEventListener('click', () => window.scrollTo({ top: 0, behavior: reduced.matches ? 'instant' : 'smooth' }), { signal });

  // Let the dialog close on Escape and by clicking outside it.
  notice?.addEventListener('click', event => { if (event.target === notice) notice.close(); }, { signal });
  container.dataset['ready'] = 'true';

  return () => {
    controller.abort();
    window.clearInterval(timer);
    observers.forEach(observer => observer.disconnect());
    frames.forEach(id => cancelAnimationFrame(id));
    timeouts.forEach(id => window.clearTimeout(id));
    notice?.close();
    reviewDialog?.close();
    delete container.dataset['ready'];
  };
}
