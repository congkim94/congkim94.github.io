// Where the light comes from, for a window that faces the midday sun.
//
// The day runs from the visitor's own sunrise to their own sunset, the same two times
// the site's clock changes its colors by. From the length of the day and how far they
// live from the equator, the sun's height and direction follow for every minute.
//
// The night is made up. A real full moon rises across the sky from the setting sun, so
// the light would have to change sides at sunset, and on a slider that looks like a
// fault. Here the light drifts back overnight to where the sun will rise, so it moves
// without a break all the way round the clock. It is highest in the middle of the night.

const RAD = Math.PI / 180;
const mod = (value) => ((value % 1440) + 1440) % 1440;
const clamp = (value, low, high) => Math.min(Math.max(value, low), high);

// The hours the site's clock keeps when it does not know where the visitor is.
const ANYWHERE = { rise: 390, set: 1170, lat: 40 };

// Today's sunrise and sunset, in minutes past midnight on the visitor's clock.
export function dayAt(place, date = new Date()) {
	if (!place) return ANYWHERE;
	const day = Math.floor((date - new Date(date.getFullYear(), 0, 0)) / 86400000);
	const turn = (2 * Math.PI * (day - 81)) / 365;
	const tilt = Math.asin(Math.sin(23.44 * RAD) * Math.sin(turn + 0.033 * Math.sin((2 * Math.PI * (day - 3)) / 365)));
	const early = 9.87 * Math.sin(2 * turn) - 7.53 * Math.cos(turn) - 1.5 * Math.sin(turn); // the sun against the clock, in minutes
	const midday = 720 - 4 * place.lon - early - date.getTimezoneOffset();
	const lat = place.lat * RAD;
	const half = (Math.cos(90.833 * RAD) - Math.sin(lat) * Math.sin(tilt)) / (Math.cos(lat) * Math.cos(tilt));
	if (!(Math.abs(half) < 1)) return ANYWHERE; // no sunrise today
	const long = (Math.acos(half) / RAD) * 4;
	return { rise: mod(midday - long), set: mod(midday + long), lat: place.lat };
}

// The sun's direction, as a share of the quarter turn from midday to due west. Past
// that it is behind the window.
function sideOf(hour, L, tilt) {
	const compass = Math.atan2(Math.sin(hour), Math.cos(hour) * Math.sin(L) - Math.tan(tilt) * Math.cos(L));
	return clamp(compass / RAD / 90, -1, 1);
}
const tiltOf = (long, L) => Math.atan(-Math.cos((long / 8) * RAD) / Math.tan(L));
const sunsetSide = (day, L) => sideOf((day / 8) * RAD, L, tiltOf(day, L));

// The light at one minute of the day. side: how far round it has gone, from -1 at the
// morning end to 1 at the evening end, and 0 at midday. height: degrees above the
// horizon. highest: the most that gets to, by day or by night.
export function lightAt(minutes, { rise, set, lat }) {
	const day = mod(set - rise) || 1;
	const since = mod(minutes - rise);
	const light = since < day;
	const long = light ? day : 1440 - day;
	const gone = light ? since : since - day;
	// Nearer the equator the midday sun is overhead, and does not come in at a window.
	const L = clamp(Math.abs(lat), 30, 60) * RAD;
	const tilt = tiltOf(long, L);
	const hour = ((gone - long / 2) / 4) * RAD;
	const height = Math.asin(Math.sin(L) * Math.sin(tilt) + Math.cos(L) * Math.cos(tilt) * Math.cos(hour));
	return {
		side: light ? sideOf(hour, L, tilt) : sunsetSide(day, L) * Math.cos((Math.PI * gone) / long),
		height: height / RAD,
		highest: 90 - Math.abs(L - tilt) / RAD,
	};
}

// The site's clock looks up where the visitor is and keeps it for the visit.
let known = "";
let day = dayAt(null);
export function today() {
	let place = null;
	try {
		place = sessionStorage.getItem("oval-day-place");
	} catch {}
	const key = `${place}${new Date().toDateString()}`;
	if (key !== known) {
		known = key;
		const { lat, lon } = JSON.parse(place || "{}") || {};
		day = dayAt(Number.isFinite(lat) && Number.isFinite(lon) ? { lat, lon } : null);
	}
	return day;
}
