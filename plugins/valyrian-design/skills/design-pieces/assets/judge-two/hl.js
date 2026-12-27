/** Just enough colouring to read code by: comments, strings, numbers and keywords. Returns [kind, text] pairs. */
const WORDS = {
  python: 'and as assert async await break class continue def del elif else except False finally for from global if import in is lambda None nonlocal not or pass raise return True try while with yield',
  javascript: 'async await break case catch class const continue default delete do else export extends false finally for from function if import in instanceof let new null of return static super switch this throw true try typeof undefined var void while yield interface type enum implements readonly',
  bash: 'if then else elif fi for while do done case esac function in export local return',
  sql: 'select from where group by order join left right inner outer on as and or not null insert into values update set delete create table limit having distinct union with',
  json: 'true false null',
};
const ALIAS = { py: 'python', js: 'javascript', jsx: 'javascript', ts: 'javascript', tsx: 'javascript', typescript: 'javascript', sh: 'bash', shell: 'bash', zsh: 'bash', jsonl: 'json' };

export function highlight(code, lang = '') {
  const name = ALIAS[lang.toLowerCase()] ?? lang.toLowerCase();
  if (!Object.hasOwn(WORDS, name) || code.length > 20000) return [['', code]];
  const words = new Set(WORDS[name].split(' '));
  const comment = name === 'javascript' ? '\\/\\/[^\\n]*|\\/\\*[\\s\\S]*?(?:\\*\\/|$)' : name === 'sql' ? '--[^\\n]*' : name === 'json' ? '(?!)' : '(?<![\\w$])#[^\\n]*';
  const re = new RegExp(`(${comment})|("(?:[^"\\\\\\n]|\\\\.)*"?|'(?:[^'\\\\\\n]|\\\\.)*'?|\`(?:[^\`\\\\]|\\\\.)*\`?)|\\b(\\d+(?:\\.\\d+)?)\\b|([A-Za-z_]\\w*)`, 'g');
  const out = [];
  let from = 0;
  for (const m of code.matchAll(re)) {
    const kind = m[1] ? 'c' : m[2] ? 's' : m[3] ? 'n' : words.has(name === 'sql' ? m[4].toLowerCase() : m[4]) ? 'k' : '';
    if (!kind) continue;
    if (m.index > from) out.push(['', code.slice(from, m.index)]);
    out.push([kind, m[0]]);
    from = m.index + m[0].length;
  }
  if (from < code.length) out.push(['', code.slice(from)]);
  return out;
}
