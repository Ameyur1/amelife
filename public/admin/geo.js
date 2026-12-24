// Cloudflare supplies province names or ISO 3166-2 subdivision codes.
const provinces = [
  ['BJ', '11', 'Beijing', '北京市'], ['TJ', '12', 'Tianjin', '天津市'],
  ['HE', '13', 'Hebei', '河北省'], ['SX', '14', 'Shanxi', '山西省'],
  ['NM', '15', 'Inner Mongolia', '内蒙古', 'Nei Mongol'],
  ['LN', '21', 'Liaoning', '辽宁省'], ['JL', '22', 'Jilin', '吉林省'],
  ['HL', '23', 'Heilongjiang', '黑龙江省'], ['SH', '31', 'Shanghai', '上海市'],
  ['JS', '32', 'Jiangsu', '江苏省'], ['ZJ', '33', 'Zhejiang', '浙江省'],
  ['AH', '34', 'Anhui', '安徽省'], ['FJ', '35', 'Fujian', '福建省'],
  ['JX', '36', 'Jiangxi', '江西省'], ['SD', '37', 'Shandong', '山东省'],
  ['HA', '41', 'Henan', '河南省'], ['HB', '42', 'Hubei', '湖北省'],
  ['HN', '43', 'Hunan', '湖南省'], ['GD', '44', 'Guangdong', '广东省'],
  ['GX', '45', 'Guangxi', '广西'], ['HI', '46', 'Hainan', '海南省'],
  ['CQ', '50', 'Chongqing', '重庆市'], ['SC', '51', 'Sichuan', '四川省'],
  ['GZ', '52', 'Guizhou', '贵州省'], ['YN', '53', 'Yunnan', '云南省'],
  ['XZ', '54', 'Tibet', '西藏', 'Xizang'], ['SN', '61', 'Shaanxi', '陕西省'],
  ['GS', '62', 'Gansu', '甘肃省'], ['QH', '63', 'Qinghai', '青海省'],
  ['NX', '64', 'Ningxia', '宁夏'], ['XJ', '65', 'Xinjiang', '新疆'],
];

function key(value) {
  return value.toLowerCase().replace(/^cn-/, '').replace(/ (province|shi|sheng|city)$/, '')
    .replace(/[省市]$/, '').replace(/[\s'’-]/g, '');
}

export function provinceName(raw) {
  const name = key(raw);
  return provinces.find(row => row.some(alias => key(alias) === name))?.[3];
}

// Sort IPv6 numerically by expanding the canonical address to 32 hex digits.
export function addressKey(ip) {
  if (!ip.includes(':')) {
    const octets = ip.split('.');
    if (octets.length !== 4 || octets.some(v => !/^\d{1,3}$/.test(v) || Number(v) > 255)) return null;
    return octets.reduce((n, part) => n * 256 + Number(part), 0);
  }
  if (!/^[a-f0-9:.]+$/i.test(ip)) return null;
  try {
    const address = new URL('http://[' + ip + ']/').hostname.slice(1, -1);
    const [left, right] = address.split('::');
    const a = left ? left.split(':') : [];
    const b = right ? right.split(':') : [];
    return [...a, ...Array(8 - a.length - b.length).fill('0'), ...b].map(v => v.padStart(4, '0')).join('');
  } catch {
    return null;
  }
}

function lookup(ip, data) {
  const address = addressKey(ip);
  if (address === null) return null;
  const ranges = typeof address === 'number' ? data.v4 : data.v6;
  let lo = 0, hi = ranges.length - 1;
  while (lo <= hi) {
    const mid = (lo + hi) >>> 1;
    const [start, end, place] = ranges[mid];
    if (address < start) hi = mid - 1;
    else if (address > end) lo = mid + 1;
    else return data.places[place];
  }
  return null;
}

export function visitLocation(record, data) {
  let region = record.region || '';
  let city = record.city || '';
  if (record.country !== 'CN') return { region, city };
  region = provinceName(region) || region;
  const local = data && record.ip ? lookup(record.ip, data) : null;
  if (data && city) {
    const name = key(city);
    const candidates = data.places.filter(([p, c, roman]) =>
      (!region || region === p) && (key(c) === name || roman === name));
    if (candidates.length === 1) city = candidates[0][1];
    else if (!region && local && candidates.includes(local)) city = local[1];
  }
  if (!local) return { region, city };
  const [province, town] = local;
  // Never combine a province from one source with a conflicting city from the other.
  if ((region && region !== province) || (city && town && city !== town)) {
    return { region, city, alternative: [province, town].filter(Boolean).join(' · ') };
  }
  if (!region && city && !town) return { region, city };
  return {
    region: region || province, city: city || town,
    inferredRegion: !region, inferredCity: !city && Boolean(town),
  };
}
