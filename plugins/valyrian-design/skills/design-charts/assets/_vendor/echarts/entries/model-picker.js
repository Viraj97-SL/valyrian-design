// Parts for model-picker. Written from the list of parts; run node build.mjs after editing.
import { use } from './_core.js';
import { install as ParallelChart } from 'echarts/lib/chart/parallel/install.js';
import { install as ParallelComponent } from 'echarts/lib/component/parallel/install.js';
import { install as SVGRenderer } from 'echarts/lib/renderer/installSVGRenderer.js';

use([ParallelChart, ParallelComponent, SVGRenderer]);
export * from './_core.js';
