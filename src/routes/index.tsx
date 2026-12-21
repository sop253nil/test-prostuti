import { createFileRoute, useNavigate } from '@tanstack/react-router';
import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { LevelTest } from '@/components/leveltest/LevelTest';
import pageHtml from '@/components/prostuti/page.html?raw';
import { initializeProstuti } from '@/components/prostuti/initialize';
import { submitReview } from '@/lib/reviews';
import { supabase } from '@/integrations/supabase/client';
import { fetchSiteContact, telHref } from '@/lib/site';
import { BannerCarousel } from '@/components/dashboard/DashboardBanners';
import { CourseDetail } from '@/components/home/CourseDetail';
import { courseCardHtml, DEFAULT_COURSES, parseCourses, type PublicCourse } from '@/lib/courses';

const title = 'প্রস্তুতি — স্মার্ট উপায়ে পরীক্ষার প্রস্তুতি';
const description = 'পড়াশোনা হোক খেলার মতো, প্রস্তুতি হোক নিজের মতো। স্কুল, SSC, HSC, ভর্তি, BCS ও চাকরির পরীক্ষার প্রস্তুতি এক জায়গায়।';

export const Route = createFileRoute('/')({
  head: () => ({
    meta: [
      { title },
      { name: 'description', content: description },
      { property: 'og:title', content: title },
      { property: 'og:description', content: description },
      { property: 'og:type', content: 'website' },
      { name: 'twitter:card', content: 'summary_large_image' },
    ],
  }),
  component: Prostuti,
});

function Prostuti() {
  const page = useRef<HTMLDivElement>(null);
  const navigate = useNavigate();
  const [testOpen, setTestOpen] = useState(false);
  const signedInRef = useRef(false);
  const [slot, setSlot] = useState<HTMLElement | null>(null);
  const [course, setCourse] = useState<PublicCourse | null>(null);
  const coursesRef = useRef<PublicCourse[]>(DEFAULT_COURSES);
  useEffect(() => {
    const container = page.current;
    if (!container) return;
    setSlot(container.querySelector<HTMLElement>('#hbn-root'));
    // Courses set in the admin panel replace the built-in cards; tapping a card opens its description.
    let alive = true;
    const open = (event: Event) => {
      const card = (event.target as HTMLElement).closest<HTMLElement>('[data-course]');
      if (!card) return;
      if (event instanceof KeyboardEvent && event.key !== 'Enter' && event.key !== ' ') return;
      event.preventDefault();
      const found = coursesRef.current.find((c) => c.id === card.dataset['course']);
      if (found) setCourse(found);
    };
    const grid = container.querySelector<HTMLElement>('#cgrid');
    grid?.addEventListener('click', open);
    grid?.addEventListener('keydown', open);
    void Promise.resolve((supabase as unknown as { rpc: (n: string) => PromiseLike<{ data: unknown; error: unknown }> }).rpc('courses_public')).then(({ data, error }) => {
      const list = error ? [] : parseCourses(data);
      if (!alive || !grid || list.length === 0) return;
      coursesRef.current = list;
      grid.innerHTML = list.map((c, i) => courseCardHtml(c, i).replace(' rv', ' rv in')).join('');
    }).catch(() => undefined);
    return () => { alive = false; grid?.removeEventListener('click', open); grid?.removeEventListener('keydown', open); };
  }, []);
  useEffect(() => {
    const container = page.current;
    if (!container) return;
    let signedIn = false;
    // The header control follows the session: signed-in visitors go straight to their dashboard.
    void supabase.auth.getSession().then(({ data }) => {
      signedIn = Boolean(data.session);
      signedInRef.current = signedIn;
      // The homepage is for visitors: a signed-in student stays in the app until they log out.
      if (signedIn) {
        void navigate({ to: '/dashboard', replace: true });
        return;
      }
      const login = container.querySelector('.right .login');
      if (signedIn && login) login.textContent = 'ড্যাশবোর্ড';
      const start = container.querySelector('.btn.p');
      if (signedIn && start) start.textContent = 'ড্যাশবোর্ডে যাও';
    });
    // Footer contact details set in the admin panel replace the built-in defaults.
    void fetchSiteContact().then((c) => {
      const rows = container.querySelectorAll<HTMLElement>('.ft-contact li > span');
      const [addr, mail, tel] = [rows[0], rows[1], rows[2]];
      const put = (row: HTMLElement | undefined, value: string, link?: string) => {
        if (!row || !value) return;
        for (const n of [...row.childNodes]) if (n.nodeType === Node.TEXT_NODE || (n as HTMLElement).tagName === 'A') n.remove();
        if (link) { const a = document.createElement('a'); a.href = link; a.textContent = value; row.append(a); } else row.append(document.createTextNode(value));
      };
      put(addr, c.address);
      put(mail, c.email, `mailto:${c.email}`);
      put(tel, c.phone, telHref(c.phone));
    }).catch(() => undefined);
    return initializeProstuti(container, {
      onAdmin: () => void navigate({ to: '/admin/login' }),
      onLogin: () => void navigate({ to: signedIn ? '/dashboard' : '/auth' }),
      onStart: () => void navigate({ to: signedIn ? '/dashboard' : '/auth' }),
      onLevelTest: () => setTestOpen(true),
      onReview: submitReview,
    });
  }, [navigate]);
  // Only checked-in, inspected source markup is used here, never visitor input.
  return (
    <>
      <div ref={page} data-testid="prostuti-page" dangerouslySetInnerHTML={{ __html: pageHtml }} />
      {slot ? createPortal(<div className="hbn-wrap"><BannerCarousel kind="home" /></div>, slot) : null}
      {course ? <CourseDetail course={course} onClose={() => setCourse(null)} onStart={() => void navigate({ to: signedInRef.current ? '/dashboard' : '/auth' })} /> : null}
      <LevelTest open={testOpen} onOpenChange={setTestOpen} onSignup={() => { setTestOpen(false); void navigate({ to: signedInRef.current ? '/dashboard' : '/auth' }); }} />
    </>
  );
}
