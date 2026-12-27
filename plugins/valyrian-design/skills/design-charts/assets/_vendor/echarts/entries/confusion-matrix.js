// Parts for confusion-matrix. Written from the list of parts; run node build.mjs after editing.
import { use } from './_core.js';
import { install as CustomChart } from 'echarts/lib/chart/custom/install.js';
import { install as MatrixComponent } from 'echarts/lib/component/matrix/install.js';
import { install as SVGRenderer } from 'echarts/lib/renderer/installSVGRenderer.js';

use([CustomChart, MatrixComponent, SVGRenderer]);
export * from './_core.js';
