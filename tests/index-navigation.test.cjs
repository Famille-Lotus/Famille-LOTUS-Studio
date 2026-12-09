const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { test } = require('node:test');
const vm = require('node:vm');

const html = readFileSync(process.env.LOTUS_INDEX || join(__dirname, '..', 'index.html'), 'utf8');
const script = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].at(-1)[1];
const ids = ['ia', 'culture', 'habitat', 'protection', 'match'];

function element() {
  return {
    hidden: true,
    event: {},
    attr: {},
    addEventListener(name, listener) { this.event[name] = listener; },
    setAttribute(key, value) { this.attr[key] = value; },
    getAttribute(key) { return this.attr[key]; },
    removeAttribute(key) { delete this.attr[key]; },
    cloneNode() { return element(); },
    replaceWith(replacement) { this.replacement = replacement; },
    focus() { this.focused = true; }
  };
}

function studio(decompress = DecompressionStream, logoReady = true) {
  const elements = new Map();
  const getElementById = id => {
    if (!elements.has(id)) elements.set(id, element());
    return elements.get(id);
  };
  const buttons = ids.map(app => Object.assign(element(), { dataset: { app } }));
  const map = Object.assign(element(), { complete: logoReady, naturalWidth: logoReady ? 1254 : 0 });
  const navigation = getElementById('applications');
  const classes = new Set(['map-unavailable']);
  navigation.classList = { toggle(name, enabled) {
    if (enabled) classes.add(name); else classes.delete(name);
  }};
  const sandbox = vm.createContext({
    Blob, Response, atob, DecompressionStream: decompress, matchMedia: () => ({}),
    document: {
      getElementById,
      querySelectorAll: () => buttons,
      querySelector: selector => selector === '.lotus-map'
        ? map
        : buttons.find(button => button.attr['aria-pressed'] === 'true')
    }
  });
  vm.runInContext(script, sandbox);
  return { buttons, getElementById, sandbox, map, classes };
}

test('les cinq aperçus LOTUS s’ouvrent et rendent le focus à leur entrée', async () => {
  const { buttons, getElementById, sandbox } = studio();
  for (const button of buttons) {
    await button.event.click();
    const frame = vm.runInContext('frame', sandbox);
    assert.equal(frame.hidden, false);
    assert.match(frame.srcdoc, /<html\b/i);
    assert.equal(button.attr['aria-pressed'], 'true');
    assert.match(getElementById('original').href, /^https:\/\/famille-lotus\.github\.io\//);
    getElementById('return-to-studio').event.click();
    assert.equal(vm.runInContext('frame.hidden', sandbox), true);
    assert.equal(getElementById('original').hidden, true);
    assert.equal(button.attr['aria-pressed'], 'false');
    assert.equal(button.focused, true);
  }
});

test('la version historique reste accessible quand la décompression échoue', async () => {
  const { buttons, getElementById, sandbox } = studio(failingDecompression);
  await buttons[0].event.click();
  assert.equal(vm.runInContext('frame.hidden', sandbox), true);
  assert.equal(getElementById('original').hidden, false);
  assert.match(getElementById('status').textContent, /Aperçu indisponible/);
});

function failingDecompression() {
  throw new Error('Décompression indisponible');
}

test('revenir pendant le chargement ne rouvre pas l’aperçu', async () => {
  const { buttons, getElementById, sandbox } = studio();
  const pending = buttons[0].event.click();
  getElementById('return-to-studio').event.click();
  await pending;
  assert.equal(vm.runInContext('frame.hidden', sandbox), true);
  assert.equal(getElementById('status').textContent, 'Choisissez une application.');
});

test('un changement rapide de module garde le dernier aperçu et ses autorisations', async () => {
  const { buttons, getElementById, sandbox } = studio();
  const assistant = buttons[0];
  const match = buttons[4];

  await assistant.event.click();
  const assistantFrame = vm.runInContext('frame', sandbox);
  assert.equal(assistantFrame.attr.allow, 'microphone; geolocation');

  const pendingAssistant = assistant.event.click();
  const pendingMatch = match.event.click();
  await Promise.all([pendingAssistant, pendingMatch]);

  const matchFrame = vm.runInContext('frame', sandbox);
  assert.match(matchFrame.title, /Match/);
  assert.equal(matchFrame.attr.allow, "microphone 'none'; geolocation 'none'");
  assert.equal(assistant.attr['aria-pressed'], 'false');
  assert.equal(match.attr['aria-pressed'], 'true');
  assert.match(getElementById('original').href, /Famille-Lotus-Match\//);
});

test('les cinq applications restent accessibles quand le visuel est indisponible', async () => {
  const { map, classes, buttons, getElementById } = studio(DecompressionStream, false);
  assert.ok(html.includes('id="applications" class="map-unavailable"'));
  assert.ok(classes.has('map-unavailable'));
  map.complete = true;
  map.event.error();
  assert.ok(classes.has('map-unavailable'));
  for (const button of buttons) {
    await button.event.click();
    assert.equal(button.attr['aria-pressed'], 'true');
    getElementById('return-to-studio').event.click();
    assert.ok(button.focused);
  }
  map.naturalWidth = 1254;
  map.event.load();
  assert.equal(classes.has('map-unavailable'), false);
  const cached = studio();
  assert.equal(cached.classes.has('map-unavailable'), false);
});

test('quitter une application retire immédiatement son cadre et ses autorisations, même si le nouvel aperçu échoue', async () => {
  let fail = false;
  function controlledDecompression(format) {
    if (fail) throw new Error('Décompression indisponible');
    return new DecompressionStream(format);
  }
  const { buttons, getElementById, sandbox } = studio(controlledDecompression);
  await buttons[0].event.click();
  const assistantFrame = vm.runInContext('frame', sandbox);
  assert.equal(assistantFrame.attr.allow, 'microphone; geolocation');
  fail = true;
  const pending = buttons[4].event.click();
  const emptyFrame = vm.runInContext('frame', sandbox);
  assert.notEqual(emptyFrame, assistantFrame);
  assert.equal(assistantFrame.replacement, emptyFrame);
  assert.equal(emptyFrame.attr.allow, "microphone 'none'; geolocation 'none'");
  assert.equal(emptyFrame.hidden, true);
  await pending;
  assert.equal(vm.runInContext('frame', sandbox), emptyFrame);
  assert.equal(getElementById('original').hidden, false);
  assert.match(getElementById('status').textContent, /Aperçu indisponible/);
});
