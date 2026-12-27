// Parts for scrubbable-line. Written from the list of parts; run node build.mjs after editing.
import { use } from './_core.js';
import { install as LineChart } from 'echarts/lib/chart/line/install.js';
import { install as ScatterChart } from 'echarts/lib/chart/scatter/install.js';
import { install as DataZoomComponent } from 'echarts/lib/component/dataZoom/install.js';
import { install as GridComponent } from 'echarts/lib/component/grid/install.js';
import { install as MarkLineComponent } from 'echarts/lib/component/marker/installMarkLine.js';
import { install as MarkPointComponent } from 'echarts/lib/component/marker/installMarkPoint.js';
import { install as SVGRenderer } from 'echarts/lib/renderer/installSVGRenderer.js';

use([LineChart, ScatterChart, DataZoomComponent, GridComponent, MarkLineComponent, MarkPointComponent, SVGRenderer]);
export * from './_core.js';
