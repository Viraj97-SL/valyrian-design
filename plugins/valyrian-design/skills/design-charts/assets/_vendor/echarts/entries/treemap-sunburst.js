// Parts for treemap-sunburst. Written from the list of parts; run node build.mjs after editing.
import { use } from './_core.js';
import { install as SunburstChart } from 'echarts/lib/chart/sunburst/install.js';
import { install as TreemapChart } from 'echarts/lib/chart/treemap/install.js';
import { installUniversalTransition as UniversalTransition } from 'echarts/lib/animation/universalTransition.js';
import { install as SVGRenderer } from 'echarts/lib/renderer/installSVGRenderer.js';

use([SunburstChart, TreemapChart, UniversalTransition, SVGRenderer]);
export * from './_core.js';
