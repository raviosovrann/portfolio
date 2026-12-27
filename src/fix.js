// A small, real FIX 4.4 encoder and validator for New Order Single (35=D).
// Messages are shown with "|" where the wire format uses SOH (0x01).
const SOH = '\x01';
const bytes = (s) => new TextEncoder().encode(s);

export const checksum = (s) =>
  String(bytes(s).reduce((a, b) => a + b, 0) % 256).padStart(3, '0');

const stamp = (d) => d.toISOString().replace(/-/g, '').replace('T', '-').replace('Z', '');

export const FAULTS = ['none', 'checksum', 'length', 'symbol', 'quantity', 'price'];

export function encode({ side = '1', symbol = 'SPY', qty = 100, price = '', fault = 'none', seq = 1, now = new Date() }) {
  const t = stamp(now);
  const limit = price !== '' || fault === 'price';
  const body = [
    ['35', 'D'], ['49', 'VISITOR'], ['56', 'GATE'], ['34', seq], ['52', t],
    ['11', `ORD${seq}`],
    ...(fault === 'symbol' ? [] : [['55', symbol]]),
    ['54', side], ['60', t],
    ['38', fault === 'quantity' ? -Math.abs(Number(qty) || 100) : qty],
    ['40', limit ? '2' : '1'],
    ...(limit && fault !== 'price' ? [['44', price]] : []),
  ].map(([k, v]) => `${k}=${v}${SOH}`).join('');
  const length = bytes(body).length + (fault === 'length' ? 7 : 0);
  const head = `8=FIX.4.4${SOH}9=${length}${SOH}${body}`;
  let sum = checksum(head);
  if (fault === 'checksum') sum = String((Number(sum) + 13) % 256).padStart(3, '0');
  return `${head}10=${sum}${SOH}`.replaceAll(SOH, '|');
}

const fail = (tag, reason) => ({ ok: false, tag, reason });

export function validate(text) {
  let raw = text.trim().replaceAll('|', SOH);
  if (!raw) return fail(null, 'The message is empty.');
  if (!raw.endsWith(SOH)) raw += SOH;

  const fields = raw.slice(0, -1).split(SOH).map((f) => {
    const i = f.indexOf('=');
    return i < 1 ? [f, null] : [f.slice(0, i), f.slice(i + 1)];
  });
  const broken = fields.find(([k, v]) => !/^\d+$/.test(k) || v === null || v === '');
  if (broken) return fail(null, `“${broken[0] || 'Empty field'}” is not a valid tag=value field.`);

  if (fields[0][0] !== '8' || fields[0][1] !== 'FIX.4.4') return fail('8', 'Must begin with 8=FIX.4.4.');
  if (fields[1]?.[0] !== '9') return fail('9', 'Body length (9) must be the second field.');
  if (fields[2]?.[0] !== '35') return fail('35', 'Message type (35) must be the third field.');
  if (fields.at(-1)[0] !== '10') return fail('10', 'Checksum (10) must be the last field.');

  const seen = new Set();
  for (const [k] of fields) {
    if (seen.has(k)) return fail(k, `Tag ${k} appears more than once.`);
    seen.add(k);
  }

  const sumAt = raw.lastIndexOf(`${SOH}10=`) + 1;
  const bodyAt = raw.indexOf(SOH, raw.indexOf(`${SOH}9=`) + 1) + 1;
  const get = Object.fromEntries(fields);
  const length = bytes(raw.slice(bodyAt, sumAt)).length;
  if (get[9] !== String(length)) return fail('9', `Body length says ${get[9]}, but the body is ${length} bytes.`);
  const sum = checksum(raw.slice(0, sumAt));
  if (get[10] !== sum) return fail('10', `Checksum says ${get[10]}, but the bytes add up to ${sum}.`);

  if (get[35] !== 'D') return fail('35', 'This gate only accepts new orders (35=D).');
  const names = { 49: 'Sender', 56: 'Target', 34: 'Sequence number', 52: 'Sending time', 11: 'Order ID', 55: 'Symbol', 54: 'Side', 60: 'Transaction time', 38: 'Quantity', 40: 'Order type' };
  for (const [tag, name] of Object.entries(names)) {
    if (!(tag in get)) return fail(tag, `${name} (${tag}) is missing.`);
  }
  if (!['1', '2'].includes(get[54])) return fail('54', 'Side (54) must be 1 to buy or 2 to sell.');
  if (!/^\d+$/.test(get[38]) || Number(get[38]) <= 0) return fail('38', `Quantity ${get[38]} is not a positive whole number.`);
  if (!['1', '2'].includes(get[40])) return fail('40', 'Order type (40) must be 1 for market or 2 for limit.');
  if (get[40] === '2') {
    if (!('44' in get)) return fail('44', 'A limit order needs a price (44).');
    if (!/^\d+(\.\d+)?$/.test(get[44]) || Number(get[44]) <= 0) return fail('44', `Price ${get[44]} is not a positive number.`);
  }
  return { ok: true, tag: null, reason: 'Every check passed.' };
}

const SYMBOLS = ['AAPL', 'MSFT', 'SPY', 'QQQ', 'NVDA', 'JPM', 'IBM', 'KO', 'GE', 'F'];
const pick = (a) => a[Math.floor(Math.random() * a.length)];
let seq = 1;

export function randomOrder(bad) {
  const text = encode({
    side: pick(['1', '2']),
    symbol: pick(SYMBOLS),
    qty: (1 + Math.floor(Math.random() * 20)) * 100,
    price: Math.random() < 0.6 ? (20 + Math.random() * 400).toFixed(2) : '',
    fault: bad ? pick(FAULTS.slice(1)) : 'none',
    seq: seq++,
  });
  return { text, verdict: validate(text) };
}
