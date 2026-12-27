import assert from 'node:assert/strict';
import { test } from 'node:test';
import { fold, matches, slug } from '../../../../../plugins/valyrian-design/skills/design-pieces/assets/card-index/search.js';

test('search ignores case and accents and needs every word', () => {
  assert.ok(matches('Returns Can I return a Café table?', 'cafe RETURN'));
  assert.ok(matches('Gibt es eine Straße? Größe', 'strasse grosse'));
  assert.ok(!matches('Where do you deliver?', 'deliver abroad'));
  assert.ok(matches('anything', '   '));
});
test('ids are safe and unique', () => {
  const taken = new Set();
  assert.equal(slug('Can I return it?', taken), 'can-i-return-it');
  assert.equal(slug('Can I return it?', taken), 'can-i-return-it-2');
  assert.equal(slug('???', taken), 'card');
  assert.ok(slug('Wie lange dauert die Lieferung einer Sonderanfertigung nach Österreich?', taken).length <= 48);
  assert.equal(fold('Éléphant'), 'elephant');
});
