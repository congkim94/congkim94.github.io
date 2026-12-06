// Lenticular footer portrait. Resting view is the current photo. Tilting
// left rolls in a childhood photo and tilting right rolls in a street
// photo, across vertical lens strips. The per-frame ease is 0.11, matching
// that card: the strip blend has to follow the pointer continuously.
// On a phone the same tilt comes from the device angle, measured from
// however the phone is being held when the portrait comes into view.
// A tap anywhere in the photo's row counts too: the row is the target,
// and the finger is still measured from the card.

const portrait = document.querySelector(".footer-v2__portrait");
const card = portrait && portrait.querySelector(".footer-v2__card");
const canvas = card && card.querySelector(".footer-v2__lenticular");
const adultImg = card && card.querySelector("img");
const motion = window.matchMedia("(prefers-reduced-motion: reduce)");

if (portrait && card && canvas && adultImg && !motion.matches) {
  const EASE = 0.11;
  const SETTLED = 0.004;
  const STRIP_SPREAD = 0.55;
  const PAD = 32;
  // Degrees of phone tilt, past a small dead zone, that reach a full photo.
  const ORIENT_X = 16;
  const ORIENT_Y = 22;
  const ORIENT_DEAD = 2.5;
  const coarse = window.matchMedia("(hover: none) and (pointer: coarse)").matches;
  // requestPermission exists on iOS. Don't also require a coarse pointer:
  // iPad Safari in desktop mode still needs the prompt, and reports a fine pointer.
  const needsPermission =
    typeof DeviceOrientationEvent !== "undefined" && typeof DeviceOrientationEvent.requestPermission === "function";
  const canOrient =
    typeof DeviceOrientationEvent !== "undefined" && (coarse || needsPermission) && (window.isSecureContext || needsPermission);
  const ADULT_ZOOM = 1.4;
  const ADULT_ORIGIN_X = 0.34;
  const ADULT_ORIGIN_Y = 0.45;
  // Face sits near the upper third of the scan. Zoom until it lands near
  // the center of the frame, close to where the adult face sits.
  const LEFT_FOCUS_X = 0.46;
  const LEFT_FOCUS_Y = 0.33;
  const LEFT_FRAME_X = 0.5;
  const LEFT_FRAME_Y = 0.46;
  const LEFT_ZOOM = 1.42;
  // The scan is a tall street with a wide band of empty sky. Zoom just
  // enough to sit the cafe under the top of the frame and keep the traffic.
  const RIGHT_FOCUS_X = 0.48;
  const RIGHT_FOCUS_Y = 0.61;
  const RIGHT_FRAME_X = 0.5;
  const RIGHT_FRAME_Y = 0.5;
  const RIGHT_ZOOM = 1.22;

  const ctx = canvas.getContext("2d", { alpha: false });
  const target = { x: 0, y: 0 };
  const current = { x: 0, y: 0 };
  let sources = [];
  let dpr = 1;
  let frame = 0;
  let demoOn = false;
  let demoStart = 0;
  let pointerInside = false;
  let touching = false;
  let keyView = 1;
  let leftImg = null;
  let rightImg = null;
  let orientationOn = false;
  let orientationListening = false;
  let permissionAsked = false;
  let keyboardUntil = 0;
  let orientSamples = [];
  let baseX = null;
  let baseY = null;
  let orientFallback = 0;

  const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

  const smoothstep = (edge0, edge1, value) => {
    const t = clamp((value - edge0) / (edge1 - edge0), 0, 1);
    return t * t * (3 - 2 * t);
  };

  const loadImage = (src) =>
    new Promise((resolve, reject) => {
      const img = new Image();
      img.decoding = "async";
      img.onload = () => resolve(img);
      img.onerror = reject;
      img.src = src;
    });

  const whenReady = (img) => {
    if (img.complete && img.naturalWidth) return Promise.resolve();
    return new Promise((resolve, reject) => {
      img.addEventListener("load", () => resolve(), { once: true });
      img.addEventListener("error", () => reject(), { once: true });
    });
  };

  const drawCover = (context, img, w, h, focusX, focusY, frameX, frameY, zoom) => {
    const cover = Math.max(w / img.naturalWidth, h / img.naturalHeight);
    const dw = img.naturalWidth * cover * zoom;
    const dh = img.naturalHeight * cover * zoom;
    const dx = clamp(frameX * w - focusX * dw, w - dw, 0);
    const dy = clamp(frameY * h - focusY * dh, h - dh, 0);
    context.drawImage(img, dx, dy, dw, dh);
  };

  const drawAdult = (context, img, w, h) => {
    const cover = Math.max(w / img.naturalWidth, h / img.naturalHeight);
    const dw = img.naturalWidth * cover;
    const dh = img.naturalHeight * cover;
    const ox = ADULT_ORIGIN_X * w;
    const oy = ADULT_ORIGIN_Y * h;
    context.save();
    context.translate(ox, oy);
    context.scale(ADULT_ZOOM, ADULT_ZOOM);
    context.translate(-ox, -oy);
    context.drawImage(img, (w - dw) / 2, (h - dh) / 2, dw, dh);
    context.restore();
  };

  const makeBuffer = (draw) => {
    const buffer = document.createElement("canvas");
    buffer.width = canvas.width;
    buffer.height = canvas.height;
    const bufferCtx = buffer.getContext("2d", { alpha: false });
    bufferCtx.imageSmoothingEnabled = true;
    bufferCtx.imageSmoothingQuality = "high";
    draw(bufferCtx);
    return buffer;
  };

  const build = () => {
    const rect = card.getBoundingClientRect();
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.max(1, Math.round(rect.width * dpr));
    const h = Math.max(1, Math.round(rect.height * dpr));
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }
    const left = makeBuffer((context) => {
      drawCover(context, leftImg, w, h, LEFT_FOCUS_X, LEFT_FOCUS_Y, LEFT_FRAME_X, LEFT_FRAME_Y, LEFT_ZOOM);
    });
    const adult = makeBuffer((context) => drawAdult(context, adultImg, w, h));
    const right = makeBuffer((context) => {
      drawCover(context, rightImg, w, h, RIGHT_FOCUS_X, RIGHT_FOCUS_Y, RIGHT_FRAME_X, RIGHT_FRAME_Y, RIGHT_ZOOM);
    });
    sources = [left, adult, right];
  };

  // p is 0..2 across childhood, portrait, street. The switch sits in a narrow
  // smoothstep so each view has a flat plateau and the change rolls
  // across the strips instead of fading the whole card at once.
  const sample = (p) => {
    const clamped = clamp(p, 0, 2);
    const i = Math.floor(clamped);
    if (i >= 2) return { i: 2, t: 0 };
    return { i, t: smoothstep(0.36, 0.64, clamped - i) };
  };

  const solidIndex = (p) => {
    const { i, t } = sample(p);
    if (t <= 0) return i;
    if (t >= 1) return Math.min(2, i + 1);
    return -1;
  };

  const paint = () => {
    const w = canvas.width;
    const h = canvas.height;
    if (!w || !h || sources.length < 3) return;

    const base = current.x + 1;
    const half = STRIP_SPREAD / 2;
    const left = solidIndex(base - half);
    const right = solidIndex(base + half);
    ctx.imageSmoothingEnabled = true;
    if (left !== -1 && left === right) {
      ctx.globalAlpha = 1;
      ctx.drawImage(sources[left], 0, 0);
      return;
    }

    const strip = Math.max(1, Math.round(4 * dpr));
    for (let x = 0; x < w; x += strip) {
      const sw = Math.min(strip, w - x);
      const stripPos = (x + sw * 0.5) / w;
      const { i, t } = sample(base + (stripPos - 0.5) * STRIP_SPREAD);
      ctx.globalAlpha = 1;
      ctx.drawImage(sources[i], x, 0, sw, h, x, 0, sw, h);
      if (t > 0.004 && i < 2) {
        ctx.globalAlpha = t;
        ctx.drawImage(sources[i + 1], x, 0, sw, h, x, 0, sw, h);
      }
    }
    ctx.globalAlpha = 1;
  };

  const apply = () => {
    const amount = Math.min(1, Math.hypot(current.x, current.y));
    card.style.setProperty("--tilt-x", current.x.toFixed(3));
    card.style.setProperty("--tilt-y", current.y.toFixed(3));
    card.style.setProperty("--tilt-amt", amount.toFixed(3));
    paint();
  };

  const kick = () => {
    if (!frame) frame = requestAnimationFrame(step);
  };

  const step = (now) => {
    if (demoOn && !pointerInside && !touching && !orientationOn) {
      const elapsed = now - demoStart;
      if (elapsed < 560) {
        target.x = -1;
        target.y = 0;
      } else if (elapsed < 1240) {
        target.x = 1;
        target.y = 0;
      } else {
        demoOn = false;
        target.x = 0;
        target.y = 0;
      }
    }

    current.x += (target.x - current.x) * EASE;
    current.y += (target.y - current.y) * EASE;
    const moving = Math.abs(target.x - current.x) > SETTLED || Math.abs(target.y - current.y) > SETTLED;
    if (!moving && !demoOn) {
      current.x = target.x;
      current.y = target.y;
    }
    apply();
    frame = moving || demoOn ? requestAnimationFrame(step) : 0;
  };

  // Phone layout stretches the portrait to the row and leaves the card at
  // photo size. Desktop keeps them the same box, plus the hover pad.
  const rowIsWide = () => {
    const row = portrait.getBoundingClientRect();
    const frame = card.getBoundingClientRect();
    return row.width > frame.width + 8;
  };

  const aimFromPoint = (clientX, clientY) => {
    const frame = card.getBoundingClientRect();
    const wide = rowIsWide();
    const hit = wide ? portrait.getBoundingClientRect() : frame;
    const pad = wide ? 0 : PAD;
    const cx = frame.left + frame.width / 2;
    const cy = frame.top + frame.height / 2;
    const hx = hit.left + hit.width / 2;
    const hy = hit.top + hit.height / 2;
    const inside =
      Math.abs(clientX - hx) <= hit.width / 2 + pad && Math.abs(clientY - hy) <= hit.height / 2 + pad;
    pointerInside = inside;
    if (!inside) {
      if (!touching) {
        target.x = 0;
        target.y = 0;
        keyView = 1;
      }
      kick();
      return;
    }
    demoOn = false;
    target.x = clamp((clientX - cx) / (frame.width / 2), -1, 1);
    target.y = clamp((clientY - cy) / (frame.height / 2), -1, 1);
    keyView = target.x < -0.34 ? 0 : target.x > 0.34 ? 2 : 1;
    kick();
  };

  const onPointerMove = (event) => {
    if (orientationOn) return;
    if (event.pointerType !== "mouse" && !touching) return;
    aimFromPoint(event.clientX, event.clientY);
  };

  // A touch pointerdown is not a user activation in Safari. Motion access
  // only sticks when requestPermission runs from the click that follows the
  // tap. Asking on pointerdown rejects, and latching that attempt meant every
  // later tap skipped the prompt.
  const askOrientation = () => {
    if (!needsPermission || orientationListening || permissionAsked) return;
    const activation = navigator.userActivation;
    if (activation && !activation.isActive) return;
    permissionAsked = true;
    let pending;
    try {
      pending = DeviceOrientationEvent.requestPermission();
    } catch (error) {
      permissionAsked = false;
      return;
    }
    pending
      .then((state) => {
        if (state === "granted") attachOrientation();
      })
      .catch(() => {
        permissionAsked = false;
      });
  };

  const onPointerDown = (event) => {
    if (event.pointerType === "mouse") return;
    if (orientationOn) return;
    try {
      portrait.setPointerCapture(event.pointerId);
    } catch (error) {}
    touching = true;
    demoOn = false;
    aimFromPoint(event.clientX, event.clientY);
  };

  const endTouch = () => {
    if (!touching) return;
    touching = false;
    pointerInside = false;
    if (orientationOn) return;
    target.x = 0;
    target.y = 0;
    keyView = 1;
    kick();
  };

  const readAxis = (event) => {
    const angle = window.screen?.orientation?.angle ?? (typeof window.orientation === "number" ? window.orientation : 0);
    if (angle === 90) return { x: event.beta, y: -event.gamma };
    if (angle === -90 || angle === 270) return { x: -event.beta, y: event.gamma };
    if (angle === 180) return { x: -event.gamma, y: -event.beta };
    return { x: event.gamma, y: event.beta };
  };

  const soften = (delta, dead, full) => {
    if (Math.abs(delta) <= dead) return 0;
    const shifted = delta - Math.sign(delta) * dead;
    return clamp(shifted / full, -1, 1);
  };

  const resetBaseline = () => {
    baseX = null;
    baseY = null;
    orientSamples = [];
  };

  const onOrientation = (event) => {
    if (event.gamma == null || event.beta == null) return;
    if (performance.now() < keyboardUntil) return;
    const axis = readAxis(event);
    if (baseX == null) {
      orientSamples.push(axis);
      if (orientSamples.length < 6) return;
      baseX = orientSamples.reduce((sum, sample) => sum + sample.x, 0) / orientSamples.length;
      baseY = orientSamples.reduce((sum, sample) => sum + sample.y, 0) / orientSamples.length;
      orientationOn = true;
      demoOn = false;
      if (orientFallback) window.clearTimeout(orientFallback);
      orientFallback = 0;
      target.x = 0;
      target.y = 0;
      keyView = 1;
      kick();
      return;
    }
    const nextX = soften(axis.x - baseX, ORIENT_DEAD, ORIENT_X);
    const nextY = soften(axis.y - baseY, ORIENT_DEAD, ORIENT_Y);
    if (Math.abs(nextX - target.x) < 0.012 && Math.abs(nextY - target.y) < 0.012) return;
    demoOn = false;
    pointerInside = false;
    target.x = nextX;
    target.y = nextY;
    keyView = nextX < -0.34 ? 0 : nextX > 0.34 ? 2 : 1;
    kick();
  };

  const attachOrientation = () => {
    if (orientationListening || !canOrient) return;
    orientationListening = true;
    window.addEventListener("deviceorientation", onOrientation);
    window.screen?.orientation?.addEventListener("change", resetBaseline);
    window.addEventListener("orientationchange", resetBaseline);
  };

  const onKeyDown = (event) => {
    if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
    event.preventDefault();
    demoOn = false;
    pointerInside = false;
    keyboardUntil = performance.now() + 4000;
    keyView = event.key === "ArrowRight" ? Math.min(2, keyView + 1) : Math.max(0, keyView - 1);
    target.x = keyView - 1;
    target.y = 0;
    kick();
  };

  const startDemo = () => {
    demoOn = true;
    demoStart = performance.now();
    kick();
  };

  const activate = () => {
    build();
    apply();
    card.classList.add("is-live");
    card.tabIndex = 0;
    card.setAttribute("role", "img");
    card.setAttribute(
      "aria-label",
      "Portrait of Cong Kim. Tilt the phone between a childhood photo, the portrait, and a street photo. Left and right arrow keys do the same."
    );
    adultImg.alt = "";
    adultImg.setAttribute("aria-hidden", "true");

    window.addEventListener("pointermove", onPointerMove, { passive: true });
    portrait.addEventListener("pointerdown", onPointerDown);
    portrait.addEventListener("pointerup", endTouch);
    portrait.addEventListener("pointercancel", endTouch);
    portrait.addEventListener("click", askOrientation);
    window.addEventListener("pointerup", endTouch);
    window.addEventListener("pointercancel", endTouch);
    card.addEventListener("keydown", onKeyDown);
    document.documentElement.addEventListener("pointerleave", () => {
      if (touching || orientationOn) return;
      pointerInside = false;
      target.x = 0;
      target.y = 0;
      keyView = 1;
      kick();
    });

    const resize = () => {
      build();
      apply();
    };
    if (window.ResizeObserver) new ResizeObserver(resize).observe(card);
    else window.addEventListener("resize", resize);

    const seen = new IntersectionObserver(
      (entries) => {
        if (!entries.some((entry) => entry.isIntersecting)) return;
        seen.disconnect();
        if (canOrient && !needsPermission) {
          attachOrientation();
          orientFallback = window.setTimeout(() => {
            if (!orientationOn) startDemo();
          }, 900);
          return;
        }
        startDemo();
      },
      { threshold: 0.85 }
    );
    seen.observe(portrait);
  };

  const boot = () => {
    const near = new IntersectionObserver(
      (entries) => {
        if (!entries.some((entry) => entry.isIntersecting)) return;
        near.disconnect();
        const leftSrc = card.getAttribute("data-left");
        const rightSrc = card.getAttribute("data-right");
        Promise.all([whenReady(adultImg), loadImage(leftSrc), loadImage(rightSrc)])
          .then(([, left, right]) => {
            if (motion.matches) return;
            leftImg = left;
            rightImg = right;
            activate();
          })
          .catch(() => {});
      },
      { rootMargin: "600px" }
    );
    near.observe(portrait);
  };

  motion.addEventListener("change", () => {
    if (!motion.matches) return;
    if (frame) cancelAnimationFrame(frame);
    frame = 0;
    demoOn = false;
    orientationOn = false;
    if (orientFallback) window.clearTimeout(orientFallback);
    window.removeEventListener("deviceorientation", onOrientation);
    card.classList.remove("is-live");
    card.removeAttribute("tabindex");
    card.removeAttribute("role");
    card.removeAttribute("aria-label");
    adultImg.alt = "Cong Kim";
    adultImg.removeAttribute("aria-hidden");
  });

  boot();
}
