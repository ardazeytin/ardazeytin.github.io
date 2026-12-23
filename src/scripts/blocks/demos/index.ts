import type { View } from '../shared';
import { batch } from './batch';
import { crew } from './crew';
import { demoView } from './kit';
import { saber } from './saber';
import { stack } from './stack';

const demos = { stack, saber, batch, crew };
/** The four live demos under "What I can take on". */
export const demo = (stage: HTMLElement, wake: () => void): View => demoView(stage, wake, demos[stage.dataset.name as keyof typeof demos]);
