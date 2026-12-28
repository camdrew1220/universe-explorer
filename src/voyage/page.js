// Small helpers for whatever Voyage writes on the page.

import { BLOSSOMS, MEMORIES } from './story.js';

export const make = (tag, className, text = '') => { const one = document.createElement(tag); one.className = className; one.textContent = text; return one; };
/** A linear color as `r g b` for CSS. */
export const cssOf = (rgb) => rgb.map((c) => Math.round(255 * Math.min(1, c) ** 0.45)).join(' ');
/** The color of a ship by its name in story.js, wherever its name stands. */
export const lightOfName = (id) => cssOf(BLOSSOMS[(MEMORIES.ships[id] ?? Object.values(MEMORIES.ships).find(({ becomes }) => becomes === id))?.color ?? 'mine']);
export const pictureOf = (id) => new URL(`../../assets/voyage/${id}.jpg`, import.meta.url).href;
