"use client";

import { useEffect, useRef, useState } from "react";
import { effects, type Effect } from "@/lib/effects";

function EffectClip({ effect }: { effect: Effect }) {
  const video = useRef<HTMLVideoElement>(null);
  const [missing, setMissing] = useState(false);

  useEffect(() => {
    const el = video.current;
    if (!el || missing) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) el.play().catch(() => {});
        else el.pause();
      },
      { threshold: 0.25 },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [missing]);

  return (
    <figure className="min-w-0">
      <div className="aspect-[9/16] overflow-hidden rounded-lg border bg-muted">
        {!missing && (
          <video
            ref={video}
            src={`/efectos/${effect.slug}.mp4`}
            poster={`/efectos/${effect.slug}.jpg`}
            muted
            loop
            playsInline
            preload="none"
            aria-label={effect.name}
            onError={() => setMissing(true)}
            className="size-full object-cover"
          />
        )}
      </div>
      <figcaption className="mt-2 flex gap-1.5 text-sm font-medium">
        <span className="tabular-nums text-muted-foreground">{effect.n}</span>
        {effect.name}
      </figcaption>
    </figure>
  );
}

export default function Effects() {
  return (
    <div className="grid grid-cols-2 gap-x-4 gap-y-6 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
      {effects.map((effect) => (
        <EffectClip key={effect.slug} effect={effect} />
      ))}
    </div>
  );
}
