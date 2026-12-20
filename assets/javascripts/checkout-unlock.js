// Checkout case study link, encrypted with the case password (AES-GCM, PBKDF2-SHA256).
// Neither the password nor the link is stored in plain text. To change either,
// re-encrypt with the same parameters and replace CHECKOUT_LOCK.
(function () {
	var CHECKOUT_LOCK = {"salt":"Hx1m15df9sLRm6uaJuN1Tw==","iv":"BWcBbWVb8W71/dni","data":"xlu2cxT7cqSO9jDYqv9aMTg8mxuJYlf1iguaJJH3UxSjSywD8TGnHpmzOQaVrTtufjT4TUwDg7J9mXJjoZQAFh0sEh1pC4RpAppvrdAdyZ01sGHr8r7fx9LXybOAVHEfb6vOOSjZGOI0/aZfc65dP1BbKM0J0AW1nbIBAZ8DGqJ8sh4ku4EXjO6BaP1Zgk4L/3V7gfxZroG6zCFES2lGhKxiCvtZwIQJMxtgufzHYgH0rTD842vvMxI4oQC/Jhk7/dXQeNF1vjjXAxgj"};
	var ITERATIONS = 200000;

	function bytes(b64) {
		return Uint8Array.from(atob(b64), function (ch) {
			return ch.charCodeAt(0);
		});
	}

	// Resolves to the Figma URL when the password is right, or null when it is wrong.
	window.unlockCheckout = function (pwd) {
		if (!window.crypto || !window.crypto.subtle) {
			return Promise.reject(new Error("Web Crypto unavailable"));
		}
		var subtle = window.crypto.subtle;
		return subtle
			.importKey("raw", new TextEncoder().encode(pwd), "PBKDF2", false, ["deriveKey"])
			.then(function (base) {
				return subtle.deriveKey(
					{ name: "PBKDF2", salt: bytes(CHECKOUT_LOCK.salt), iterations: ITERATIONS, hash: "SHA-256" },
					base,
					{ name: "AES-GCM", length: 256 },
					false,
					["decrypt"]
				);
			})
			.then(function (key) {
				return subtle.decrypt({ name: "AES-GCM", iv: bytes(CHECKOUT_LOCK.iv) }, key, bytes(CHECKOUT_LOCK.data));
			})
			.then(
				function (plain) {
					return new TextDecoder().decode(plain);
				},
				function () {
					return null;
				}
			);
	};
})();
