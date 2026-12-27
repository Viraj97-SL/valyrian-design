// Parts for calendar-heatmap. Written from the list of parts; run node build.mjs after editing.
import { use } from './_core.js';
import { install as CustomChart } from 'echarts/lib/chart/custom/install.js';
import { install as CalendarComponent } from 'echarts/lib/component/calendar/install.js';
import { install as SVGRenderer } from 'echarts/lib/renderer/installSVGRenderer.js';

use([CustomChart, CalendarComponent, SVGRenderer]);
export * from './_core.js';
