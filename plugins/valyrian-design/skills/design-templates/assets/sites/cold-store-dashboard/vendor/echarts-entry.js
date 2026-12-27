// Only the parts this page uses. Rebuild (see site.json) after changing this list.
export { init, use, connect, registerTheme } from 'echarts/core';
import { use } from 'echarts/core';
import { HeatmapChart, LineChart, ScatterChart, SankeyChart, CustomChart } from 'echarts/charts';
import { GridComponent, TooltipComponent, VisualMapComponent, MarkAreaComponent, MarkLineComponent, BrushComponent, ToolboxComponent, DataZoomInsideComponent, AriaComponent } from 'echarts/components';
import { SVGRenderer } from 'echarts/renderers';
use([HeatmapChart, LineChart, ScatterChart, SankeyChart, CustomChart, GridComponent, TooltipComponent, VisualMapComponent, MarkAreaComponent, MarkLineComponent, BrushComponent, ToolboxComponent, DataZoomInsideComponent, AriaComponent, SVGRenderer]);
