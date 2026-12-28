// Password unlock lives on the case-study cover. Locked tiles open an
// inline field instead of sending the reader to a separate gate page.
(function () {
	var tiles = document.querySelectorAll(".bento__tile--locked");
	if (!tiles.length) return;

	var openTile = null;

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

	function unlockCase(pwd, tile) {
		var caseKey = tile.getAttribute("data-case-open");
		return lockedCase.unlock(caseKey, pwd).then(function (ok) {
			if (!ok) return false;
			closeGate(tile);
			parts(tile).open.focus({ preventScroll: true }); // where the reader comes back to when the case closes
			openCase(caseKey);
			return true;
		});
	}

	function submitGate(tile) {
		var ui = parts(tile);
		if (!ui.input || !ui.form || ui.form.classList.contains("is-busy")) return;

		var pwd = ui.input.value;
		if (!pwd) {
			ui.input.focus();
			return;
		}

		ui.form.classList.add("is-busy");
		clearWrong(tile);

		unlockCase(pwd, tile)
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
			if (event.detail > 1) return; // a double click would open and close it
			var caseKey = tile.getAttribute("data-case-open");
			if (tile.classList.contains("is-unlocking")) return closeGate(tile);
			if (!lockedCase.isUnlocked(caseKey)) return openGate(tile);
			lockedCase.restore(caseKey).then(function (ok) {
				if (ok) openCase(caseKey);
				else openGate(tile);
			}, function () { openGate(tile); });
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
