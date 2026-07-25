const heroVideo = document.querySelector("[data-hero-video]");
const heroVideoSource = heroVideo?.querySelector("source[data-src]");

if (heroVideo && heroVideoSource) {
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const saveData = Boolean(navigator.connection?.saveData);

  if (!reducedMotion && !saveData) {
    heroVideoSource.src = heroVideoSource.dataset.src;
    heroVideoSource.removeAttribute("data-src");
    heroVideo.load();

    const playHeroVideo = () => heroVideo.play().catch(() => {});
    if ("IntersectionObserver" in window) {
      const heroVideoObserver = new IntersectionObserver(
        ([entry]) => {
          if (entry.isIntersecting) {
            playHeroVideo();
          } else {
            heroVideo.pause();
          }
        },
        { threshold: 0.2 },
      );
      heroVideoObserver.observe(heroVideo);
    } else {
      playHeroVideo();
    }
  }
}
