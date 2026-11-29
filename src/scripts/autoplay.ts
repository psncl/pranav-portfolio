// Muted project clips (video[data-autoplay]) play only while on screen, and stay
// on their poster under reduced motion. Shared by the home tiles and project pages.
const clips = document.querySelectorAll<HTMLVideoElement>('video[data-autoplay]');
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;

if (clips.length && !reduceMotion && 'IntersectionObserver' in window) {
  const io = new IntersectionObserver(
    (entries) => {
      for (const { target, isIntersecting } of entries) {
        const clip = target as HTMLVideoElement;
        if (isIntersecting) clip.play().catch(() => {});
        else clip.pause();
      }
    },
    { threshold: 0.35 },
  );
  clips.forEach((c) => io.observe(c));
}
