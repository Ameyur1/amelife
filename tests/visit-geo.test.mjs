import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { addressKey, visitLocation } from '../public/admin/geo.js';

const data = JSON.parse(readFileSync('public/admin/geo-cn.json', 'utf8'));
const locate = record => visitLocation({ country: 'CN', ...record }, data);

test('the offline index has disjoint, ordered ranges and valid place references', () => {
  for (const list of [data.v4, data.v6]) {
    assert.ok(list.length > 1000);
    let previous;
    for (const [start, end, id] of list) {
      assert.ok(start <= end && (previous === undefined || previous < start));
      assert.ok(data.places[id]?.[0]);
      previous = end;
    }
  }
});

test('local lookup includes IPv4 range boundaries and handles compressed IPv6 and gaps', () => {
  for (const ip of ['1.0.1.0', '1.0.3.255']) {
    assert.deepEqual(locate({ ip }), { region: '福建省', city: '福州市', inferredRegion: true, inferredCity: true });
  }
  assert.equal(locate({ ip: '2001:250::1' }).region, '北京市');
  assert.equal(addressKey('2001:250::1'), addressKey('2001:0250:0:0:0:0:0:1'));
  for (const ip of ['192.0.2.1', '2001:db8::5', '1.0.4.0', '999.1.1.1', 'bad::ip', null]) {
    assert.deepEqual(locate({ ip }), { region: '', city: '' });
  }
});

test('same-name cities need province or matching IP evidence, conflicts stay separate', () => {
  assert.equal(locate({ city: 'Fuzhou' }).city, 'Fuzhou');
  assert.equal(locate({ city: 'Fuzhou', region: 'Jiangxi' }).city, '抚州市');
  assert.equal(locate({ city: 'Fuzhou', ip: '1.0.1.1' }).city, '福州市');
  assert.deepEqual(locate({ region: 'CN-GD', city: 'Shenzhen', ip: '1.0.1.1' }),
    { region: '广东省', city: '深圳市', alternative: '福建省 · 福州市' });
  assert.equal(locate({ region: '44', ip: '1.0.8.1' }).city, '广州市');
  assert.equal(locate({ region: 'GD', ip: '1.0.1.1' }).city, '');
  assert.equal(locate({ region: 'Shaanxi', city: "Xi'an" }).city, '西安市');
});

test('no index, non-Chinese visitors and rows without IP retain Cloudflare fields', () => {
  assert.deepEqual(visitLocation({country: 'CN', region: 'GD', city: 'Shenzhen'}, null),
    { region: '广东省', city: 'Shenzhen' });
  assert.deepEqual(locate({ country: 'JP', region: 'Tokyo', city: 'Tokyo', ip: '1.0.1.1' }),
    { region: 'Tokyo', city: 'Tokyo' });
  assert.deepEqual(locate({ ip: null, region: null, city: null }), { region: '', city: '' });
});
