import { test } from 'node:test';
import { strict as assert } from 'node:assert';
import { LANGUAGES, MESSAGES, resolveLanguage, supportedLanguage } from '../src/i18n/locales';
test('language resolution respects choice, SDK, browser, regional tags and English fallback', () => {
  assert.equal(resolveLanguage('de', 'fr', 'it'), 'de');
  assert.equal(resolveLanguage(null, 'fr-CA', 'it-IT'), 'fr');
  assert.equal(resolveLanguage(null, 'ja', 'tr-TR'), 'en');
  assert.equal(resolveLanguage(null, null, 'ja'), 'en');
  assert.equal(supportedLanguage('ES_mx'), 'es');
  assert.equal(supportedLanguage({}), null);
});
test('every translation has content and preserves all interpolation placeholders', () => {
  assert.equal(LANGUAGES.length, 7);
  const placeholders = (s: string) => [...s.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort();
  for (const [key, translations] of Object.entries(MESSAGES)) {
    assert.equal(translations.length, LANGUAGES.length - 1);
    translations.forEach((value, index) => {
      assert.ok(value.trim().length > 0, `${LANGUAGES[index + 1]}: ${key}`);
      assert.deepEqual(placeholders(value), placeholders(key), `${LANGUAGES[index + 1]}: ${key}`);
    });
  }
});
