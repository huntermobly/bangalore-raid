// The Adventure street: a line of objects that ends at the last boss. Every day has a new line, and
// the player may take one object from it. Everything else has to be found in the city.
import { BASIC, shuffle } from './engine.js';

export const STEPS = 30;

// The player stands in front of object `step`, or at the boss when `step` is STEPS.
export function newStreet(day, rng = Math.random) {
  const names = BASIC.map((item) => item.name);
  const twice = shuffle(names, rng).slice(0, STEPS - names.length);
  return { day, step: 0, took: null, objects: shuffle([...names, ...twice], rng) };
}

export function walk(street, steps) {
  street.step = Math.min(STEPS, Math.max(0, street.step + steps));
}

// Takes the object in front of the player. Gives its name, or null if one is taken already today.
export function take(street) {
  if (street.took !== null || street.step === STEPS) return null;
  street.took = street.step;
  return street.objects[street.step];
}
