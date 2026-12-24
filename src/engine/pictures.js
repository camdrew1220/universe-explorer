// Loads a picture onto the graphics card without holding up a frame: a worker unpacks it, and
// `work` hands it over a few strips at a time.

import * as THREE from 'three';
import { cutPicture } from './picture-strips.js';

const COST = 4; // of handing over one pixel, in the terms of work.js

let worker = null;
let broken = typeof Worker === 'undefined';
let asked = 0;
const waiting = new Map();

function giveUp() {
  broken = true;
  worker?.terminate();
  worker = null;
  for (const { url, flip, resolve, reject } of waiting.values()) cutPicture(url, flip).then(resolve, reject);
  waiting.clear();
}
function unpack(url, flip) {
  if (broken) return cutPicture(url, flip);
  if (!worker) {
    try {
      worker = new Worker(new URL('./picture-worker.js', import.meta.url), { type: 'module' });
    } catch {
      broken = true;
      return cutPicture(url, flip);
    }
    worker.onerror = giveUp; // this browser cannot do it there, so do it here
    worker.onmessage = ({ data: { id, picture, error } }) => {
      const { resolve, reject } = waiting.get(id) ?? {};
      waiting.delete(id);
      if (error) reject?.(new Error(error));
      else resolve?.(picture);
    };
  }
  return new Promise((resolve, reject) => {
    asked += 1;
    waiting.set(asked, { url, flip, resolve, reject });
    worker.postMessage({ id: asked, url, flip });
  });
}

/**
 * @param options any of a THREE.Texture's own settings. Row 0 of the picture is row 0 of the
 *   texture, unless `flip` is true.
 * @param isWanted asked again once it has arrived; if false, nothing is made and the result is null
 */
export async function loadPicture({ renderer, work }, url, { flip = false, isWanted = () => true, ...options } = {}) {
  const { width, height, strips } = await unpack(new URL(url, import.meta.url).href, flip);
  if (!isWanted()) {
    for (const strip of strips) strip.close();
    return null;
  }
  const texture = new THREE.DataTexture(null, width, height);
  Object.assign(texture, {
    magFilter: THREE.LinearFilter, minFilter: THREE.LinearMipmapLinearFilter, generateMipmaps: true, unpackAlignment: 1, ...options,
  });
  texture.source.dataReady = false; // room for it now, the picture itself below
  texture.mipmapsAutoUpdate = false;
  texture.needsUpdate = true;

  const gl = renderer.getContext();
  const format = texture.format === THREE.RedFormat ? gl.RED : gl.RGBA;
  const bind = () => renderer.state.bindTexture(gl.TEXTURE_2D, renderer.properties.get(texture).__webglTexture, gl.TEXTURE0);
  function* handOver() {
    renderer.initTexture(texture);
    yield width * height * 0.25;
    let y = 0;
    for (const strip of strips) {
      bind();
      renderer.state.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
      renderer.state.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
      renderer.state.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
      renderer.state.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE);
      gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, y, width, strip.height, format, gl.UNSIGNED_BYTE, strip);
      y += strip.height;
      const cost = width * strip.height * COST;
      strip.close();
      yield cost;
    }
    if (texture.generateMipmaps) {
      bind();
      gl.generateMipmap(gl.TEXTURE_2D);
      yield width * height;
    }
  }
  await work.add(`picture ${url.href?.split('/').at(-1) ?? url}`, handOver());
  return texture;
}
