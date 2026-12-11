// Password unlock lives on the case-study cover. Locked tiles open an
// inline field instead of sending the reader to a separate gate page.
(function () {
	var CHECKOUT_PASSWORD = "cong-protected";
	var CHECKOUT_HREF =
		"https://www.figma.com/deck/nUP4q8wSg9E6p8rTdChoQb/Cart---Checkout-Redesign?node-id=1-943&viewport=-103%2C-33%2C0.5&t=XJdYTz9g3Uoc32aB-1&scaling=min-zoom&content-scaling=fixed&page-id=0%3A1";
	var STORAGE_PREFIX = "case-gate:";

	var tiles = document.querySelectorAll(".bento__tile--locked[data-gate]");
	if (!tiles.length) return;

	var openTile = null;

	function sha256Hex(text) {
		if (window.crypto && window.crypto.subtle) {
			return window.crypto.subtle
				.digest("SHA-256", new TextEncoder().encode(text))
				.then(function (buffer) {
					return Array.prototype.map
						.call(new Uint8Array(buffer), function (byte) {
							return byte.toString(16).padStart(2, "0");
						})
						.join("");
				});
		}
		return Promise.reject(new Error("Web Crypto unavailable"));
	}

	function storageKey(caseKey) {
		return STORAGE_PREFIX + caseKey;
	}

	function isCaseUnlocked(caseKey) {
		if (!caseKey) return false;
		try {
			return sessionStorage.getItem(storageKey(caseKey)) === "1";
		} catch (e) {
			return false;
		}
	}

	function markCaseUnlocked(caseKey) {
		if (!caseKey) return;
		try {
			sessionStorage.setItem(storageKey(caseKey), "1");
		} catch (e) {}
	}

	function openCase(caseKey) {
		document.dispatchEvent(
			new CustomEvent("case-gate:open", { detail: { case: caseKey } })
		);
	}

	function parts(tile) {
		return {
			open: tile.querySelector(".bento__gate-open"),
			gate: tile.querySelector(".bento__gate"),
			form: tile.querySelector(".bento__gate-form"),
			input: tile.querySelector(".bento__gate-input"),
			error: tile.querySelector(".bento__gate-error"),
		};
	}

	function closeGate(tile) {
		if (!tile) return;
		var ui = parts(tile);
		tile.classList.remove("is-unlocking");
		if (ui.open) ui.open.setAttribute("aria-expanded", "false");
		if (ui.gate) ui.gate.hidden = true;
		if (ui.error) ui.error.hidden = true;
		if (ui.form) ui.form.classList.remove("is-busy", "is-wrong");
		if (ui.input) ui.input.value = "";
		if (openTile === tile) openTile = null;
	}

	function openGate(tile) {
		if (openTile && openTile !== tile) closeGate(openTile);
		var ui = parts(tile);
		if (!ui.gate || !ui.input || !ui.open) return;
		tile.classList.add("is-unlocking");
		ui.open.setAttribute("aria-expanded", "true");
		ui.gate.hidden = false;
		openTile = tile;
		window.requestAnimationFrame(function () {
			ui.input.focus();
		});
	}

	function setWrong(tile) {
		var ui = parts(tile);
		if (ui.error) ui.error.hidden = false;
		if (ui.form) ui.form.classList.add("is-wrong");
		if (ui.input) {
			ui.input.value = "";
			ui.input.focus();
		}
	}

	function clearWrong(tile) {
		var ui = parts(tile);
		if (ui.error) ui.error.hidden = true;
		if (ui.form) ui.form.classList.remove("is-wrong");
	}

	function unlockRedirect(pwd) {
		if (pwd === CHECKOUT_PASSWORD) {
			window.location.href = CHECKOUT_HREF;
			return Promise.resolve(true);
		}
		return Promise.resolve(false);
	}

	function verifyHash(pwd, file) {
		return sha256Hex(pwd).then(function (hash) {
			var url = "/" + hash + "/" + file;
			return fetch(url, { credentials: "same-origin" }).then(function (response) {
				return response.ok ? url : null;
			});
		});
	}

	function handOffPassword(pwd) {
		try {
			sessionStorage.setItem("case-gate-pass", pwd);
		} catch (e) {}
	}

	function unlockHash(pwd, file) {
		return verifyHash(pwd, file).then(function (url) {
			if (!url) return false;
			handOffPassword(pwd);
			window.location.href = url;
			return true;
		});
	}

	function unlockCase(pwd, tile) {
		var caseKey = tile.getAttribute("data-case-open");
		var file = tile.getAttribute("data-gate-file") || "ae.html";
		return verifyHash(pwd, file).then(function (url) {
			if (!url || !caseKey) return false;
			handOffPassword(pwd);
			markCaseUnlocked(caseKey);
			closeGate(tile);
			openCase(caseKey);
			return true;
		});
	}

	function submitGate(tile) {
		var kind = tile.getAttribute("data-gate");
		var ui = parts(tile);
		if (!ui.input || !ui.form || ui.form.classList.contains("is-busy")) return;

		var pwd = ui.input.value;
		if (!pwd) {
			ui.input.focus();
			return;
		}

		ui.form.classList.add("is-busy");
		clearWrong(tile);

		var attempt;
		if (kind === "checkout") {
			attempt = unlockRedirect(pwd);
		} else if (kind === "hash" && tile.getAttribute("data-case-open")) {
			attempt = unlockCase(pwd, tile);
		} else if (kind === "hash") {
			attempt = unlockHash(pwd, tile.getAttribute("data-gate-file") || "ae.html");
		} else {
			attempt = Promise.resolve(false);
		}

		attempt
			.then(function (ok) {
				ui.form.classList.remove("is-busy");
				if (!ok) setWrong(tile);
			})
			.catch(function () {
				ui.form.classList.remove("is-busy");
				setWrong(tile);
			});
	}

	tiles.forEach(function (tile) {
		var ui = parts(tile);
		if (!ui.open || !ui.form || !ui.input) return;

		ui.open.addEventListener("click", function (event) {
			event.preventDefault();
			event.stopPropagation();
			var caseKey = tile.getAttribute("data-case-open");
			if (caseKey && isCaseUnlocked(caseKey)) {
				closeGate(tile);
				openCase(caseKey);
				return;
			}
			if (tile.classList.contains("is-unlocking")) closeGate(tile);
			else openGate(tile);
		});

		ui.form.addEventListener("submit", function (event) {
			event.preventDefault();
			submitGate(tile);
		});

		ui.input.addEventListener("input", function () {
			clearWrong(tile);
		});

		ui.input.addEventListener("keydown", function (event) {
			if (event.key !== "Escape") return;
			event.preventDefault();
			closeGate(tile);
			ui.open.focus();
		});
	});

	document.addEventListener("keydown", function (event) {
		if (event.key !== "Escape" || !openTile) return;
		if (event.target.closest(".bento__gate")) return;
		var reopen = parts(openTile).open;
		closeGate(openTile);
		if (reopen) reopen.focus();
	});

	document.addEventListener("pointerdown", function (event) {
		if (!openTile) return;
		if (openTile.contains(event.target)) return;
		closeGate(openTile);
	});
})();
