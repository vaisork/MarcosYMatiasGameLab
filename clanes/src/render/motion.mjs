import { OPENING } from '../content/campaign.mjs';
// Pure animation curves for the renderer. No Three.js or DOM here so Node tests can cover them.

// Walk cycle: legs swing, arms counter-swing and the body bobs twice per stride.
export const walk = (phase, moving) => moving
  ? { leg: Math.sin(phase) * .78, arm: -Math.sin(phase) * .55, bob: Math.abs(Math.cos(phase)) * .055 }
  : { leg: 0, arm: 0, bob: 0 };

// Squash & stretch for u in [0, 1]: a quick squash that rebounds into a stretch and settles at 1.
export function squash(u, amount = .32) {
  if (!(u > 0 && u < 1)) return { sx: 1, sy: 1 };
  const wave = Math.sin(u * Math.PI * 2) * Math.exp(-2.4 * u) * amount;
  return { sx: 1 + wave, sy: 1 - wave };
}

export const hop = (u, height = .3) => u > 0 && u < 1 ? Math.sin(u * Math.PI) * height : 0;

// Stable key for an order so the view can notice a new one without being told by the app.
export const orderKey = o => o ? `${o.action}:${o.targetId ?? ''}:${Math.round(o.x ?? -1)}:${Math.round(o.z ?? -1)}` : '';

// Which quarter mark (0.25, 0.5, 0.75) was crossed between two progress values, if any.
export const milestone = (before, after, goal = OPENING.goal) => [.25, .5, .75].find(f => before < goal * f && after >= goal * f) ?? null;

// Shortest-way angle interpolation so units turn instead of snapping.
export function turn(from, to, rate) {
  let d = (to - from + Math.PI) % (Math.PI * 2);
  if (d < 0) d += Math.PI * 2;
  d -= Math.PI;
  return from + (Math.abs(d) <= rate ? d : Math.sign(d) * rate);
}
