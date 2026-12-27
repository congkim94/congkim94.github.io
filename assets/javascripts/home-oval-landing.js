// The end of the landing. Letters fade in over 533ms, 29ms apart, and the last finishes near
// 3.29s. The light, nav, cards, and footer start at 3.2s. Drop .oval-landing after.
const LANDING_DONE_MS = 7600;
const root = document.documentElement;
const motionOk = !window.matchMedia("(prefers-reduced-motion: reduce)").matches;

if (document.querySelector(".hero-oval") && motionOk && root.classList.contains("oval-landing")) {
	clearTimeout(window.ovalLandingFallback);
	setTimeout(() => root.classList.remove("oval-landing"), LANDING_DONE_MS);
}
