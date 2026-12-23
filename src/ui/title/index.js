// The words over the title sequence. A stand-in for now: only a Begin button.

/** Draws the text at the opacities in `title.text`. `root` is the #title element. */
export function createTitleScreen({ title }, root) {
  const begin = document.createElement('button');
  begin.textContent = 'Begin';
  begin.addEventListener('click', () => title.begin());
  root.append(begin);
  return {
    update() { begin.style.opacity = title.text.prompt; },
  };
}
