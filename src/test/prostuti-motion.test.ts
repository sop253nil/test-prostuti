import { afterEach, describe, expect, it, vi } from 'vitest';
import { initializeProstuti } from '@/components/prostuti/initialize';

let cleanup: (() => void) | undefined;
afterEach(() => { cleanup?.(); cleanup = undefined; document.body.innerHTML = ''; vi.unstubAllGlobals(); vi.restoreAllMocks(); });
function setup(reduced: boolean) {
  vi.stubGlobal('matchMedia', () => ({ matches: reduced }));
  document.body.innerHTML = '<div id="page"><div class="rv"><b data-count="43">০%</b></div><button id="motion-toggle">অ্যানিমেশন থামাও</button><section class="stage"></section></div>';
  const page = document.getElementById('page')!;
  cleanup = initializeProstuti(page);
  return page;
}
describe('Lightweight animation behavior', () => {
  it('shows final progress immediately for reduced-motion visitors', () => {
    const frame = vi.spyOn(window, 'requestAnimationFrame');
    const page = setup(true);
    expect(page.querySelector('[data-count]')?.textContent).toBe('৪৩%');
    expect(page.querySelector('.rv')?.classList.contains('in')).toBe(true);
    expect(frame).not.toHaveBeenCalled();
  });
  it('lets a visitor pause and resume animations', () => {
    const page = setup(true);
    const button = page.querySelector<HTMLButtonElement>('#motion-toggle')!;
    button.click();
    expect(page.classList.contains('motion-paused')).toBe(true);
    expect(button.getAttribute('aria-pressed')).toBe('true');
    button.click();
    expect(page.classList.contains('motion-paused')).toBe(false);
  });
  it('pauses animation when the page is hidden', () => {
    const page = setup(true);
    vi.spyOn(document, 'hidden', 'get').mockReturnValue(true);
    document.dispatchEvent(new Event('visibilitychange'));
    expect(page.classList.contains('page-hidden')).toBe(true);
    vi.spyOn(document, 'hidden', 'get').mockReturnValue(false);
    document.dispatchEvent(new Event('visibilitychange'));
    expect(page.classList.contains('page-hidden')).toBe(false);
  });
  it('pauses offscreen sections and disconnects observers on teardown', () => {
    const callbacks: IntersectionObserverCallback[] = [];
    const disconnect = vi.fn();
    vi.stubGlobal('IntersectionObserver', class {
      constructor(callback: IntersectionObserverCallback) { callbacks.push(callback); }
      observe = vi.fn(); unobserve = vi.fn(); disconnect = disconnect;
    });
    const page = setup(false);
    const section = page.querySelector('.stage')!;
    const callback = callbacks[0]!;
    callback([{ target: section, isIntersecting: false } as IntersectionObserverEntry], {} as IntersectionObserver);
    expect(section.classList.contains('off')).toBe(true);
    callback([{ target: section, isIntersecting: true } as IntersectionObserverEntry], {} as IntersectionObserver);
    expect(section.classList.contains('off')).toBe(false);
    cleanup?.(); cleanup = undefined;
    expect(disconnect).toHaveBeenCalledTimes(2);
  });
});
