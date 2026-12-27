// The rules and the queue, free of the page so that they can be tested on their own.
// Checking here only saves the person time: YOUR SERVER MUST CHECK TYPE AND SIZE AGAIN.

export const bytes = (n) => (n < 1000 ? `${n} B` : n < 1e6 ? `${Math.round(n / 1000)} KB` : `${(n / 1e6).toFixed(1)} MB`);

/** Words saying why a file is refused, or ''. `accept` is as on the input: ".pdf,.png,image/*". */
export function refuse(file, { accept = '', maxBytes = Infinity } = {}) {
  const rules = accept.split(',').map((s) => s.trim().toLowerCase()).filter(Boolean), name = file.name.toLowerCase(), type = (file.type ?? '').toLowerCase();
  const fits = !rules.length || rules.some((r) => (r.startsWith('.') ? name.endsWith(r) : r.endsWith('/*') ? type.startsWith(r.slice(0, -1)) : type === r));
  if (!fits) return `${file.name} was not added. Use ${rules.map((r) => r.replace(/^\./, '').toUpperCase()).filter((r) => r !== 'JPEG').join(', ')}.`;
  if (file.size > maxBytes) return `${file.name} was not added. It is ${bytes(file.size)} and the most is ${bytes(maxBytes)}.`;
  if (file.size === 0) return `${file.name} was not added. It is empty.`;
  return '';
}

const same = (a, b) => a.name === b.name && a.size === b.size && a.lastModified === b.lastModified;

/**
 * A list of files in the person's order, sent a few at a time.
 * upload(file, { progress(sentBytes), signal }) resolves with whatever the form should carry.
 * Without `upload` the files simply wait to go with the form.
 */
export function createQueue({ upload, accept, maxBytes, maxFiles = Infinity, parallel = 2, onChange = () => {} } = {}) {
  const items = [];
  let next = 1;
  const changed = (item, what) => onChange(item, what);
  async function send(item) {
    const control = new AbortController();
    Object.assign(item, { state: 'sending', sent: 0, error: '', control });
    changed(item, 'sending');
    try {
      const value = await upload(item.file, { signal: control.signal, progress: (n) => { if (item.control === control && !control.signal.aborted) { item.sent = Math.min(n, item.file.size); changed(item, 'progress'); } } });
      if (item.control !== control || control.signal.aborted) return;
      Object.assign(item, { state: 'done', sent: item.file.size, value });
      changed(item, 'done');
    } catch (error) {
      if (item.control !== control || control.signal.aborted) return;
      Object.assign(item, { state: 'failed', error: error?.message || 'It did not arrive.' });
      changed(item, 'failed');
    }
    pump();
  }
  function pump() {
    if (!upload) return;
    let free = parallel - items.filter((i) => i.state === 'sending').length;
    for (const item of items) { if (free <= 0) break; if (item.state === 'waiting') { free--; send(item); } }
  }
  const find = (id) => items.find((i) => i.id === id);
  return {
    items,
    /** Returns the words for every file that was not taken. */
    add(files) {
      const refused = [];
      for (const file of files) {
        const why = refuse(file, { accept, maxBytes }) || (items.some((i) => same(i.file, file)) ? `${file.name} is already in the list.` : '') || (items.length >= maxFiles ? `${file.name} was not added. ${maxFiles} files is the most.` : '');
        if (why) { refused.push(why); continue; }
        const item = { id: next++, file, state: upload ? 'waiting' : 'ready', sent: 0, error: '' };
        items.push(item); changed(item, 'added');
      }
      pump();
      return refused;
    },
    /** Stops a file on its way and takes it off the list. */
    remove(id) {
      const at = items.findIndex((i) => i.id === id);
      if (at < 0) return;
      const [item] = items.splice(at, 1);
      item.control?.abort();
      changed(item, 'removed'); pump();
    },
    retry(id) { const item = find(id); if (item?.state === 'failed') { item.state = 'waiting'; item.error = ''; changed(item, 'waiting'); pump(); } },
    move(id, by) {
      const at = items.findIndex((i) => i.id === id), to = at + by;
      if (at < 0 || to < 0 || to >= items.length) return false;
      [items[at], items[to]] = [items[to], items[at]];
      changed(items[to], 'moved');
      return true;
    },
    clear() { for (const item of items) item.control?.abort(); items.length = 0; changed(null, 'cleared'); },
  };
}
