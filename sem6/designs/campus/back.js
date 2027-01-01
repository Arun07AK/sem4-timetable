// One step back closes what is open. Whoever opens something takes a step; whoever closes it gives the step back with the function it got.
import { isPreview } from '../../core/app.js';

const steps = []; let ours = 0;
export function step(onBack) {
  if (isPreview) return () => {}; const s = { onBack }; steps.push(s); history.pushState({ step: steps.length }, '');
  return () => { const i = steps.indexOf(s); if (i < 0) return; steps.splice(i, 1); ours++; history.back(); };
}
addEventListener('popstate', () => { if (ours) { ours--; return; } steps.pop()?.onBack(); });
