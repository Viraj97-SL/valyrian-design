// Parts for broken-axis-bars. Written from the list of parts; run node build.mjs after editing.
import { use } from './_core.js';
import { install as BarChart } from 'echarts/lib/chart/bar/install.js';
import { install as GridComponent } from 'echarts/lib/component/grid/install.js';
import { installAxisBreak as AxisBreak } from 'echarts/lib/component/axis/installBreak.js';
import { install as SVGRenderer } from 'echarts/lib/renderer/installSVGRenderer.js';

use([BarChart, GridComponent, AxisBreak, SVGRenderer]);
export * from './_core.js';
