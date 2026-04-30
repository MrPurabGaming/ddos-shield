const fs = require('fs');
const path = require('path');

const geoIpCache = new Map();
const CACHE_TTL = 3600000;

let maxmindReader = null;

function initGeoIP() {
  const dbPath = process.env.GEOIP_DB_PATH || path.join(__dirname, '../../data/GeoLite2-Country.mmdb');
  try {
    if (!fs.existsSync(dbPath)) {
      console.warn('[GeoIP] Database not found at', dbPath);
      return false;
    }
    const Reader = require('maxmind').Reader;
    maxmindReader = new Reader(fs.readFileSync(dbPath));
    return true;
  } catch (e) {
    console.error('[GeoIP] Failed to initialize:', e.message);
    return false;
  }
}

function lookupIP(ip) {
  if (!maxmindReader) {
    initGeoIP();
  }
  if (!maxmindReader) {
    return { ip, country: 'Unknown', countryCode: 'XX', continent: 'Unknown' };
  }

  try {
    const result = maxmindReader.get(ip);
    if (!result) {
      return { ip, country: 'Unknown', countryCode: 'XX', continent: 'Unknown' };
    }

    const country = result.country || {};
    const registered = country.registered_country || {};
    const continent = result.continent || {};

    return {
      ip,
      country: country.names?.en || registered.names?.en || 'Unknown',
      countryCode: country.iso_code || registered.iso_code || 'XX',
      continent: continent.names?.en || 'Unknown',
      continentCode: continent.code || 'XX',
      isEU: !!country.is_in_european_union,
    };
  } catch (e) {
    return { ip, country: 'Unknown', countryCode: 'XX', continent: 'Unknown' };
  }
}

