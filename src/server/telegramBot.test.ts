import test from 'node:test';
import assert from 'node:assert/strict';
import {
  BTN_LOCATION,
  BTN_OPEN_APP,
  BTN_PRICES_HOURS,
  buildReplyKeyboard,
  formatOrderReceiptHtml,
  parseMiniAppOrderPayload,
} from './telegramBot.ts';

test('buildReplyKeyboard includes Mini App WebApp button and menu buttons', () => {
  const url = 'https://example.run.app/fresh_drop_mini_app.html';
  const kb = buildReplyKeyboard(url);
  assert.equal(kb.resize_keyboard, true);
  assert.equal(kb.keyboard[0][0].text, BTN_OPEN_APP);
  assert.deepEqual(kb.keyboard[0][0].web_app, { url });
  assert.equal(kb.keyboard[1][0].text, BTN_PRICES_HOURS);
  assert.equal(kb.keyboard[1][1].text, BTN_LOCATION);
});

test('parseMiniAppOrderPayload parses valid JSON and formats HTML receipt', () => {
  const raw = JSON.stringify({
    machine: 'W2',
    slot: '18:00',
    cart: [
      {
        id: 'standard_wash',
        name: 'Standard Wash (8–10 kg)',
        qty: 1,
        unit_price: 4.0,
        line_total: 4.0,
      },
    ],
    addons: [
      { id: 'detergent_pod', name: 'Detergent Pod', price: 1.0 },
      { id: 'personal_locker', name: 'Personal Locker', price: 0.0 },
    ],
    promo_code: 'FRESH50',
    discount: 2.0,
    subtotal: 5.0,
    total: 3.0,
    locker_pin: '4829',
  });

  const payload = parseMiniAppOrderPayload(raw);
  const receipt = formatOrderReceiptHtml(payload);

  assert.match(receipt, /Reserved Machine:<\/b> W2/);
  assert.match(receipt, /Arrival Window:<\/b> 18:00/);
  assert.match(receipt, /#4829/);
  assert.match(receipt, /Detergent Pod \(\$1\.00\)/);
  assert.match(receipt, /Personal Locker \(Free\)/);
  assert.match(receipt, /Total Due:<\/b> \$3\.00/);
});

test('parseMiniAppOrderPayload rejects malformed or empty payloads', () => {
  assert.throws(() => parseMiniAppOrderPayload('{not-json'));
  assert.throws(() => parseMiniAppOrderPayload(JSON.stringify({ machine: 'W1', cart: [] })));
});

test('formatOrderReceiptHtml escapes HTML characters in payload fields', () => {
  const payload = parseMiniAppOrderPayload(
    JSON.stringify({
      machine: '<script>W1</script>',
      slot: '18:00',
      cart: [{ id: 'w', name: 'Wash & Dry <Test>', qty: 1, unit_price: 4, line_total: 4 }],
      addons: [],
      discount: 0,
      subtotal: 4,
      total: 4,
      locker_pin: '1234',
    }),
  );
  const receipt = formatOrderReceiptHtml(payload);
  assert.equal(receipt.includes('<script>'), false);
  assert.match(receipt, /&lt;script&gt;W1&lt;\/script&gt;/);
  assert.match(receipt, /Wash &amp; Dry &lt;Test&gt;/);
});
