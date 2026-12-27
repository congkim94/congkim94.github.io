// What the light is like outside the window, for each time of day and each weather.
//
//   top, mid, low   the sky overhead, halfway down, and at the horizon
//   sky, power      the light that falls from all of the sky, and how much
//   sun, heat       the light straight from the sun (by night, the moon behind the house)
//   haze, reach     the color of the air, and how many meters it takes to hide most of what is there
//   glow            light along the horizon on the side of the sun: its color
//   room            the paint of the window frame, on the side of it that faces the room
const CLEAR = {
	dawn: { top: "#1a3250", mid: "#335473", low: "#a08c90", sky: "#86a3ca", power: 0.46, sun: "#ffb48a", heat: 0, haze: "#7788a0", reach: 1100, glow: "#e89a78", room: "#33434f" },
	sunrise: { top: "#8dbbe2", mid: "#cddbe6", low: "#ffe3c2", sky: "#c3cbdc", power: 0.78, sun: "#ffc48c", heat: 3, haze: "#f3dfcc", reach: 1250, glow: "#ffd3a0", room: "#e9e1d6" },
	noon: { top: "#5da4e2", mid: "#94c8ef", low: "#d8ecf6", sky: "#b4cbe6", power: 0.92, sun: "#fff0d6", heat: 2.35, haze: "#bcd7ea", reach: 2600, glow: "#ffffff", room: "#edebe6" },
	sunset: { top: "#a5b0d6", mid: "#f0c6b0", low: "#ffdda6", sky: "#cdb4b4", power: 0.95, sun: "#ffb97f", heat: 3.3, haze: "#f6c79c", reach: 1500, glow: "#ffb765", room: "#ecd6c0" },
	dusk: { top: "#1f2145", mid: "#4b3d6b", low: "#d4806c", sky: "#8577b0", power: 0.52, sun: "#ff8f68", heat: 0.3, haze: "#7d5f7d", reach: 1150, glow: "#ff8a5c", room: "#372f42" },
	evening: { top: "#0a1024", mid: "#141d3a", low: "#2b3658", sky: "#4a639c", power: 0.42, sun: "#a9c0ff", heat: 0.34, haze: "#202b4a", reach: 1400, glow: "#33406a", room: "#1d212d" },
};

// Under cloud there is no sun to see. All the light comes from the cloud, a little of its color
// is left early and late, and the air is thick with what is falling.
const SNOW = {
	dawn: { top: "#2b3a4c", mid: "#3d4f63", low: "#5b6c7e", sky: "#8aa2c0", power: 0.3, haze: "#53657a", reach: 300, room: "#313d4a" },
	sunrise: { top: "#c9cad4", mid: "#dcdadf", low: "#ebe5e4", sky: "#dfdee4", power: 1.0, haze: "#e0dcde", reach: 330, room: "#e4e1df" },
	noon: { top: "#ccd5de", mid: "#dbe2e8", low: "#eef1f3", sky: "#dfe4ea", power: 1.12, haze: "#e0e6ec", reach: 360, room: "#e9ebec" },
	sunset: { top: "#b7bfcd", mid: "#c8ccd6", low: "#dcd6d8", sky: "#c3c9da", power: 0.7, haze: "#cfcfd8", reach: 320, room: "#d8d9dd" },
	dusk: { top: "#2a3046", mid: "#3c435c", low: "#5c5f78", sky: "#7f89b2", power: 0.27, haze: "#50566f", reach: 290, room: "#2f3445" },
	evening: { top: "#1a2030", mid: "#262e42", low: "#3a4359", sky: "#62739c", power: 0.2, haze: "#333c52", reach: 280, room: "#222734" },
};
const RAIN = {
	dawn: { top: "#1f2a2e", mid: "#2f3d42", low: "#4b5b60", sky: "#7d979c", power: 0.25, haze: "#435459", reach: 330, room: "#29363a" },
	sunrise: { top: "#b3b8b7", mid: "#c5c8c4", low: "#d8d6cc", sky: "#c0c6c0", power: 0.98, haze: "#c9cac3", reach: 400, room: "#d7d5cd" },
	noon: { top: "#abb7ba", mid: "#bfcaca", low: "#d3dbd8", sky: "#bcc9c8", power: 1.08, haze: "#c3cecb", reach: 430, room: "#dcdeda" },
	sunset: { top: "#aab0b1", mid: "#bbbeb9", low: "#cfcbbe", sky: "#bbbcb0", power: 0.92, haze: "#b9b9b0", reach: 390, room: "#cdcac1" },
	dusk: { top: "#22292e", mid: "#343d43", low: "#525b60", sky: "#7b8a94", power: 0.32, haze: "#495257", reach: 330, room: "#2a3135" },
	evening: { top: "#161d21", mid: "#232c30", low: "#37434a", sky: "#6a7f88", power: 0.30, haze: "#2a3336", reach: 310, room: "#1d2325" },
};
const COVERED = { sun: "#ffffff", heat: 0, glow: "#000000", over: 1 };

export const DARK = new Set(["dawn", "dusk", "evening"]);

export function moodAt(theme, weather) {
	const cloudy = { snow: SNOW, rain: RAIN }[weather];
	const mood = cloudy ? { ...COVERED, ...(cloudy[theme] || cloudy.noon) } : { over: 0, ...(CLEAR[theme] || CLEAR.noon) };
	return { ...mood, dark: DARK.has(theme) ? 1 : 0, stars: !cloudy && (theme === "evening" ? 1 : theme === "dusk" ? 0.35 : theme === "dawn" ? 0.25 : 0), rain: weather === "rain" ? 1 : 0, snow: weather === "snow" ? 1 : 0 };
}
