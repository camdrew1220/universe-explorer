// Fetches a picture and cuts it into strips small enough to hand to the graphics card one by
// one. Runs in a worker (picture-worker.js), or on the page where a browser cannot do that.

const ROWS = 128;

/** @returns {Promise<{ width: number, height: number, strips: ImageBitmap[] }>} from the first row down */
export async function cutPicture(url, flip) {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`${response.status} for ${url.split('/').at(-1)}`);
  const whole = await createImageBitmap(await response.blob(), { colorSpaceConversion: 'none', ...(flip && { imageOrientation: 'flipY' }) });
  const { width, height } = whole;
  const strips = [];
  for (let y = 0; y < height; y += ROWS) {
    strips.push(await createImageBitmap(whole, 0, y, width, Math.min(ROWS, height - y), { colorSpaceConversion: 'none' }));
  }
  whole.close();
  return { width, height, strips };
}
