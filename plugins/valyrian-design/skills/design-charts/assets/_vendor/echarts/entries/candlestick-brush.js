// Parts for candlestick-brush. Written from the list of parts; run node build.mjs after editing.
import { use } from './_core.js';
import { install as BarChart } from 'echarts/lib/chart/bar/install.js';
import { install as CandlestickChart } from 'echarts/lib/chart/candlestick/install.js';
import { install as BrushComponent } from 'echarts/lib/component/brush/install.js';
import { install as GridComponent } from 'echarts/lib/component/grid/install.js';
import { install as MarkPointComponent } from 'echarts/lib/component/marker/installMarkPoint.js';
import { install as SVGRenderer } from 'echarts/lib/renderer/installSVGRenderer.js';

use([BarChart, CandlestickChart, BrushComponent, GridComponent, MarkPointComponent, SVGRenderer]);
export * from './_core.js';
