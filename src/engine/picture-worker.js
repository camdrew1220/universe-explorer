// Unpacks pictures away from the page, so flying never waits for one.

import { cutPicture } from './picture-strips.js';

onmessage = async ({ data: { id, url, flip } }) => {
  try {
    const picture = await cutPicture(url, flip);
    postMessage({ id, picture }, picture.strips);
  } catch (error) {
    postMessage({ id, error: error.message });
  }
};
