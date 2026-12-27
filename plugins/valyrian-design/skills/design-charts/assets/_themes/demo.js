// The demo pages: load data.json, mount, and let ?theme=, ?mode= and ?state= show the other cases.
export async function demo(mount) {
  const query = new URLSearchParams(location.search);
  const options = { frame: query.get('frame') !== '0', mode: query.get('mode') ?? 'light', theme: query.get('theme') ?? undefined, state: query.get('state') ?? undefined };
  const chart = mount(document.getElementById('chart'), options);
  window.chart = chart;
  const state = query.get('state');
  if (state === 'loading') return;
  if (state === 'empty') return chart.update(null);
  if (state === 'error') return chart.update({ broken: true });
  try {
    const response = await fetch('data.json');
    if (!response.ok) throw new Error(`data.json answered ${response.status}`);
    chart.update(await response.json());
  } catch (error) {
    chart.update({ failed: error.message });
  }
}
