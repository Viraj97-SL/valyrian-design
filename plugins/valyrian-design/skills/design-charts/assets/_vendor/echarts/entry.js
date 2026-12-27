// What the ten charts need, and nothing else. Edit, then run: node build.mjs
import * as echarts from 'echarts/core';
import {
  BarChart, CandlestickChart, ChordChart, CustomChart, HeatmapChart, LineChart,
  ParallelChart, SankeyChart, ScatterChart, SunburstChart, TreemapChart,
} from 'echarts/charts';
import {
  AriaComponent, BrushComponent, CalendarComponent, DataZoomComponent, GraphicComponent,
  GridComponent, MarkAreaComponent, MarkLineComponent, MarkPointComponent, MatrixComponent,
  ParallelComponent, TooltipComponent, VisualMapComponent,
} from 'echarts/components';
import { AxisBreak, LabelLayout, ScatterJitter, UniversalTransition } from 'echarts/features';
import { CanvasRenderer, SVGRenderer } from 'echarts/renderers';

echarts.use([
  BarChart, CandlestickChart, ChordChart, CustomChart, HeatmapChart, LineChart,
  ParallelChart, SankeyChart, ScatterChart, SunburstChart, TreemapChart,
  AriaComponent, BrushComponent, CalendarComponent, DataZoomComponent, GraphicComponent,
  GridComponent, MarkAreaComponent, MarkLineComponent, MarkPointComponent, MatrixComponent,
  ParallelComponent, TooltipComponent, VisualMapComponent,
  AxisBreak, LabelLayout, ScatterJitter, UniversalTransition,
  CanvasRenderer, SVGRenderer,
]);

export const { init, registerTheme, use, graphic, connect, version } = echarts;
