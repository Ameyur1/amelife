// Generate a local, admin-only mainland China province/city lookup. No visitor data is used.
import { readFileSync, writeFileSync } from 'node:fs';
import { resolve, join } from 'node:path';
import { createRequire } from 'node:module';
import { addressKey, provinceName } from '../public/admin/geo.js';

const dir = resolve(process.argv[2]);
const { pinyin } = createRequire(join(dir, 'package.json'))('pinyin-pro');
const places = [];
const ids = new Map();

function placeId(region, city) {
  const key = region + '|' + city;
  if (!ids.has(key)) {
    const roman = pinyin(city.replace(/市$/, ''), { toneType: 'none', separator: '' }).toLowerCase();
    ids.set(key, places.length);
    places.push([region, city, roman]);
  }
  return ids.get(key);
}

function ranges(version) {
  const rows = readFileSync(join(dir, 'ipv' + version + '_source.txt'), 'utf8').split(/\r?\n/);
  const result = [];
  for (const row of rows) {
    if (!row.endsWith('|CN')) continue;
    const [from, to, , region, city] = row.split('|');
    if (!region || provinceName(region) !== region) continue;
    const town = /^(?:[\u4e00-\u9fff]+(?:市|地区|盟))$/.test(city) ? city : '';
    const start = addressKey(from), end = addressKey(to);
    const last = result.at(-1);
    if (start === null || end === null || start > end || (last && last[1] >= start)) throw new Error(row);
    const id = placeId(region, town);
    const number = v => version === 4 ? BigInt(v) : BigInt('0x' + v);
    if (last && last[2] === id && number(last[1]) + 1n === number(start)) last[1] = end;
    else result.push([start, end, id]);
  }
  return result;
}

const output = { places, v4: ranges(4), v6: ranges(6) };
writeFileSync('public/admin/geo-cn.json', JSON.stringify(output) + '\n');