const countryCoordinates = {
  'US': { lat: 37.0902, lng: -95.7129 },
  'CN': { lat: 35.8617, lng: 104.1954 },
  'RU': { lat: 61.5240, lng: 105.3188 },
  'BR': { lat: -14.2350, lng: -51.9253 },
  'IN': { lat: 20.5937, lng: 78.9629 },
  'GB': { lat: 55.3781, lng: -3.4360 },
  'DE': { lat: 51.1657, lng: 10.4515 },
  'FR': { lat: 46.2276, lng: 2.2137 },
  'JP': { lat: 36.2048, lng: 138.2529 },
  'KR': { lat: 35.9078, lng: 127.7669 },
  'NL': { lat: 52.1326, lng: 5.2913 },
  'CA': { lat: 56.1304, lng: -106.3468 },
  'AU': { lat: -25.2744, lng: 133.7751 },
  'SG': { lat: 1.3521, lng: 103.8198 },
  'HK': { lat: 22.3193, lng: 114.1694 },
  'TW': { lat: 23.6978, lng: 120.9605 },
  'VN': { lat: 14.0583, lng: 108.2772 },
  'TH': { lat: 15.8700, lng: 100.9925 },
  'ID': { lat: -0.7893, lng: 113.9213 },
  'MY': { lat: 4.2105, lng: 101.9758 },
  'PH': { lat: 12.8797, lng: 121.7740 },
  'MX': { lat: 23.6345, lng: -102.5528 },
  'IT': { lat: 41.8719, lng: 12.5674 },
  'ES': { lat: 40.4637, lng: -3.7492 },
  'SE': { lat: 60.1282, lng: 18.6435 },
  'NO': { lat: 60.4720, lng: 8.4689 },
  'FI': { lat: 61.9241, lng: 25.7482 },
  'PL': { lat: 51.9194, lng: 19.1451 },
  'UA': { lat: 48.3794, lng: 31.1656 },
  'TR': { lat: 38.9637, lng: 35.2433 },
  'IR': { lat: 32.4279, lng: 53.6880 },
  'SA': { lat: 23.8859, lng: 45.0792 },
  'AE': { lat: 23.4241, lng: 53.8478 },
  'IL': { lat: 31.0461, lng: 34.8516 },
  'ZA': { lat: -30.5595, lng: 22.9375 },
  'NG': { lat: 9.0820, lng: 8.6753 },
  'EG': { lat: 26.8206, lng: 30.8025 },
  'PK': { lat: 30.3753, lng: 69.3451 },
  'BD': { lat: 23.6850, lng: 90.3563 },
  'LK': { lat: 7.8731, lng: 80.7718 },
  'NP': { lat: 28.3949, lng: 84.1240 },
  'MM': { lat: 21.9139, lng: 95.9560 },
  'KH': { lat: 12.5657, lng: 104.9910 },
  'LA': { lat: 19.8563, lng: 102.4955 },
  'MN': { lat: 46.8625, lng: 103.8467 },
  'KP': { lat: 40.3399, lng: 127.5101 },
  'KZ': { lat: 48.0196, lng: 66.9237 },
  'UZ': { lat: 41.3775, lng: 64.5853 },
  'AZ': { lat: 40.1431, lng: 47.5769 },
  'GE': { lat: 42.3154, lng: 43.3569 },
  'AM': { lat: 40.0691, lng: 45.0382 },
  'BY': { lat: 53.7098, lng: 27.9534 },
  'MD': { lat: 47.4116, lng: 28.3699 },
  'RO': { lat: 45.9432, lng: 24.9668 },
  'BG': { lat: 42.7339, lng: 25.4858 },
  'HU': { lat: 47.1625, lng: 19.5033 },
  'CZ': { lat: 49.8175, lng: 15.4730 },
  'SK': { lat: 48.6690, lng: 19.6990 },
  'AT': { lat: 47.5162, lng: 14.5501 },
  'CH': { lat: 46.8182, lng: 8.2275 },
  'BE': { lat: 50.5039, lng: 4.4699 },
  'LU': { lat: 49.8153, lng: 6.1296 },
  'DK': { lat: 56.2639, lng: 9.5018 },
  'IE': { lat: 53.1424, lng: -7.6921 },
  'PT': { lat: 39.3999, lng: -8.2245 },
  'GR': { lat: 39.0742, lng: 21.8243 },
  'HR': { lat: 45.1000, lng: 15.2000 },
  'RS': { lat: 44.0165, lng: 21.0059 },
  'BA': { lat: 43.9159, lng: 17.6791 },
  'SI': { lat: 46.1512, lng: 14.9955 },
  'EE': { lat: 58.5953, lng: 25.0136 },
  'LV': { lat: 56.8796, lng: 24.6032 },
  'LT': { lat: 55.1694, lng: 23.8813 },
  'IS': { lat: 64.9631, lng: -19.0208 },
  'NZ': { lat: -40.9006, lng: 174.8869 },
  'PG': { lat: -6.31499, lng: 143.9555 },
  'FJ': { lat: -16.5782, lng: 179.4141 },
  'KP': { lat: 40.3399, lng: 127.5101 },
  'XX': { lat: 0, lng: 0 },
};

function getCoordinates(countryCode) {
  return countryCoordinates[countryCode] || { lat: 0, lng: 0 };
}

function aggregateByCountry(attackData) {
  const countryMap = new Map();
  for (const item of attackData) {
    const geo = lookupIP(item.ip);
    const cc = geo.countryCode;
    if (!countryMap.has(cc)) {
      countryMap.set(cc, {
        countryCode: cc,
        country: geo.country,
        count: 0,
        threatScore: 0,
        ips: new Set(),
        coordinates: getCoordinates(cc),
      });
    }
    const entry = countryMap.get(cc);
    entry.count += item.connections || 1;
    entry.threatScore = Math.max(entry.threatScore, item.threatScore || 0);
    entry.ips.add(item.ip);
  }
  return Array.from(countryMap.values())
    .map((c) => ({ ...c, ips: Array.from(c.ips) }))
    .sort((a, b) => b.count - a.count);
}

module.exports = {
  initGeoIP,
  lookupIP,
  getCoordinates,
  aggregateByCountry,
};
