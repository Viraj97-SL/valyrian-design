// Parts for reply-beeswarm. Written from the list of parts; run node build.mjs after editing.
import { use } from './_core.js';
import { install as ScatterChart } from 'echarts/lib/chart/scatter/install.js';
import { install as GridComponent } from 'echarts/lib/component/grid/install.js';
import { install as MarkLineComponent } from 'echarts/lib/component/marker/installMarkLine.js';
import { installScatterJitter as ScatterJitter } from 'echarts/lib/chart/scatter/install.js';
import { install as CanvasRenderer } from 'echarts/lib/renderer/installCanvasRenderer.js';

use([ScatterChart, GridComponent, MarkLineComponent, ScatterJitter, CanvasRenderer]);
export * from './_core.js';
