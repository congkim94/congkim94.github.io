// Opens the locked case studies. Their text is not in the page: the build encrypts it with the case
// password (_plugins/locked_cases.rb), and it is fetched from /assets/locked/ when someone unlocks it.
// The password stays in the browser. What is kept for the visit is the key made from it.
(function () {
	var STORAGE_PREFIX = "case-gate:";
	var files = {};
	var keys = {};
	var filled = {};

	function bytes(b64) {
		return Uint8Array.from(atob(b64), function (ch) {
			return ch.charCodeAt(0);
		});
	}

	function load(name) {
		files[name] = files[name] || fetch("/assets/locked/" + name + ".json").then(function (response) {
			if (!response.ok) throw new Error("No such case: " + name);
			return response.json();
		}).catch(function (error) {
			delete files[name];
			throw error;
		});
		return files[name];
	}

	function keyOf(name) {
		if (keys[name]) return keys[name];
		try {
			return sessionStorage.getItem(STORAGE_PREFIX + name);
		} catch (e) {
			return null;
		}
	}

	function keep(name, key) {
		keys[name] = key;
		try {
			if (key) sessionStorage.setItem(STORAGE_PREFIX + name, key);
			else sessionStorage.removeItem(STORAGE_PREFIX + name);
		} catch (e) {}
	}

	function makeKey(password, file) {
		var subtle = window.crypto.subtle;
		return subtle
			.importKey("raw", new TextEncoder().encode(password), "PBKDF2", false, ["deriveBits"])
			.then(function (base) {
				return subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt: bytes(file.salt), iterations: file.iterations }, base, 256);
			})
			.then(function (bits) {
				return btoa(String.fromCharCode.apply(null, new Uint8Array(bits)));
			});
	}

	// Puts the case in its window with the right key. Resolves to false with any other.
	function fill(name, key, file) {
		return Promise.resolve()
			.then(function () {
				return window.crypto.subtle.importKey("raw", bytes(key), "AES-GCM", false, ["decrypt"]);
			})
			.then(function (made) {
				return window.crypto.subtle.decrypt({ name: "AES-GCM", iv: bytes(file.iv) }, made, bytes(file.data));
			})
			.then(function (plain) {
				var place = document.querySelector('[data-case-locked="' + name + '"]');
				// A fragment made this way runs the scripts of the case, too
				if (place) place.replaceWith(document.createRange().createContextualFragment(new TextDecoder().decode(plain)));
				filled[name] = true;
				return true;
			}, function () {
				return false;
			});
	}

	window.lockedCase = {
		isUnlocked: function (name) {
			return !!keyOf(name);
		},

		// With the password. Resolves to false when it is wrong.
		unlock: function (name, password) {
			return load(name).then(function (file) {
				return makeKey(password, file).then(function (key) {
					return fill(name, key, file).then(function (ok) {
						if (ok) keep(name, key);
						return ok;
					});
				});
			});
		},

		// Unlocked earlier in the visit. Resolves to false when that no longer holds, as after a new build.
		restore: function (name) {
			var key = keyOf(name);
			if (filled[name] || !key) return Promise.resolve(!!filled[name]);
			return load(name).then(function (file) {
				return fill(name, key, file).then(function (ok) {
					if (!ok) keep(name, null);
					return ok || !!filled[name];
				});
			});
		}
	};
})();
