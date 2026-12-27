// Parts for latency-heatmap. Written from the list of parts; run node build.mjs after editing.
import { use } from './_core.js';
import { install as CustomChart } from 'echarts/lib/chart/custom/install.js';
import { install as LineChart } from 'echarts/lib/chart/line/install.js';
import { install as GridComponent } from 'echarts/lib/component/grid/install.js';
import { install as MarkLineComponent } from 'echarts/lib/component/marker/installMarkLine.js';
import { install as CanvasRenderer } from 'echarts/lib/renderer/installCanvasRenderer.js';

use([CustomChart, LineChart, GridComponent, MarkLineComponent, CanvasRenderer]);
export * from './_core.js';
