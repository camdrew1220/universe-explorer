// Makes sure the roots are really on screen. Now and then the graphics card is asked whether any
// pixel of the hull and of the roots was drawn. If the hull shows and the roots do not, twice in
// a row, their data is handed over again, and after that their shader is made again too.

const EVERY_SECONDS = 1;
const MISSES = 2; // seen once without roots, they may only be hidden for a moment
const MOST_REPAIRS = 6;

/** Pure: what to do with each answer. @returns {{ add(hull, roots): 'ok'|'wait'|'data'|'shader'|'give up', report }} */
export function createRootJudge() {
  let misses = 0;
  let repairs = 0;
  const report = { seen: null, lost: 0 }; // seen: the last answer, or null before the first
  return {
    report,
    add(hull, roots) {
      if (!hull && !roots) return 'wait'; // looking away
      report.seen = roots;
      if (roots) {
        misses = 0;
        repairs = 0;
        return 'ok';
      }
      misses += 1;
      if (misses < MISSES) return 'wait';
      misses = 0;
      report.lost += 1;
      repairs += 1;
      if (repairs > MOST_REPAIRS) return 'give up';
      return repairs === 1 ? 'data' : 'shader';
    },
  };
}

export function createWatch(renderer, hull, roots) {
  const gl = renderer.getContext();
  const judge = createRootJudge();
  const looks = [hull, roots].map((mesh) => {
    const look = { query: null, state: 'idle', seen: false }; // idle, wanted, open, asked
    mesh.onBeforeRender = () => {
      if (look.state !== 'wanted') return;
      look.query ??= gl.createQuery();
      gl.beginQuery(gl.ANY_SAMPLES_PASSED, look.query);
      look.state = 'open';
    };
    mesh.onAfterRender = () => {
      if (look.state !== 'open') return;
      gl.endQuery(gl.ANY_SAMPLES_PASSED);
      look.state = 'asked';
    };
    return look;
  });
  let since = 0;

  function repair(how) {
    roots.geometry.dispose(); // three.js then hands all of it over again
    if (how === 'shader') roots.material.dispose();
  }
  return {
    report: judge.report,
    /** Call once a frame while the ship is seen from outside. */
    update(dt) {
      since += dt;
      if (looks.every(({ state }) => state === 'idle')) {
        if (since < EVERY_SECONDS) return;
        since = 0;
        for (const look of looks) look.state = 'wanted';
        return;
      }
      if (gl.isContextLost()) { for (const look of looks) Object.assign(look, { query: null, state: 'idle' }); return; }
      if (!looks.every(({ state, query }) => state === 'asked' && gl.getQueryParameter(query, gl.QUERY_RESULT_AVAILABLE))) return;
      const [hullSeen, rootsSeen] = looks.map((look) => {
        look.state = 'idle';
        return Boolean(gl.getQueryParameter(look.query, gl.QUERY_RESULT));
      });
      const advice = judge.add(hullSeen, rootsSeen);
      if (advice === 'data' || advice === 'shader') repair(advice);
    },
  };
}
