// Time-of-day themes for the oval homepage. Noon is the original daytime
// palette. Each theme holds, and the slider blends it into the next one as
// the thumb crosses the boundary.
//
// The weather where the visitor is can change them too. Snow and rain each have their own
// six themes. To see one whatever the weather, add ?weather=snow, rain or clear to the address.
// The season is noted as well, for the tree on the home page: ?season=winter or green.
(function () {
	// The page and the cards take the hue of the left panel at each time: rose peach at
	// sunrise, apricot at sunset, violet at dusk, indigo at night. The panel stays the
	// strongest color, and the cards are close to its lit surface.
	var STOPS = [
		stop(0.5, "evening", "Evening", {
			page: "#12141c",
			sky: "#0e1016",
			ink: "#eceae4",
			muted: "#a8a296",
			clock: "#a8a296",
			tile: "#e7e3dc",
			onTile: "#2c2824",
			onTileMuted: "#5c564e",
			paper: "#121a2e",
			paperB: "#243656",
			warmth: "#5c84b0",
			paperD: "#101826",
			highlight: "#b9cce4",
		}),
		stop(3.5, "evening", "Evening", {
			page: "#12141c",
			sky: "#0e1016",
			ink: "#eceae4",
			muted: "#a8a296",
			clock: "#a8a296",
			tile: "#e7e3dc",
			onTile: "#2c2824",
			onTileMuted: "#5c564e",
			paper: "#121a2e",
			paperB: "#243656",
			warmth: "#5c84b0",
			paperD: "#101826",
			highlight: "#b9cce4",
		}),
		// Dawn pairs with the blue-hour grass grade: cool skylight, silver
		// teal field. Glow stays mid-dark so light header ink stays legible.
		stop(5.2, "dawn", "Dawn", {
			page: "#163040",
			sky: "#0f2432",
			ink: "#e8f0f4",
			muted: "#9bb0bc",
			clock: "#b7c8d2",
			tile: "#2f4a5a",
			onTile: "#f3f7f9",
			onTileMuted: "#d5e0e6",
			paper: "#2a4a5c",
			paperB: "#3d6274",
			warmth: "#5a6e72",
			paperD: "#1e3a4a",
			highlight: "#4a7084",
		}),
		// Sunrise pairs with honey-lit grass + cool shade: warm ivory air,
		// peach/amber glow — not lavender, which fought the greens.
		stop(5, "sunrise", "Early morning", {
			page: "#faf2ec",
			sky: "#e7d2b6",
			ink: "#2a221c",
			muted: "#725a4c",
			clock: "#8a6840",
			tile: "#f1dccd",
			onTile: "#2a221c",
			onTileMuted: "#725a4c",
			paper: "#f3d7b0",
			paperB: "#efc296",
			warmth: "#f08a4a",
			paperD: "#e6b484",
			highlight: "#ffd078",
		}),
		stop(7.5, "sunrise", "Early morning", {
			page: "#faf2ec",
			sky: "#e7d2b6",
			ink: "#2a221c",
			muted: "#725a4c",
			clock: "#8a6840",
			tile: "#f1dccd",
			onTile: "#2a221c",
			onTileMuted: "#725a4c",
			paper: "#f3d7b0",
			paperB: "#efc296",
			warmth: "#f08a4a",
			paperD: "#e6b484",
			highlight: "#ffd078",
		}),
		stop(10, "noon", "Noon", {
			page: "#fcfcfc",
			sky: "#fcfcfc",
			ink: "#272727",
			muted: "#707070",
			clock: "#8f6e3a",
			tile: "#f0eeeb",
			onTile: "#272727",
			onTileMuted: "#6b6b6b",
			paper: "#e6f5ef",
			paperB: "#e6f5ef",
			warmth: "#ffa861",
			paperD: "#e6f5ef",
			highlight: "#ffdb4d",
		}),
		stop(14.5, "noon", "Noon", {
			page: "#fcfcfc",
			sky: "#fcfcfc",
			ink: "#272727",
			muted: "#707070",
			clock: "#8f6e3a",
			tile: "#f0eeeb",
			onTile: "#272727",
			onTileMuted: "#6b6b6b",
			paper: "#e6f5ef",
			paperB: "#e6f5ef",
			warmth: "#ffa861",
			paperD: "#e6f5ef",
			highlight: "#ffdb4d",
		}),
		stop(16.5, "sunset", "Late afternoon", {
			page: "#fff1e3",
			sky: "#f3c3a0",
			ink: "#2c2118",
			muted: "#6b5142",
			clock: "#8c6431",
			tile: "#f5d9c0",
			onTile: "#2c2118",
			onTileMuted: "#6b5142",
			paper: "#fce5d0",
			paperB: "#fad3b5",
			warmth: "#f7854d",
			paperD: "#f9c6a2",
			highlight: "#fabc54",
		}),
		stop(18.5, "sunset", "Late afternoon", {
			page: "#fff1e3",
			sky: "#f3c3a0",
			ink: "#2c2118",
			muted: "#6b5142",
			clock: "#8c6431",
			tile: "#f5d9c0",
			onTile: "#2c2118",
			onTileMuted: "#6b5142",
			paper: "#fce5d0",
			paperB: "#fad3b5",
			warmth: "#f7854d",
			paperD: "#f9c6a2",
			highlight: "#fabc54",
		}),
		// Dusk is the afterglow: the sun is down, the sky is still rose over
		// violet. Mid-dark, so light header ink stays legible on the glow.
		stop(19.5, "dusk", "Dusk", {
			page: "#2c2331",
			sky: "#211a29",
			ink: "#f8eff3",
			muted: "#cbb8c6",
			clock: "#dcc0cb",
			tile: "#45354a",
			onTile: "#fbf4f7",
			onTileMuted: "#ddd0dc",
			paper: "#4b3552",
			paperB: "#8a5f78",
			warmth: "#b8706f",
			paperD: "#392a47",
			highlight: "#8a5476",
		}),
		stop(20.25, "evening", "Evening", {
			page: "#161721",
			sky: "#12131a",
			ink: "#f4f6f8",
			muted: "#b6bec8",
			clock: "#b6bec8",
			tile: "#32354a",
			onTile: "#f4f6f8",
			onTileMuted: "#d5dbe3",
			paper: "#1a2744",
			paperB: "#d7e6f6",
			warmth: "#7aa4d0",
			paperD: "#152033",
			highlight: "#34507a",
		}),
		stop(23, "evening", "Evening", {
			page: "#161721",
			sky: "#12131a",
			ink: "#f4f6f8",
			muted: "#b6bec8",
			clock: "#b6bec8",
			tile: "#32354a",
			onTile: "#f4f6f8",
			onTileMuted: "#d5dbe3",
			paper: "#1a2744",
			paperB: "#d7e6f6",
			warmth: "#7aa4d0",
			paperD: "#152033",
			highlight: "#34507a",
		}),
	];

	var COLOR_KEYS = ["page", "sky", "ink", "muted", "clock", "tile", "onTile", "onTileMuted", "paper", "paperB", "warmth", "paperD", "highlight"];

	var PALETTE = {};
	STOPS.forEach(function (item) {
		if (item.h >= 5) PALETTE[item.theme] = item.colors;
	});

	// The same hours under snow cloud. The sun is spread over the whole sky, so there is no
	// gold in it: morning is pearl with a trace of rose, midday a cool white, late afternoon a
	// dim blue gray, and dusk turns blue early. A snowy night is brighter than a clear
	// one, because cloud and ground both hand the light back.
	var SNOW = {
		dawn: {
			page: "#1b2733",
			sky: "#14202b",
			ink: "#eaf0f5",
			muted: "#a3b1be",
			clock: "#bccad6",
			tile: "#36475a",
			onTile: "#f3f7fa",
			onTileMuted: "#d3dde6",
			paper: "#2f4152",
			paperB: "#4a5f73",
			warmth: "#66798a",
			paperD: "#24333f",
			highlight: "#5b7389",
		},
		sunrise: {
			page: "#f6f4f6",
			sky: "#dfdae1",
			ink: "#26252b",
			muted: "#666270",
			clock: "#6b6076",
			tile: "#e7e3e9",
			onTile: "#26252b",
			onTileMuted: "#605c69",
			paper: "#e6e0e8",
			paperB: "#d9d3df",
			warmth: "#e3cdd2",
			paperD: "#cfcad8",
			highlight: "#f0e4e6",
		},
		noon: {
			page: "#f9fbfc",
			sky: "#f9fbfc",
			ink: "#23282d",
			muted: "#66707a",
			clock: "#566a7d",
			tile: "#e8edf1",
			onTile: "#23282d",
			onTileMuted: "#59636d",
			paper: "#e4ebf1",
			paperB: "#d6e0e9",
			warmth: "#c3d1de",
			paperD: "#ccd8e2",
			highlight: "#f1f6fa",
		},
		sunset: {
			page: "#ebeef2",
			sky: "#cdd3dc",
			ink: "#24272d",
			muted: "#5b636e",
			clock: "#586374",
			tile: "#d9dee5",
			onTile: "#24272d",
			onTileMuted: "#525a65",
			paper: "#d5dbe3",
			paperB: "#c4ccd8",
			warmth: "#d8c6cd",
			paperD: "#b5bfcc",
			highlight: "#e5e6ec",
		},
		dusk: {
			page: "#222938",
			sky: "#1b1f2e",
			ink: "#f1f3f9",
			muted: "#b6bccd",
			clock: "#c3cade",
			tile: "#3b455a",
			onTile: "#f5f7fb",
			onTileMuted: "#d5dae7",
			paper: "#3a4159",
			paperB: "#5f6884",
			warmth: "#7f7f99",
			paperD: "#2e3449",
			highlight: "#6d7696",
		},
		evening: {
			page: "#1a1e27",
			sky: "#151820",
			ink: "#f3f5f8",
			muted: "#b3bbc6",
			clock: "#b8c1cd",
			tile: "#373e4d",
			onTile: "#f3f5f8",
			onTileMuted: "#d2d8e0",
			paper: "#2a3140",
			paperB: "#8d99ab",
			warmth: "#77869a",
			paperD: "#212733",
			highlight: "#4e5b70",
		},
	};

	// And under rain cloud. It is thicker than snow cloud and hands nothing back from the
	// ground, so every hour is darker and nearly gray, with a little of the green of wet
	// leaves by day. All that is left of sunrise and sunset is a trace of warmth.
	var RAIN = {
		dawn: {
			page: "#1c2528",
			sky: "#151d20",
			ink: "#e9eff0",
			muted: "#a3afb2",
			clock: "#b9c5c8",
			tile: "#384448",
			onTile: "#f2f6f6",
			onTileMuted: "#cfd9da",
			paper: "#2f3b3f",
			paperB: "#495a5d",
			warmth: "#66777a",
			paperD: "#232d30",
			highlight: "#5a6d70",
		},
		sunrise: {
			page: "#ecece8",
			sky: "#d3d4ce",
			ink: "#252725",
			muted: "#555853",
			clock: "#4a4d44",
			tile: "#dcddd7",
			onTile: "#252725",
			onTileMuted: "#555853",
			paper: "#d9dad4",
			paperB: "#cbcdc6",
			warmth: "#d6cfc4",
			paperD: "#bcbfb7",
			highlight: "#e6e4dc",
		},
		noon: {
			page: "#edf0ee",
			sky: "#edf0ee",
			ink: "#222725",
			muted: "#5c6662",
			clock: "#42544d",
			tile: "#dbe0dd",
			onTile: "#222725",
			onTileMuted: "#515b57",
			paper: "#d8dedb",
			paperB: "#c8d0cc",
			warmth: "#bcc7c0",
			paperD: "#b9c3be",
			highlight: "#e6ebe8",
		},
		sunset: {
			page: "#dfe1dc",
			sky: "#c2c6bf",
			ink: "#232522",
			muted: "#4c514a",
			clock: "#53594f",
			tile: "#ced1ca",
			onTile: "#232522",
			onTileMuted: "#4a4f48",
			paper: "#c9ccc5",
			paperB: "#b7bbb3",
			warmth: "#c5bdb0",
			paperD: "#a8ada4",
			highlight: "#d8dad2",
		},
		dusk: {
			page: "#22282b",
			sky: "#1b2023",
			ink: "#f0f3f3",
			muted: "#b3bbbd",
			clock: "#c2cbcc",
			tile: "#3b4447",
			onTile: "#f4f7f7",
			onTileMuted: "#d3dada",
			paper: "#394245",
			paperB: "#5b676a",
			warmth: "#77807c",
			paperD: "#2c3437",
			highlight: "#69767a",
		},
		evening: {
			page: "#181c1d",
			sky: "#131617",
			ink: "#f1f4f3",
			muted: "#afb7b5",
			clock: "#b6bfbc",
			tile: "#353c3c",
			onTile: "#f1f4f3",
			onTileMuted: "#cfd6d4",
			paper: "#272d2e",
			paperB: "#87928f",
			warmth: "#737f7b",
			paperD: "#1f2425",
			highlight: "#4b5654",
		},
	};
	var WEATHERS = { snow: SNOW, rain: RAIN };

	// "clear", "rain" or "snow". Clear is also the answer when the weather is not known.
	var weather = "clear";
	var ASK_MS = 15 * 60 * 1000; // from one look at the weather to the next
	var KEEP_MS = 60 * 60 * 1000; // how long an answer is good enough to open a page with
	var known = null; // where the visitor really is. A city standing in for them has its own weather.
	var asked = 0; // when the weather was last looked up

	function paletteFor(theme) {
		return (WEATHERS[weather] || PALETTE)[theme];
	}

	// The orb on the password page is a photograph at midday, in midday's own colors.
	function stillFor(theme) {
		return theme === "noon" && !WEATHERS[weather] ? 1 : 0;
	}

	try {
		sessionStorage.removeItem("oval-day-minutes");
	} catch (error) {}

	var minutes = nowMinutes();
	var followingClock = true;

	// A previewed time lasts while the page is in use. Left alone this long, the page
	// goes back to the real time.
	var IDLE_MS = 10 * 60 * 1000;
	var lastUsed = Date.now();

	function stop(hour, theme, label, colors) {
		return { h: hour, theme: theme, label: label, colors: colors };
	}

	function nowMinutes() {
		var now = new Date();
		return now.getHours() * 60 + now.getMinutes();
	}

	function wrap(value) {
		return ((value % 1440) + 1440) % 1440;
	}

	function smootherstep(t) {
		var x = Math.min(1, Math.max(0, t));
		return x * x * x * (x * (x * 6 - 15) + 10);
	}

	// The clock picks a whole theme. 7:40 is one theme, not a color invented
	// between two neighbors. When we know where the visitor is, those bands
	// follow today's sunrise and sunset instead of fixed hours.
	var solar = null;
	var place = null;
	var solarDay = "";

	// A city for each common time zone. On a first visit it stands in for the visitor's
	// location, so the first color painted is already close to their own sunset.
	var ZONE_CITIES = {
		"America/New_York": [40.7, -74],
		"America/Detroit": [42.3, -83],
		"America/Toronto": [43.7, -79.4],
		"America/Chicago": [41.9, -87.6],
		"America/Denver": [39.7, -105],
		"America/Phoenix": [33.4, -112.1],
		"America/Los_Angeles": [34.1, -118.2],
		"America/Vancouver": [49.3, -123.1],
		"America/Anchorage": [61.2, -149.9],
		"Pacific/Honolulu": [21.3, -157.9],
		"America/Halifax": [44.6, -63.6],
		"America/Mexico_City": [19.4, -99.1],
		"America/Bogota": [4.7, -74.1],
		"America/Lima": [-12, -77],
		"America/Sao_Paulo": [-23.6, -46.6],
		"America/Argentina/Buenos_Aires": [-34.6, -58.4],
		"America/Santiago": [-33.4, -70.7],
		"Europe/London": [51.5, -0.1],
		"Europe/Dublin": [53.3, -6.3],
		"Europe/Lisbon": [38.7, -9.1],
		"Europe/Madrid": [40.4, -3.7],
		"Europe/Paris": [48.9, 2.4],
		"Europe/Brussels": [50.9, 4.4],
		"Europe/Amsterdam": [52.4, 4.9],
		"Europe/Berlin": [52.5, 13.4],
		"Europe/Zurich": [47.4, 8.5],
		"Europe/Rome": [41.9, 12.5],
		"Europe/Vienna": [48.2, 16.4],
		"Europe/Prague": [50.1, 14.4],
		"Europe/Copenhagen": [55.7, 12.6],
		"Europe/Stockholm": [59.3, 18.1],
		"Europe/Oslo": [59.9, 10.8],
		"Europe/Helsinki": [60.2, 24.9],
		"Europe/Warsaw": [52.2, 21],
		"Europe/Athens": [38, 23.7],
		"Europe/Istanbul": [41, 29],
		"Europe/Kiev": [50.5, 30.5],
		"Europe/Kyiv": [50.5, 30.5],
		"Europe/Moscow": [55.8, 37.6],
		"Africa/Cairo": [30, 31.2],
		"Africa/Lagos": [6.5, 3.4],
		"Africa/Nairobi": [-1.3, 36.8],
		"Africa/Johannesburg": [-26.2, 28],
		"Asia/Jerusalem": [31.8, 35.2],
		"Asia/Dubai": [25.2, 55.3],
		"Asia/Karachi": [24.9, 67],
		"Asia/Kolkata": [22.6, 77.2],
		"Asia/Calcutta": [22.6, 77.2],
		"Asia/Dhaka": [23.8, 90.4],
		"Asia/Bangkok": [13.8, 100.5],
		"Asia/Ho_Chi_Minh": [10.8, 106.7],
		"Asia/Saigon": [10.8, 106.7],
		"Asia/Jakarta": [-6.2, 106.8],
		"Asia/Singapore": [1.4, 103.8],
		"Asia/Manila": [14.6, 121],
		"Asia/Hong_Kong": [22.3, 114.2],
		"Asia/Shanghai": [31.2, 121.5],
		"Asia/Taipei": [25, 121.6],
		"Asia/Seoul": [37.6, 127],
		"Asia/Tokyo": [35.7, 139.7],
		"Australia/Perth": [-32, 115.9],
		"Australia/Brisbane": [-27.5, 153],
		"Australia/Sydney": [-33.9, 151.2],
		"Australia/Melbourne": [-37.8, 145],
		"Pacific/Auckland": [-36.8, 174.8],
	};

	// A tab can stay open past midnight, or cross a time zone. Returns true when the
	// sun times were worked out again.
	function refreshSun() {
		if (!place) return false;
		var now = new Date();
		var key = now.toDateString() + now.getTimezoneOffset();
		if (key === solarDay) return false;
		solarDay = key;
		solar = sunTimes(now, place.lat, place.lon);
		paintTrack();
		return true;
	}

	function sample(totalMinutes) {
		var named = nameFor(wrap(totalMinutes));
		return themeResult(totalMinutes, named, paletteFor(named.theme), stillFor(named.theme));
	}

	function themeResult(totalMinutes, named, colors, still) {
		return {
			minutes: totalMinutes,
			theme: named.theme,
			label: named.label,
			weather: weather,
			colors: colors,
			still: String(still),
		};
	}

	function isLightDark(from, to) {
		return Math.abs(hexToLab(from.page)[0] - hexToLab(to.page)[0]) > 0.35;
	}

	// Whole themes, in the order the sky actually changes.
	function nameFor(totalMinutes) {
		if (solar) return nameForSun(totalMinutes);
		return nameForClock(totalMinutes / 60);
	}

	function nameForClock(hour) {
		if (hour >= 5 && hour < 6.5) return { theme: "dawn", label: "Dawn" };
		if (hour >= 6.5 && hour < 8) return { theme: "sunrise", label: "Sunrise" };
		if (hour >= 8 && hour < 16) return { theme: "noon", label: "Day" };
		if (hour >= 16 && hour < 19.5) return { theme: "sunset", label: "Sunset" };
		if (hour >= 19.5 && hour < 20.25) return { theme: "dusk", label: "Dusk" };
		return { theme: "evening", label: "Evening" };
	}

	function sunBounds() {
		var rise = solar.sunrise;
		var set = solar.sunset;
		var sunriseEnd = rise + 90;
		var sunsetStart = set - 210;
		if (sunriseEnd >= sunsetStart) {
			var span = Math.max(set - rise, 1);
			sunriseEnd = rise + span * 0.25;
			sunsetStart = set - span * 0.35;
		}
		// Dusk is 45 minutes, or less where the night is too short to hold it.
		var night = 1440 - wrap(set - rise);
		var dusk = Math.min(45, Math.max(0, (night - 90) / 2));
		return {
			dawn: rise - 90,
			sunrise: rise,
			noon: sunriseEnd,
			sunset: sunsetStart,
			dusk: set,
			evening: set + dusk
		};
	}

	function nameForSun(totalMinutes) {
		var bounds = sunBounds();
		var minute = wrap(totalMinutes);
		if (inSunRange(minute, bounds.dawn, bounds.sunrise)) return { theme: "dawn", label: "Dawn" };
		if (inSunRange(minute, bounds.sunrise, bounds.noon)) return { theme: "sunrise", label: "Sunrise" };
		if (inSunRange(minute, bounds.sunset, bounds.dusk)) return { theme: "sunset", label: "Sunset" };
		if (inSunRange(minute, bounds.dusk, bounds.evening)) return { theme: "dusk", label: "Dusk" };
		if (inSunRange(minute, bounds.noon, bounds.sunset)) return { theme: "noon", label: "Day" };
		return { theme: "evening", label: "Evening" };
	}

	function inSunRange(value, start, end) {
		start = wrap(start);
		end = wrap(end);
		if (start <= end) return value >= start && value < end;
		return value >= start || value < end;
	}

	// Each theme color sits at the middle of its hours, and the track blends
	// from one into the next. Evening wraps midnight, so it anchors both ends.
	function paintTrack() {
		var input = document.getElementById("day-range");
		if (!input) return;
		var cuts;
		if (!solar) {
			cuts = [
				{ at: 0, theme: "evening" },
				{ at: 300, theme: "dawn" },
				{ at: 390, theme: "sunrise" },
				{ at: 480, theme: "noon" },
				{ at: 960, theme: "sunset" },
				{ at: 1170, theme: "dusk" },
				{ at: 1215, theme: "evening" }
			];
		} else {
			var bounds = sunBounds();
			cuts = [
				{ at: wrap(bounds.dawn), theme: "dawn" },
				{ at: wrap(bounds.sunrise), theme: "sunrise" },
				{ at: wrap(bounds.noon), theme: "noon" },
				{ at: wrap(bounds.sunset), theme: "sunset" },
				{ at: wrap(bounds.dusk), theme: "dusk" },
				{ at: wrap(bounds.evening), theme: "evening" }
			].sort(function (a, b) { return a.at - b.at; });
			if (cuts[0].at > 0) cuts.unshift({ at: 0, theme: cuts[cuts.length - 1].theme });
		}
		var segments = [];
		for (var i = 0; i < cuts.length; i++) {
			var start = cuts[i].at;
			var end = i + 1 < cuts.length ? cuts[i + 1].at : 1440;
			if (end <= start) continue;
			segments.push({
				start: start,
				end: end,
				theme: cuts[i].theme,
				color: paletteFor(cuts[i].theme).page
			});
		}
		var stops = [segments[0].color + " 0%"];
		for (var j = 0; j < segments.length; j++) {
			var seg = segments[j];
			var wraps = j === 0 || (j === segments.length - 1 && seg.theme === segments[0].theme);
			if (wraps) continue;
			var mid = (seg.start + seg.end) / 2 / 1440 * 100;
			stops.push(seg.color + " " + mid.toFixed(3) + "%");
		}
		stops.push(segments[0].color + " 100%");
		var gradient = "linear-gradient(90deg, " + stops.join(", ") + ")";
		input.style.setProperty("--day-track", gradient);
		var bar = input.closest(".day-scrub__track");
		if (bar) bar.style.setProperty("--day-track", gradient);
	}

	// Local sunrise and sunset for a latitude and longitude. Returns null
	// where the sun does not rise or set.
	function sunTimes(date, lat, lon) {
		var rad = Math.PI / 180;
		var yearStart = new Date(date.getFullYear(), 0, 0);
		var day = Math.floor((date - yearStart) / 86400000);
		var lngHour = lon / 15;
		function clock(isSunrise) {
			var t = day + ((isSunrise ? 6 : 18) - lngHour) / 24;
			var mean = 0.9856 * t - 3.289;
			var sunLong = mean + 1.916 * Math.sin(mean * rad) + 0.020 * Math.sin(2 * mean * rad) + 282.634;
			sunLong = (sunLong % 360 + 360) % 360;
			var rightAsc = Math.atan(0.91764 * Math.tan(sunLong * rad)) / rad;
			rightAsc = (rightAsc % 360 + 360) % 360;
			var quadrant = Math.floor(sunLong / 90) * 90 - Math.floor(rightAsc / 90) * 90;
			rightAsc = (rightAsc + quadrant) / 15;
			var sinDec = 0.39782 * Math.sin(sunLong * rad);
			var cosDec = Math.cos(Math.asin(sinDec));
			var cosHour = (Math.cos(90.833 * rad) - sinDec * Math.sin(lat * rad)) / (cosDec * Math.cos(lat * rad));
			if (cosHour > 1 || cosHour < -1) return null;
			var hourAngle = (isSunrise ? 360 - Math.acos(cosHour) / rad : Math.acos(cosHour) / rad) / 15;
			var universal = hourAngle + rightAsc - 0.06571 * t - 6.622 - lngHour;
			universal = (universal % 24 + 24) % 24;
			var local = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) + universal * 3600000);
			return local.getHours() * 60 + local.getMinutes();
		}
		var sunrise = clock(true);
		var sunset = clock(false);
		if (sunrise == null || sunset == null || sunrise === sunset) return null;
		return { sunrise: sunrise, sunset: sunset };
	}

	function paint(theme) {
		var root = document.documentElement;
		var colors = theme.colors;
		root.style.setProperty("--day-page", colors.page);
		root.style.backgroundColor = colors.page;
		if (document.body) document.body.style.backgroundColor = colors.page;
		root.style.setProperty("--day-sky", colors.sky);
		root.style.setProperty("--day-ink", colors.ink);
		root.style.setProperty("--day-muted", colors.muted);
		root.style.setProperty("--day-clock", colors.clock);
		root.style.setProperty("--day-tile", colors.tile);
		root.style.setProperty("--day-on-tile", colors.onTile);
		root.style.setProperty("--day-on-tile-muted", colors.onTileMuted);
		root.style.setProperty("--day-paper", colors.paper);
		root.style.setProperty("--day-paper-b", colors.paperB);
		root.style.setProperty("--day-warmth", colors.warmth);
		root.style.setProperty("--day-paper-d", colors.paperD);
		root.style.setProperty("--day-highlight", colors.highlight);
		root.style.setProperty("--day-still", theme.still);
		root.dataset.timeOfDay = theme.theme;
		root.dataset.weather = theme.weather;
		root.dataset.season = seasonNow();
		root.style.colorScheme = hexToLab(colors.page)[0] < 0.45 ? "dark" : "light";

		var detail = {
			paper: colors.paper,
			paperB: colors.paperB,
			warmth: colors.warmth,
			paperD: colors.paperD,
			highlight: colors.highlight,
		};
		window.__ovalDayTheme = detail;
		window.dispatchEvent(new CustomEvent("oval-day-theme", { detail: detail }));
	}

	function formatClock(totalMinutes) {
		var value = wrap(totalMinutes);
		var hour = Math.floor(value / 60);
		var minute = value % 60;
		return String(hour).padStart(2, "0") + ":" + String(minute).padStart(2, "0");
	}

	function syncControls(theme) {
		var clock = document.getElementById("day-clock");
		var input = document.getElementById("day-range");
		var text = theme.label + ", " + formatClock(theme.minutes);
		if (clock) {
			var label = formatClock(theme.minutes);
			var time = clock.querySelector(".day-scrub__time");
			if (time) time.textContent = label;
			else clock.textContent = label;
			clock.setAttribute("aria-label", "Return to the current time, now showing " + label);
		}
		if (input) {
			var next = String(wrap(theme.minutes));
			if (input.value !== next) input.value = next;
			input.setAttribute("aria-valuetext", text);
		}
		syncNowMark();
	}

	// The thumb is the time being previewed. Once it leaves the real time,
	// a tick marks that minute so it can be clicked back.
	function syncNowMark() {
		var mark = document.querySelector(".day-scrub__now");
		var input = document.getElementById("day-range");
		if (!mark || !input) return;
		var now = nowMinutes();
		var width = input.getBoundingClientRect().width;
		mark.style.setProperty("--now", String(now / 1439));
		mark.setAttribute("aria-label", "Current time, " + formatClock(now) + ". Return to the current time.");
		if (width < 1) {
			mark.hidden = true;
			return;
		}
		var minuteDelta = Math.abs(wrap(minutes) - now);
		minuteDelta = Math.min(minuteDelta, 1440 - minuteDelta);
		var deltaPx = minuteDelta / 1439 * Math.max(width - 14, 1);
		mark.hidden = deltaPx < 15;
	}

	var shown = null;
	var shownTheme = null;
	var shownWeather = null;
	var shownPalette = null; // the last whole theme on screen, not a mix of two
	var shownStill = 0;
	var shownSun = null;
	var fadeTarget = null;
	var anim = 0;
	var tween = 0;

	function sunFor(name) {
		return name === "sunrise" || name === "noon" || name === "sunset" ? 1 : 0;
	}

	// One icon, not two stacked drawings. `amount` is 1 for the sun and 0 for
	// the moon, already eased by the theme fade, so a reversed scrub continues
	// from the shape on screen. The bite is a circle in the mask; it sits
	// clear of the disc when the sun is out and slides in to leave the crescent.
	var SUN_BODY = { x: 8, y: 8, r: 3.05 };
	var MOON_BODY = { x: 9.216, y: 7.999, r: 6.55 };
	var MOON_BITE = { x: 11.95, y: 6.625, r: 5.791 };
	// Clear of the ray tips. It travels in from the upper right to carve the crescent.
	var SUN_BITE = { x: 17.52, y: 3.22, r: 3.05 };
	var SUN_RAYS = [
		[8, 1.65, 8, 3.55],
		[8, 14.35, 8, 12.45],
		[1.65, 8, 3.55, 8],
		[14.35, 8, 12.45, 8],
		[3.51, 3.51, 4.85, 4.85],
		[12.49, 12.49, 11.15, 11.15],
		[12.49, 3.51, 11.15, 4.85],
		[3.51, 12.49, 4.85, 11.15],
	].map(function (pts) {
		var ax = pts[0] - SUN_BODY.x;
		var ay = pts[1] - SUN_BODY.y;
		var bx = pts[2] - SUN_BODY.x;
		var by = pts[3] - SUN_BODY.y;
		var ad = Math.hypot(ax, ay);
		var bd = Math.hypot(bx, by);
		var outer = ad >= bd;
		return {
			angle: Math.atan2(outer ? ay : by, outer ? ax : bx),
			outer: outer ? ad : bd,
			inner: outer ? bd : ad,
			x1: pts[0],
			y1: pts[1],
			x2: pts[2],
			y2: pts[3],
		};
	});

	function lerp(a, b, t) {
		return a + (b - a) * t;
	}

	function clamp01(v) {
		return v < 0 ? 0 : v > 1 ? 1 : v;
	}

	function placeCircle(el, x, y, r) {
		el.setAttribute("cx", x.toFixed(3));
		el.setAttribute("cy", y.toFixed(3));
		el.setAttribute("r", r.toFixed(3));
	}

	function paintSky(amount, animate) {
		var sky = document.querySelector(".day-scrub__sky");
		if (!sky) return;
		var disc = sky.querySelector(".day-scrub__disc");
		var body = sky.querySelector(".day-scrub__body");
		var bite = sky.querySelector(".day-scrub__bite");
		var rayBite = sky.querySelector(".day-scrub__ray-bite");
		var rays = sky.querySelector(".day-scrub__rays");
		if (!disc || !body || !bite || !rayBite || !rays) return;
		var s = animate ? amount : amount >= 0.5 ? 1 : 0;
		shownSun = s;

		var cx = lerp(MOON_BODY.x, SUN_BODY.x, s);
		var cy = lerp(MOON_BODY.y, SUN_BODY.y, s);
		var radius = lerp(MOON_BODY.r, SUN_BODY.r, s);
		var biteX = lerp(MOON_BITE.x, SUN_BITE.x, s);
		var biteY = lerp(MOON_BITE.y, SUN_BITE.y, s);
		var biteR = lerp(MOON_BITE.r, SUN_BITE.r, s);
		placeCircle(body, cx, cy, radius);
		placeCircle(disc, cx, cy, radius);
		placeCircle(bite, biteX, biteY, biteR);
		placeCircle(rayBite, biteX, biteY, biteR);

		// Rays stay planted in the sun and pull into that disc. They are gone
		// before the crescent finishes, so they never ride out onto its edge.
		var rayS = s >= 1 ? 1 : clamp01((s - 0.12) / 0.88);
		var lines = rays.children;
		for (var i = 0; i < lines.length && i < SUN_RAYS.length; i++) {
			var ray = SUN_RAYS[i];
			var line = lines[i];
			if (rayS >= 1) {
				line.setAttribute("x1", String(ray.x1));
				line.setAttribute("y1", String(ray.y1));
				line.setAttribute("x2", String(ray.x2));
				line.setAttribute("y2", String(ray.y2));
				continue;
			}
			var reach = lerp(SUN_BODY.r, ray.outer, rayS);
			var root = lerp(SUN_BODY.r, ray.inner, rayS);
			var c = Math.cos(ray.angle);
			var n = Math.sin(ray.angle);
			line.setAttribute("x1", (SUN_BODY.x + c * reach).toFixed(3));
			line.setAttribute("y1", (SUN_BODY.y + n * reach).toFixed(3));
			line.setAttribute("x2", (SUN_BODY.x + c * root).toFixed(3));
			line.setAttribute("y2", (SUN_BODY.y + n * root).toFixed(3));
		}
		var span = SUN_RAYS[0].outer - SUN_RAYS[0].inner;
		var length = span * rayS;
		var width = rayS >= 1 ? 1.7 : length >= 1.7 ? 1.7 : length;
		rays.setAttribute("stroke-width", width.toFixed(3));
	}

	function commit(theme) {
		paint(theme);
		shown = theme.colors;
		shownTheme = theme.theme;
		shownWeather = theme.weather;
		shownPalette = theme.colors;
		shownStill = Number(theme.still);
		fadeTarget = null;
		paintSky(sunFor(theme.theme), !window.matchMedia("(prefers-reduced-motion: reduce)").matches);
	}

	// Crossing a boundary eases from the theme on screen to the next real
	// palette. The mix is only the animation, so letting go never lands on
	// a color that isn't one of the themes. A change of weather takes its time.
	function fadeTo(theme) {
		var target = theme.weather + " " + theme.theme;
		if (fadeTarget === target && anim) return;
		var fromTheme = shownTheme;
		var fromColors = shown;
		var toColors = theme.colors;
		var fromPalette = shownPalette;
		var fromStill = shownStill;
		var toStill = Number(theme.still);
		var crossing = isLightDark(fromPalette, toColors);
		var long = shownWeather === theme.weather ? 680 : 1800;
		var fromSun = shownSun == null ? sunFor(fromTheme) : shownSun;
		var toSun = sunFor(theme.theme);
		var id = ++tween;
		var start = performance.now();
		fadeTarget = target;
		if (anim) cancelAnimationFrame(anim);
		function frame(now) {
			if (id !== tween) return;
			var t = Math.min(1, (now - start) / long);
			var eased = smootherstep(t);
			var colors = mixColors(fromColors, toColors, eased, crossing);
			if (crossing) colors = readableText(fromPalette, toColors, colors);
			var still = lerp(fromStill, toStill, eased);
			shown = colors;
			paint(themeResult(minutes, { theme: theme.theme, label: theme.label }, colors, still));
			if (fromSun !== toSun) paintSky(fromSun + (toSun - fromSun) * eased, true);
			if (t < 1) {
				anim = requestAnimationFrame(frame);
				return;
			}
			anim = 0;
			commit(theme);
		}
		anim = requestAnimationFrame(frame);
	}

	function apply(totalMinutes, fromUser) {
		if (fromUser) followingClock = false;
		minutes = wrap(totalMinutes);
		var theme = sample(minutes);
		syncControls(theme);
		// A hidden page draws no frames, so a fade would never finish there.
		if (document.hidden || !shownTheme || (shownTheme === theme.theme && shownWeather === theme.weather) || window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
			tween += 1;
			if (anim) cancelAnimationFrame(anim);
			anim = 0;
			commit(theme);
			return;
		}
		fadeTo(theme);
	}

	// The time of day is settled before the first paint and never corrected in front of the
	// visitor. A better location found now is kept for the next page. The weather has to be
	// asked for, so on a first visit it eases in once the answer is here.
	place = startPlace();
	sharePlace(place);
	refreshSun();
	weather = startWeather();
	apply(minutes, false);
	locate().then(checkWeather);

	function followIfIdle() {
		if (!followingClock && Date.now() - lastUsed >= IDLE_MS) followingClock = true;
	}

	function tick() {
		checkWeather();
		followIfIdle();
		if (!followingClock) {
			syncNowMark();
			return;
		}
		var sunMoved = refreshSun();
		var next = nowMinutes();
		if (sunMoved || next !== minutes) apply(next, false);
	}
	window.setInterval(tick, 15000);

	// Phones freeze a page in the background, timers and fades included. Coming back
	// goes straight to the right theme, and drops any fade that was cut off.
	function catchUp() {
		if (document.hidden) return;
		checkWeather();
		followIfIdle();
		if (!followingClock) {
			syncNowMark();
			return;
		}
		refreshSun();
		minutes = nowMinutes();
		var theme = sample(minutes);
		syncControls(theme);
		tween += 1;
		cancelAnimationFrame(anim);
		anim = 0;
		commit(theme);
	}
	document.addEventListener("visibilitychange", catchUp);
	window.addEventListener("pageshow", function (event) {
		if (event.persisted) catchUp();
	});

	// A computer can wake from sleep without the page ever counting as hidden, so the
	// first move after a gap checks the time too.
	function used() {
		var now = Date.now();
		if (now - lastUsed >= 15000) tick();
		lastUsed = now;
	}
	["pointerdown", "pointermove", "keydown", "scroll"].forEach(function (type) {
		window.addEventListener(type, used, { passive: true, capture: true });
	});

	window.ovalDayMount = function () {
		var scrub = document.querySelector("[data-day-scrub]");
		if (!scrub || scrub.dataset.bound === "true") return;
		scrub.dataset.bound = "true";

		var input = document.getElementById("day-range");
		paintTrack();
		apply(minutes, false);

		if (input) {
			var scrubFrame = 0;
			var pendingMinutes = 0;
			input.addEventListener("input", function () {
				pendingMinutes = Number(input.value);
				if (scrubFrame) return;
				scrubFrame = requestAnimationFrame(function () {
					scrubFrame = 0;
					apply(pendingMinutes, true);
				});
			});
			input.addEventListener("keydown", function (event) {
				if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
				event.preventDefault();
				var step = event.shiftKey ? 60 : event.altKey ? 1 : 15;
				var dir = event.key === "ArrowRight" ? 1 : -1;
				apply(minutes + dir * step, true);
			});
		}

		var clock = document.getElementById("day-clock");
		var nowMark = scrub.querySelector(".day-scrub__now");
		var coarse = window.matchMedia("(hover: none), (pointer: coarse)");
		var fine = window.matchMedia("(hover: hover) and (pointer: fine)");
		function returnToNow() {
			followingClock = true;
			apply(nowMinutes(), false);
		}
		if (clock) {
			clock.addEventListener("click", function () {
				returnToNow();
				if (coarse.matches) scrub.classList.add("is-open");
			});
		}
		if (nowMark) {
			nowMark.addEventListener("click", returnToNow);
		}
		window.addEventListener("resize", syncNowMark);
		document.addEventListener("pointerdown", function (event) {
			if (!scrub.classList.contains("is-open")) return;
			if (scrub.contains(event.target)) return;
			scrub.classList.remove("is-open");
			// The clock stays focused after the tap that opened it, and
			// :focus-within would keep the track on screen.
			if (coarse.matches) releaseFocus();
		});

		// A swipe that starts on the clock still scrolls the page. Close the
		// track once that scroll is real, but not while the thumb is down.
		var scrubbingRange = false;
		if (input) {
			input.addEventListener("pointerdown", function () {
				scrubbingRange = true;
			});
		}
		function endRangeScrub() {
			scrubbingRange = false;
		}
		document.addEventListener("pointerup", endRangeScrub);
		document.addEventListener("pointercancel", endRangeScrub);
		var lastScrollY = window.scrollY;
		window.addEventListener("scroll", function () {
			var y = window.scrollY;
			if (!coarse.matches || scrubbingRange) {
				lastScrollY = y;
				return;
			}
			if (Math.abs(y - lastScrollY) < 8) return;
			lastScrollY = y;
			if (!scrub.classList.contains("is-open") && !scrub.matches(":focus-within")) return;
			scrub.classList.remove("is-open");
			releaseFocus();
		}, { passive: true });

		// A drag focuses the range, and that focus would keep the panel open
		// after the pointer leaves. Hold it only while the button is down,
		// then drop the focus once the cursor is actually away.
		var dragging = false;
		function releaseFocus() {
			var active = document.activeElement;
			if (active && scrub.contains(active)) active.blur();
		}
		scrub.addEventListener("pointerdown", function (event) {
			if (!fine.matches || !input || event.target !== input) return;
			dragging = true;
			scrub.classList.add("is-dragging");
		});
		function endDrag(event) {
			if (!dragging) return;
			dragging = false;
			scrub.classList.remove("is-dragging");
			var hit = document.elementFromPoint(event.clientX, event.clientY);
			if (!hit || !scrub.contains(hit)) releaseFocus();
		}
		document.addEventListener("pointerup", endDrag);
		document.addEventListener("pointercancel", endDrag);
		scrub.addEventListener("pointerleave", function () {
			if (!fine.matches || dragging) return;
			releaseFocus();
		});
	};

	function srgbToLinear(channel) {
		var c = channel / 255;
		return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
	}

	function hexToLab(hex) {
		var n = parseInt(hex.slice(1), 16);
		var r = srgbToLinear((n >> 16) & 255);
		var g = srgbToLinear((n >> 8) & 255);
		var b = srgbToLinear(n & 255);
		var l = 0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b;
		var m = 0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b;
		var s = 0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b;
		l = Math.cbrt(l);
		m = Math.cbrt(m);
		s = Math.cbrt(s);
		return [
			0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
			1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
			0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
		];
	}

	function labToHex(lab) {
		var l = lab[0] + 0.3963377774 * lab[1] + 0.2158037573 * lab[2];
		var m = lab[0] - 0.1055613458 * lab[1] - 0.0638541728 * lab[2];
		var s = lab[0] - 0.0894841775 * lab[1] - 1.291485548 * lab[2];
		l = l * l * l;
		m = m * m * m;
		s = s * s * s;
		var r = 4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s;
		var g = -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s;
		var b = -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s;
		return (
			"#" +
			linearToSrgb(r).toString(16).padStart(2, "0") +
			linearToSrgb(g).toString(16).padStart(2, "0") +
			linearToSrgb(b).toString(16).padStart(2, "0")
		);
	}

	function linearToSrgb(channel) {
		var c = channel <= 0.0031308 ? 12.92 * channel : 1.055 * Math.pow(channel, 1 / 2.4) - 0.055;
		return Math.round(Math.min(1, Math.max(0, c)) * 255);
	}

	function mixColors(from, to, t, crossing) {
		var colors = {};
		COLOR_KEYS.forEach(function (key) {
			var mixed = crossing
				? mixLch(hexToLab(from[key]), hexToLab(to[key]), t)
				: mixLab(hexToLab(from[key]), hexToLab(to[key]), t);
			colors[key] = labToHex(mixed);
		});
		return colors;
	}

	function mixLab(a, b, t) {
		return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
	}

	function toLch(lab) {
		var c = Math.hypot(lab[1], lab[2]);
		var h = (Math.atan2(lab[2], lab[1]) * 180) / Math.PI;
		if (h < 0) h += 360;
		return [lab[0], c, h];
	}

	function fromLch(l, c, h) {
		var rad = (h * Math.PI) / 180;
		return [l, Math.cos(rad) * c, Math.sin(rad) * c];
	}

	function hueLerp(a, b, t) {
		var d = b - a;
		if (d > 180) d -= 360;
		if (d < -180) d += 360;
		return (a + d * t + 360) % 360;
	}

	// Lightness eases the whole way. Hue eases with it, and the middle keeps
	// enough color that a peach-to-navy dusk stays rose instead of turning gray.
	function mixLch(a, b, t) {
		var A = toLch(a);
		var B = toLch(b);
		var l = A[0] + (B[0] - A[0]) * t;
		var hueT = smootherstep(t);
		var c = A[1] + (B[1] - A[1]) * t;
		c = Math.max(c, Math.sin(Math.PI * t) * Math.max(A[1], B[1], 0.045));
		return fromLch(l, c, hueLerp(A[2], B[2], hueT));
	}

	// Type takes whichever theme stays readable on the mixed surface. Blending
	// the two inks makes gray type on a gray dusk.
	function pickInk(fromHex, toHex, against) {
		return contrastHex(toHex, against) > contrastHex(fromHex, against) ? toHex : fromHex;
	}

	function nudgeSurface(colors, surface, inkKey) {
		var lab = hexToLab(colors[surface]);
		var guard = 0;
		while (contrastHex(colors[inkKey], colors[surface]) < 4.5 && guard < 16) {
			var inkL = hexToLab(colors[inkKey])[0];
			lab[0] = Math.min(0.98, Math.max(0.02, lab[0] + (lab[0] < inkL ? -0.035 : 0.035)));
			colors[surface] = labToHex(lab);
			guard += 1;
		}
	}

	function readableText(from, to, colors) {
		colors.ink = pickInk(from.ink, to.ink, colors.page);
		colors.muted = pickInk(from.muted, to.muted, colors.page);
		colors.clock = pickInk(from.clock, to.clock, colors.page);
		colors.onTile = pickInk(from.onTile, to.onTile, colors.tile);
		colors.onTileMuted = pickInk(from.onTileMuted, to.onTileMuted, colors.tile);
		nudgeSurface(colors, "page", "ink");
		nudgeSurface(colors, "tile", "onTile");
		return colors;
	}

	function hexLuminance(hex) {
		var n = parseInt(hex.slice(1), 16);
		return 0.2126 * srgbToLinear((n >> 16) & 255) + 0.7152 * srgbToLinear((n >> 8) & 255) + 0.0722 * srgbToLinear(n & 255);
	}

	function locate() {
		try {
			if (sessionStorage.getItem("oval-day-located")) return Promise.resolve();
		} catch (error) {}
		return grantedCoords().then(function (coords) {
			if (coords) return rememberPlace(coords);
			return fetch("https://ipwho.is/", { credentials: "omit" })
				.then(function (response) { return response.json(); })
				.then(function (data) {
					if (!data || data.success === false) return;
					if (typeof data.latitude !== "number" || typeof data.longitude !== "number") return;
					rememberPlace({ lat: data.latitude, lon: data.longitude });
				});
		}).catch(function () {});
	}

	function grantedCoords() {
		if (!navigator.geolocation || !navigator.permissions || !navigator.permissions.query) {
			return Promise.resolve(null);
		}
		return navigator.permissions.query({ name: "geolocation" }).then(function (status) {
			if (status.state !== "granted") return null;
			return new Promise(function (resolve) {
				navigator.geolocation.getCurrentPosition(function (position) {
					resolve({ lat: position.coords.latitude, lon: position.coords.longitude });
				}, function () { resolve(null); }, { maximumAge: 3600000, timeout: 4000 });
			});
		}).catch(function () { return null; });
	}

	function timeZone() {
		try {
			return Intl.DateTimeFormat().resolvedOptions().timeZone || "";
		} catch (error) {
			return "";
		}
	}

	// "winter" while trees stand bare where the visitor is, from December to the spring
	// equinox, or from June to theirs south of the equator. Near the tropics they never do.
	function seasonNow() {
		var match = /[?&]season=(winter|green)\b/.exec(location.search);
		if (match) return match[1];
		var at = known || place;
		if (!at || Math.abs(at.lat) < 25) return "green";
		var now = new Date();
		var month = (now.getMonth() + (at.lat < 0 ? 6 : 0)) % 12;
		return month === 11 || month < 2 || (month === 2 && now.getDate() <= 20) ? "winter" : "green";
	}

	// ---- the weather

	// The weather codes of the World Meteorological Organization, as Open-Meteo sends them.
	function weatherFrom(code) {
		if ((code >= 71 && code <= 77) || code === 85 || code === 86) return "snow";
		if ((code >= 51 && code <= 67) || (code >= 80 && code <= 82) || code >= 95) return "rain";
		return "clear";
	}

	// ?weather=snow shows the snow whatever the weather, to check it by eye.
	function chosenWeather() {
		var match = /[?&]weather=(snow|rain|clear)\b/.exec(location.search);
		return match ? match[1] : null;
	}

	function spot(at) {
		return at.lat.toFixed(1) + "," + at.lon.toFixed(1);
	}

	// A recent answer for this place, so the next page opens in the right colors.
	function startWeather() {
		if (chosenWeather()) return chosenWeather();
		try {
			var saved = JSON.parse(localStorage.getItem("oval-day-weather") || "null");
			var age = saved ? Date.now() - saved.at : -1;
			if (known && age >= 0 && age < KEEP_MS && saved.spot === spot(known)) {
				asked = saved.at;
				return saved.weather;
			}
		} catch (error) {}
		return "clear";
	}

	function checkWeather() {
		if (!known || chosenWeather() || document.hidden || Date.now() - asked < ASK_MS) return;
		asked = Date.now();
		var here = spot(known);
		var at = here.split(",");
		fetch("https://api.open-meteo.com/v1/forecast?latitude=" + at[0] + "&longitude=" + at[1] + "&current=weather_code", { credentials: "omit" })
			.then(function (response) { return response.json(); })
			.then(function (data) {
				var code = data && data.current && data.current.weather_code;
				if (typeof code !== "number" || here !== spot(known)) return;
				var next = weatherFrom(code);
				try {
					localStorage.setItem("oval-day-weather", JSON.stringify({ weather: next, at: Date.now(), spot: here }));
				} catch (error) {}
				if (next === weather) return;
				weather = next;
				paintTrack();
				apply(minutes, false);
			})
			.catch(function () {});
	}

	// The place from an earlier page, unless the visitor has changed time zone since.
	function startPlace() {
		var zone = timeZone();
		try {
			var saved = JSON.parse(localStorage.getItem("oval-day-place") || "null");
			if (saved && saved.zone === zone && typeof saved.lat === "number" && typeof saved.lon === "number") {
				known = { lat: saved.lat, lon: saved.lon };
				return known;
			}
		} catch (error) {}
		var city = ZONE_CITIES[zone];
		return city ? { lat: city[0], lon: city[1] } : null;
	}

	// The glass panel reads this, so its light and the page's colors use one place.
	function sharePlace(current) {
		try {
			if (current) sessionStorage.setItem("oval-day-place", JSON.stringify(current));
			else sessionStorage.removeItem("oval-day-place");
		} catch (error) {}
	}

	// Rounded to about 10 km, which moves sunset by less than a minute.
	function rememberPlace(coords) {
		var found = { lat: Math.round(coords.lat * 10) / 10, lon: Math.round(coords.lon * 10) / 10 };
		if (!known || spot(known) !== spot(found)) asked = 0;
		known = found;
		try {
			localStorage.setItem("oval-day-place", JSON.stringify({
				lat: found.lat,
				lon: found.lon,
				zone: timeZone(),
			}));
			sessionStorage.setItem("oval-day-located", "1");
		} catch (error) {}
	}

	function contrastHex(a, b) {
		var hi = Math.max(hexLuminance(a), hexLuminance(b));
		var lo = Math.min(hexLuminance(a), hexLuminance(b));
		return (hi + 0.05) / (lo + 0.05);
	}
})();
