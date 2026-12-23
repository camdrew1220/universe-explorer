// Gets shaders ready ahead of time. Where the browser can do that in the
// background it does; elsewhere they compile now, without a warning.

export function compile(renderer, scene, camera, target = renderer.getRenderTarget()) {
  const before = renderer.getRenderTarget();
  renderer.setRenderTarget(target); // shaders depend on what they are drawn into
  const parallel = renderer.getContext().getExtension('KHR_parallel_shader_compile');
  const done = parallel ? renderer.compileAsync(scene, camera) : Promise.resolve(renderer.compile(scene, camera));
  renderer.setRenderTarget(before);
  return done;
}
