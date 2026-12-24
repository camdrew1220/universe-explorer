/** The address of a file in assets/galaxies/. */
export const file = (name) => new URL(`../../../assets/galaxies/${name}`, import.meta.url).href;
