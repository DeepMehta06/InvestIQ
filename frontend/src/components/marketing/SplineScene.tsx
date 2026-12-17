import { useEffect, useRef, useState } from 'react';
import { gsap } from 'gsap';

/**
 * "Metallic material study", a Spline Community scene, exported by the project
 * owner to a public Spline viewer. Spline's community docs state community
 * files are licensed CC0 1.0 (https://docs.spline.design/basics/community-platform,
 * checked 2026-12-17). The free-plan "Built with Spline" badge is kept as
 * Spline's terms require.
 */
export const HERO_SCENE_URL = 'https://my.spline.design/metallicmaterialstudy-cqiXDIWJnegnWTOMud4gybZl/';

/** The viewer finishes its document well before the WebGL scene has drawn. */
const RENDER_SETTLE_MS = 8000;

function canShowScene(): boolean {
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return false;
  if (window.matchMedia('(max-width: 767px)').matches) return false;
  const connection = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection;
  if (connection?.saveData) return false;
  try {
    return !!document.createElement('canvas').getContext('webgl2');
  } catch {
    return false;
  }
}

/**
 * Full-bleed 3D background for the landing hero. It mounts when the page is
 * idle, fades in only after the scene has had time to draw, and drifts toward
 * the cursor with an eased parallax driven from this page (the iframe itself
 * never takes pointer or scroll input). A light wash behind the headline keeps
 * it legible.
 * Phones, reduced motion, Save-Data and browsers without WebGL see plain paper.
 */
export default function SplineBackdrop() {
  const [enabled] = useState(canShowScene);
  const [mounted, setMounted] = useState(false);
  const [visible, setVisible] = useState(false);
  const layer = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!enabled) return undefined;
    const idle = window.requestIdleCallback ?? ((cb: () => void) => window.setTimeout(cb, 600));
    const cancel = window.cancelIdleCallback ?? window.clearTimeout;
    const handle = idle(() => setMounted(true));
    return () => cancel(handle as number);
  }, [enabled]);

  useEffect(() => {
    const el = layer.current;
    if (!enabled || !el || window.matchMedia('(hover: none)').matches) return undefined;
    gsap.set(el, { transformOrigin: '100% 100%', scale: 1.07 });
    const x = gsap.quickTo(el, 'x', { duration: 1.4, ease: 'power3.out' });
    const y = gsap.quickTo(el, 'y', { duration: 1.4, ease: 'power3.out' });
    const rotateY = gsap.quickTo(el, 'rotateY', { duration: 1.6, ease: 'power3.out' });
    const rotateX = gsap.quickTo(el, 'rotateX', { duration: 1.6, ease: 'power3.out' });
    const onMove = (e: PointerEvent) => {
      const nx = e.clientX / window.innerWidth - 0.5;
      const ny = e.clientY / window.innerHeight - 0.5;
      x(nx * -16);
      y(ny * -12);
      rotateY(nx * 3);
      rotateX(ny * -2.5);
    };
    window.addEventListener('pointermove', onMove, { passive: true });
    return () => {
      window.removeEventListener('pointermove', onMove);
      gsap.killTweensOf(el);
    };
  }, [enabled]);

  if (!enabled) return null;

  return (
    <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden [perspective:1400px]">
      <div ref={layer} className="absolute inset-0 origin-bottom-right scale-[1.07] will-change-transform">
      {mounted && (
        <iframe
          title="Metallic material study, a 3D scene of machined metal rings"
          src={HERO_SCENE_URL}
          loading="lazy"
          tabIndex={-1}
          onLoad={() => window.setTimeout(() => setVisible(true), RENDER_SETTLE_MS)}
          className={`absolute inset-0 size-full border-0 transition-opacity duration-[1400ms] ease-out ${visible ? 'opacity-100' : 'opacity-0'}`}
        />
      )}
      </div>
      <div className="absolute inset-0 bg-[linear-gradient(90deg,rgb(var(--paper)/0.78)_0%,rgb(var(--paper)/0.55)_28%,rgb(var(--paper)/0.12)_48%,rgb(var(--paper)/0)_60%)]" />
      <div className="absolute inset-x-0 bottom-0 h-16 bg-[linear-gradient(0deg,rgb(var(--paper))_0%,rgb(var(--paper)/0)_100%)]" />
    </div>
  );
}
