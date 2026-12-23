// A map of the court photo, painted in the photo's own pixels and cropped the
// same way.
//   R  how far the wind bends what is there. Only the sea and the palm move,
//      so the lines of the court, net, and walls stay straight.
//   B  open sky. The panel's own sky shows there, so no strands grow.
import { createSurface } from "./surface.js";
import { cropTo } from "./grade.js?v=15";
import { FOCUS, PHOTO } from "./scene.js?v=6";

const { width: WIDTH, height: HEIGHT } = PHOTO;
const SEA = 0.3;
const PALM = 0.6;

const wind = (v) => `rgb(${Math.round(v * 255)}, 0, 0)`;

export function sceneMap(aspect) {
	const { canvas, ctx } = createSurface(WIDTH, HEIGHT);
	ctx.fillStyle = "#000";
	ctx.fillRect(0, 0, WIDTH, HEIGHT);

	// Sky, kept clear of the palm's crown and the white house.
	ctx.fillStyle = "#00f";
	ctx.fillRect(0, 0, WIDTH, 226);
	ctx.fillStyle = "#000";
	ctx.fillRect(724, 164, WIDTH - 724, 62);
	ctx.beginPath();
	ctx.ellipse(495, 224, 74, 56, 0, 0, Math.PI * 2);
	ctx.fill();

	// Sea, from just under the horizon to the top of the stone wall.
	const sea = ctx.createLinearGradient(0, 238, 0, 304);
	sea.addColorStop(0, wind(0));
	sea.addColorStop(0.25, wind(SEA));
	sea.addColorStop(0.85, wind(SEA));
	sea.addColorStop(1, wind(0));
	ctx.fillStyle = sea;
	ctx.fillRect(0, 238, WIDTH, 66);

	// The rocks and white house that stand in front of the sea on the right.
	ctx.fillStyle = "#000";
	ctx.beginPath();
	ctx.moveTo(656, 306);
	ctx.lineTo(668, 290);
	ctx.lineTo(704, 286);
	ctx.lineTo(724, 262);
	ctx.lineTo(746, 236);
	ctx.lineTo(WIDTH, 236);
	ctx.lineTo(WIDTH, 306);
	ctx.fill();

	// Palm: the crown sways most, the trunk less toward its foot.
	ctx.globalCompositeOperation = "lighten";
	const trunk = ctx.createLinearGradient(0, 240, 0, 300);
	trunk.addColorStop(0, wind(PALM * 0.7));
	trunk.addColorStop(1, wind(0));
	ctx.fillStyle = trunk;
	ctx.fillRect(476, 240, 32, 60);
	ctx.save();
	ctx.translate(495, 220);
	ctx.scale(1, 0.72);
	const crown = ctx.createRadialGradient(0, 0, 0, 0, 0, 60);
	crown.addColorStop(0, wind(PALM * 0.7));
	crown.addColorStop(0.7, wind(PALM));
	crown.addColorStop(1, wind(0));
	ctx.fillStyle = crown;
	ctx.fillRect(-60, -60, 120, 120);
	ctx.restore();

	return cropTo(canvas, aspect, FOCUS);
}
