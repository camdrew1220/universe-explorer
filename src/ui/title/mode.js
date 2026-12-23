/** How the title opens for this visitor. @returns {'intro'|'cathedral'|'calm'} */
export function startMode(settings) {
  if (settings.get('reducedMotion')) return 'calm';
  return settings.get('introSeen') ? 'cathedral' : 'intro';
}
