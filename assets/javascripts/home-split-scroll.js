(function () {
	var work = document.querySelector(".home-split__work");
	var sheet = work && work.querySelector("#my-work");
	if (!work || !sheet) return;

	var wide = window.matchMedia("(min-width: 1001px)");
	var reduce = window.matchMedia("(prefers-reduced-motion: reduce)");

	// Positive pull is past the top. Offset is what the sheet is showing.
	var pull = 0;
	var offset = 0;
	var velocity = 0;
	var raf = 0;
	var idle = 0;
	var painted = "";
	var lastSample = 0;
	var glide = 0;

	// A loose stretch, then a glide home. Bounce stays small.
	var STIFFNESS = 130;
	var DAMPING = 20;

	function limitPx() {
		return Math.max(140, work.clientHeight * 0.3);
	}

	function maxScroll() {
		return Math.max(0, work.scrollHeight - work.clientHeight);
	}

	function resisted(amount) {
		var limit = limitPx();
		var distance = Math.abs(amount);
		if (!distance) return 0;
		return (amount / distance) * (limit * distance) / (limit + distance);
	}

	function pullFrom(visual) {
		var limit = limitPx();
		var distance = Math.min(Math.abs(visual), limit * 0.9);
		if (distance < 0.5) return 0;
		return (visual < 0 ? -1 : 1) * (distance * limit) / (limit - distance);
	}

	function paint() {
		var next = offset ? "translate3d(0, " + offset.toFixed(2) + "px, 0)" : "";
		if (next === painted) return;
		sheet.style.transform = next;
		painted = next;
	}

	function noteGlide(nextOffset) {
		var now = performance.now();
		var dt = (now - lastSample) / 1000;
		if (dt > 0 && dt < 0.08) {
			glide = glide * 0.45 + ((nextOffset - offset) / dt) * 0.55;
		}
		lastSample = now;
	}

	function stopReturn() {
		if (raf) cancelAnimationFrame(raf);
		raf = 0;
	}

	function glideHome() {
		stopReturn();
		pull = 0;
		if (!offset || reduce.matches) {
			offset = 0;
			velocity = 0;
			glide = 0;
			paint();
			return;
		}
		velocity = glide * 0.45;
		glide = 0;
		var last = performance.now();
		function frame(now) {
			var dt = Math.min(0.034, (now - last) / 1000);
			last = now;
			velocity += (-STIFFNESS * offset - DAMPING * velocity) * dt;
			offset += velocity * dt;
			if (Math.abs(offset) < 0.4 && Math.abs(velocity) < 12) {
				offset = 0;
				velocity = 0;
				paint();
				raf = 0;
				return;
			}
			paint();
			raf = requestAnimationFrame(frame);
		}
		raf = requestAnimationFrame(frame);
	}

	function armReturn() {
		window.clearTimeout(idle);
		idle = window.setTimeout(glideHome, 90);
	}

	function clampTop(value) {
		return Math.min(maxScroll(), Math.max(0, value));
	}

	function move(delta) {
		var max = maxScroll();

		if (reduce.matches) {
			pull = 0;
			offset = 0;
			velocity = 0;
			glide = 0;
			work.scrollTop = clampTop(work.scrollTop + delta);
			paint();
			return;
		}

		if (offset !== 0 && pull === 0) pull = pullFrom(offset);

		if (pull !== 0) {
			var toward = (offset > 0 && delta > 0) || (offset < 0 && delta < 0);
			if (toward) {
				var nextVisual = offset - delta;
				var crossed = (offset > 0 && nextVisual <= 0) || (offset < 0 && nextVisual >= 0);
				if (crossed) {
					work.scrollTop = clampTop(work.scrollTop - nextVisual);
					noteGlide(0);
					pull = 0;
					offset = 0;
					velocity = 0;
				} else {
					noteGlide(nextVisual);
					offset = nextVisual;
					pull = pullFrom(offset);
					velocity = 0;
				}
			} else {
				var nextPull = pull - delta;
				var grown = resisted(nextPull);
				noteGlide(grown);
				pull = nextPull;
				offset = grown;
				velocity = 0;
			}
			paint();
			return;
		}

		var next = work.scrollTop + delta;
		if (next < 0) {
			work.scrollTop = 0;
			pull = -next;
			var down = resisted(pull);
			noteGlide(down);
			offset = down;
		} else if (next > max) {
			work.scrollTop = max;
			pull = max - next;
			var up = resisted(pull);
			noteGlide(up);
			offset = up;
		} else {
			noteGlide(0);
			work.scrollTop = next;
			offset = 0;
			glide = 0;
		}
		velocity = 0;
		paint();
	}

	reduce.addEventListener("change", function () {
		if (!reduce.matches) return;
		stopReturn();
		window.clearTimeout(idle);
		pull = 0;
		offset = 0;
		velocity = 0;
		glide = 0;
		paint();
	});

	window.addEventListener("wheel", function (event) {
		if (!wide.matches) return;
		if (document.documentElement.classList.contains("is-case-open")) return;
		if (event.target.closest && event.target.closest("[data-case-window]")) return;
		if (event.ctrlKey) return;

		var onWork = event.target.closest && event.target.closest(".home-split__work");
		var onPanel = event.target.closest && event.target.closest(".home-split__panel");
		if (!onWork && !onPanel) return;

		var delta = event.deltaY;
		if (event.deltaMode === 1) delta *= 16;
		else if (event.deltaMode === 2) delta *= work.clientHeight;
		if (!delta) return;

		event.preventDefault();
		stopReturn();
		move(delta);
		if (offset !== 0) armReturn();
	}, { passive: false });
})();
