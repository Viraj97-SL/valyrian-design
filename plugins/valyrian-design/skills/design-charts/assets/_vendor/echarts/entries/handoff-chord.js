// Parts for handoff-chord. Written from the list of parts; run node build.mjs after editing.
import { use } from './_core.js';
import { install as ChordChart } from 'echarts/lib/chart/chord/install.js';
import { install as TooltipComponent } from 'echarts/lib/component/tooltip/install.js';
import { install as SVGRenderer } from 'echarts/lib/renderer/installSVGRenderer.js';

use([ChordChart, TooltipComponent, SVGRenderer]);
export * from './_core.js';
