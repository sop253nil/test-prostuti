import { Pause, Play, UserRound } from "lucide-react";
import { useEffect, useState } from "react";
import boyAsset from "@/assets/student-boy.png.asset.json";
import girlAsset from "@/assets/student-girl.png.asset.json";

export const PROFILE_PHOTO_INTERVAL = 5000;

/** The two owner-supplied student cartoons, with visitor-controlled rotation. */
export function ProfileAvatar({ photoUrl }: { photoUrl?: string | null | undefined } = {}) {
  const [photo, setPhoto] = useState(0);
  const [playing, setPlaying] = useState(false);
  // When the cartoons cannot be loaded, a clean icon avatar replaces them.
  const [broken, setBroken] = useState(0);

  useEffect(() => {
    setPlaying(!window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  }, []);

  useEffect(() => {
    if (!playing) return;
    const timer = window.setInterval(() => {
      if (!document.hidden) setPhoto((current) => (current === 0 ? 1 : 0));
    }, PROFILE_PHOTO_INTERVAL);
    return () => window.clearInterval(timer);
  }, [playing]);

  // A student's own uploaded photo replaces the two cartoons, so nothing rotates.
  if (photoUrl) {
    return (
      <div className="db-profile-avatar">
        <span className="db-profile-photos">
          <img src={photoUrl} alt="তোমার প্রোফাইল ছবি" width={320} height={320} loading="lazy" decoding="async" data-testid="profile-photo-own" data-active="true" style={{ objectPosition: "center" }} />
        </span>
      </div>
    );
  }

  if (broken > 0) {
    return (
      <div className="db-profile-avatar">
        <span className="db-profile-photos art-fallback" style={{ borderRadius: "50%" }} aria-hidden="true">
          <UserRound strokeWidth={2.2} />
        </span>
      </div>
    );
  }

  return (
    <div className="db-profile-avatar">
      <span className="db-profile-photos">
        <img
          onError={() => setBroken((count) => count + 1)}
          src={boyAsset.url}
          alt="ছেলে শিক্ষার্থীর কার্টুন ছবি"
          width={370}
          height={325}
          loading="lazy"
          decoding="async"
          fetchPriority="low"
          data-testid="profile-photo-boy"
          data-active={photo === 0}
          aria-hidden={photo !== 0}
        />
        <img
          onError={() => setBroken((count) => count + 1)}
          src={girlAsset.url}
          alt="মেয়ে শিক্ষার্থীর কার্টুন ছবি"
          width={159}
          height={173}
          loading="lazy"
          decoding="async"
          fetchPriority="low"
          data-testid="profile-photo-girl"
          data-active={photo === 1}
          aria-hidden={photo !== 1}
        />
      </span>
      <button
        type="button"
        className="db-photo-toggle"
        aria-label={playing ? "প্রোফাইল ছবি থামাও" : "প্রোফাইল ছবি চালাও"}
        title={playing ? "ছবি বদলানো থামাও" : "ছবি বদলানো চালাও"}
        onClick={() => setPlaying((current) => !current)}
      >
        {playing ? <Pause size={11} fill="currentColor" /> : <Play size={11} fill="currentColor" />}
      </button>
    </div>
  );
}
