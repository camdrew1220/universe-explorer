// Heavy preparation, a little in each frame: baking clouds, uploading pictures, laying out stars.
//
// A job is a list of small pieces, each with a rough cost: for drawing, how many times a
// texture is read, and for other work a figure that takes about as long. A frame takes as many
// pieces as fit its allowance, and none at all while the graphics card is still busy with the
// ones before, so a slow computer takes longer instead of stopping.

const FLYING = 9e6; // a millisecond or two on a laptop's graphics card
const WAITING = 28e6; // while the place being made is all there is to wait for

const ALONE_MS = 250; // with no frames for this long (paused, hidden, a check), it carries on by itself

export function createWork(gl = null) {
  const jobs = [];
  let fence = null;
  let ranAt = 0;
  let timer = 0;

  /** Is the graphics card done with the last pieces? */
  function free() {
    if (!fence) return true;
    if (gl.getSyncParameter(fence, gl.SYNC_STATUS) !== gl.SIGNALED && !gl.isContextLost()) return false;
    gl.deleteSync(fence);
    fence = null;
    return true;
  }
  function finish(job, error) {
    jobs.splice(jobs.indexOf(job), 1);
    if (error) job.reject(error);
    else job.resolve();
  }

  /** Jobs must finish even while no frames are drawn. */
  function watch() {
    if (timer || !jobs.length) return;
    timer = setTimeout(() => {
      timer = 0;
      if (performance.now() - ranAt > ALONE_MS) run(true, true);
      watch();
    }, performance.now() - ranAt > ALONE_MS ? 0 : ALONE_MS);
  }
  function run(waiting = false, alone = false) {
    if (!alone) ranAt = performance.now();
    if (!jobs.length || !free()) return;
    let left = waiting ? WAITING : FLYING;
    while (jobs.length && left > 0) {
      const [job] = jobs;
      try {
        const { value, done } = job.pieces.next();
        if (done) finish(job);
        else left -= value;
      } catch (error) {
        finish(job, error);
      }
    }
    if (gl) {
      fence = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
    }
  }

  return {
    get busy() { return jobs.length > 0; },
    /** Names of what is being made, for ?bench. */
    get names() { return jobs.map(({ name }) => name); },
    /**
     * @param pieces an iterator; each `next()` does one piece and yields its cost
     * @returns {Promise} settles when the last piece is done
     */
    add(name, pieces) {
      return new Promise((resolve, reject) => {
        jobs.push({ name, pieces, resolve, reject });
        watch();
      });
    },
    /** Call once a frame. @param waiting true if nothing else needs the graphics card much */
    run: (waiting = false) => run(waiting),
  };
}
