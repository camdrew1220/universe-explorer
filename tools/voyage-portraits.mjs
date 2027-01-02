// Takes the pictures on the Memories page and of the choice of chapters again, from the game itself. Run it when the ships
// or places have changed their looks.
// Usage: node tools/voyage-portraits.mjs [held|turned|small|leave|stayed|slept|twins|know|first|carried|chapter-1|chapter-2|chapter-3 ...]   (OUT=folder)
//
// A portrait is one ship on black, so that the page can add its light to the night behind it.
import { mkdirSync, writeFileSync } from 'node:fs';
import { openVoyage } from './voyage-browser.mjs';

const out = process.env.OUT ?? 'assets/voyage';
mkdirSync(out, { recursive: true });
const ALL = ['held', 'turned', 'small', 'leave', 'stayed', 'slept', 'twins', 'know', 'first', 'carried', 'chapter-1', 'chapter-2', 'chapter-3'];
const wanted = process.argv.slice(2).length ? process.argv.slice(2) : ALL;
const save = (id, url) => { const file = `${out}/${id}.jpg`; const data = Buffer.from(url.split(',')[1], 'base64'); writeFileSync(file, data); console.log(`${file} ${(data.length / 1024).toFixed(0)} KB`); };

const portraits = wanted.filter((id) => !id.startsWith('chapter'));
if (portraits.length) {
  const { page, problems, close } = await openVoyage('voyage=center&paused&quality=high', { width: 640, height: 640 });
  for (const id of portraits) {
    save(id, await page.evaluate(async (id) => {
      const src = new URL('src/voyage/', document.baseURI).href;
      const load = (path) => import(`${src}${path}`);
      const [THREE, { createCast }, { createRingIce }, { createPod, podWood }, { createSkyPost }, { SHARED, glowSprite, lightOf }, { BLOSSOMS }] = await Promise.all([
        import('three'), load('two/view/cast.js'), load('view/lost.js'), load('view/garden.js'), import(new URL('../sky/post.js', src).href), load('view/materials.js'), load('story.js')]);
      const { renderer } = voyage.view;
      const SIZE = 640;
      const scene = new THREE.Scene();
      const camera = new THREE.PerspectiveCamera(30, 1, 0.5, 4000);
      const look = new THREE.Vector3();
      const cast = createCast();
      const air = new THREE.HemisphereLight(0x6f86b8, 0x181018, 0.5);
      const key = new THREE.DirectionalLight(0xffdcb0, 1.15);
      const own = new THREE.PointLight(0xffffff, 0, 400, 1.2);
      scene.add(air, key, own);
      let far = 0;
      /** The eye: degrees around the ship, degrees above it, and how far. */
      const from = (around, above, away, x = 0, y = 0, z = 0) => {
        const [a, e] = [around, above].map((d) => (d * Math.PI) / 180);
        look.set(x, y, z);
        camera.position.set(x + Math.sin(a) * Math.cos(e) * away, y + Math.sin(e) * away, z + Math.cos(a) * Math.cos(e) * away);
        key.position.set(x + Math.sin(a + 0.9) * 60, y + 70, z + Math.cos(a + 0.9) * 60);
        far = away;
      };
      const pose = (who, more) => { const one = cast.get(who); scene.add(one.group); one.halo.mesh.visible = false; return () => one.pose({ x: 0, y: 0, z: 0, turn: 0, lean: 0, spread: 0.85, lit: 1, open: 1, light: 1.15, frost: 0, burn: 0, ember: 0, ...more }, far, { cut: false }); };
      const steps = [];
      const shine = (rgb, power, x, y, z) => { own.color.setRGB(...rgb); own.intensity = power * 1.2; own.position.set(x, y, z); };
      if (id === 'held') { // closed around its light, in the ice
        const ice = createRingIce();
        ice.grow(0.6);
        ice.group.children.filter(({ isInstancedMesh }) => !isInstancedMesh).forEach((rock) => { rock.visible = false; }); // the large blocks, which would hang beside it
        scene.add(ice.group);
        air.color.set(0xa8c4f0); air.intensity = 0.8;
        steps.push(pose('held', { spread: 1, open: 0.3, light: 0.75, frost: 0.5 }));
        shine(BLOSSOMS.ring, 420, 0, 12, 16);
        from(40, 16, 250, 0, 2, -24);
      } else if (id === 'turned') { steps.push(pose('turned', { spread: 0.62 })); shine(BLOSSOMS.storm, 420, 0, 14, 20); from(38, 14, 262, 0, 2, -22); }
      else if (id === 'small') { steps.push(pose('small', { spread: 0.62, burn: 1, ember: 0.9 })); shine(BLOSSOMS.sheltered, 380, 0, 14, 18); from(66, -16, 272, 0, -3, -24); }
      else if (id === 'leave') { steps.push(pose('stayed', { grow: 0.3, spread: 0.25, crest: 1.7, light: 1.25 })); shine(BLOSSOMS.moon, 260, 0, 8, 14); from(38, 12, 204, 0, 6, -15); }
      else if (id === 'stayed') { steps.push(pose('stayed', { spread: 0.8, light: 0.6, lit: 0.5, open: 0.6, crest: 1.9 })); shine(BLOSSOMS.moon, 1500, 0, 40, 60); from(38, 12, 700, 0, 16, -54); }
      else if (id === 'know') { steps.push(pose('know', { eye: 1, spread: 0.9 })); shine(BLOSSOMS.know, 420, 0, 12, 40); from(40, 12, 330, 0, 0, -10); }
      else if (id === 'first') {
        const { createLivingShip } = await load('view/lost.js');
        const one = createLivingShip({ size: 5.2, blossoms: 'first', seed: 3, wood: [0.34, 0.25, 0.18], halo: 0 });
        scene.add(one.group);
        steps.push(() => one.pose({ x: 0, y: 0, z: 0, turn: 0, lean: 0, spread: 0.6, lit: 1, open: 1, light: 0.9 }, far, { cut: false }));
        shine(BLOSSOMS.first, 260, 0, 12, 18);
        from(40, 14, 172, 0, 1, -14);
      } else if (id === 'carried') { // with what it carries in its roots
        const { createOld } = await load('three/view/old.js');
        const old = createOld();
        scene.add(...old.objects.filter((one) => one !== old.ship.trails));
        steps.push(() => old.pose({ x: 0, y: 0, z: 0, turn: 0, lean: 0, spread: 0.35, light: 0.6, hold: 1, heart: 0.8 }, false));
        air.intensity = 1.1;
        shine(BLOSSOMS.husk, 9000, 60, 60, 260);
        from(62, -14, 2050, 0, -10, -150);
        camera.far = 9000; camera.updateProjectionMatrix();
      } else if (id === 'twins') {
        steps.push(pose('blue', { x: -17, y: 4, z: 0, turn: 16, spread: 0.5 }), pose('green', { x: 17, y: -4, z: 4, turn: -16, spread: 0.5 }));
        shine([0.6, 0.9, 0.8], 300, 0, 10, 30);
        from(0, 16, 262, 0, 5, -10);
      } else { // two closed shells, side by side
        const silk = podWood();
        const rgb = lightOf(BLOSSOMS.seeds);
        silk.userData.uniforms.uThrough.value.setRGB(...rgb).multiplyScalar(0.55);
        silk.userData.uniforms.uLift.value.setRGB(...rgb).multiplyScalar(0.05);
        for (const side of [-1, 1]) {
          const pod = createPod(silk);
          pod.mesh.scale.setScalar(4.6);
          pod.mesh.position.set(side * 9.5, -19, 0);
          pod.mesh.rotation.z = -side * 0.12;
          pod.pose(0.05);
          const halo = glowSprite(rgb, 40);
          halo.position.set(side * 10.5, 0, -4);
          halo.material.uniforms.uPower.value = 0.16;
          scene.add(pod.mesh, halo);
        }
        shine(BLOSSOMS.seeds, 420, 0, 8, 26);
        from(14, 10, 118, 0, 0, 0);
      }
      camera.lookAt(look);
      camera.updateMatrixWorld();
      const target = new THREE.WebGLRenderTarget(SIZE, SIZE, { type: THREE.HalfFloatType, samples: 4 });
      const post = createSkyPost();
      post.setBloom(true);
      post.setSize(SIZE, SIZE);
      renderer.setPixelRatio(1);
      renderer.setSize(SIZE, SIZE, false);
      SHARED.uPixels.value = SIZE / 2 / Math.tan((camera.fov * Math.PI) / 360);
      for (let i = 0; i < 3; i++) { SHARED.uTime.value = 20 + i / 30; for (const step of steps) step(); }
      scene.updateMatrixWorld(true);
      renderer.setRenderTarget(target);
      renderer.setClearColor(0x000000, 1);
      renderer.clear();
      renderer.render(scene, camera);
      post.render(renderer, target);
      return renderer.domElement.toDataURL('image/jpeg', 0.88);
    }, id));
  }
  if (problems.length) { console.log([...new Set(problems)].slice(0, 5).join('\n')); process.exitCode = 1; }
  await close();
}

// A chapter: my ship before one of its places, as the game shows it, without a word. Each stands in half of the window.
const SCENES = { 'chapter-1': { at: 'star', seconds: 2 }, 'chapter-2': { at: 'slow', seconds: 10 }, 'chapter-3': { at: 'silent', seconds: 5 } };
for (const id of wanted.filter((one) => one in SCENES)) {
  const { at, seconds } = SCENES[id];
  const { page, problems, close } = await openVoyage(`voyage=${process.env.AT ?? at}&paused&quality=high`, { width: 960, height: 1080 });
  save(id, await page.evaluate((seconds) => {
    voyage.input = { steerX: 0, steerY: 0, thrust: true };
    for (let i = 0; i < seconds * 30; i++) voyage.step(1 / 30, i % 20 === 0 || i > seconds * 30 - 4);
    return voyage.view.renderer.domElement.toDataURL('image/jpeg', 0.85);
  }, Number(process.env.SECONDS_IN ?? seconds)));
  if (problems.length) { console.log([...new Set(problems)].slice(0, 5).join('\n')); process.exitCode = 1; }
  await close();
}
