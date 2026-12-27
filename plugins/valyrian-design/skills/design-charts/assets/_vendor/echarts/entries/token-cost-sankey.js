// Parts for token-cost-sankey. Written from the list of parts; run node build.mjs after editing.
import { use } from './_core.js';
import { install as SankeyChart } from 'echarts/lib/chart/sankey/install.js';
import { install as TooltipComponent } from 'echarts/lib/component/tooltip/install.js';
import { install as SVGRenderer } from 'echarts/lib/renderer/installSVGRenderer.js';

use([SankeyChart, TooltipComponent, SVGRenderer]);
export * from './_core.js';
