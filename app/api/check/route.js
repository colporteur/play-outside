import { classify } from '../../../lib/classify.js';

export const runtime = 'nodejs';

const GEOCODE_URL = 'https://maps.googleapis.com/maps/api/geocode/json';
const WEATHER_URL = 'https://weather.googleapis.com/v1/currentConditions:lookup';

// Tiny in-memory cache so a room full of teachers at the same center
// doesn't burn API calls. Vercel's CDN cache (s-maxage below) does the
// heavy lifting; this covers repeat hits on a warm lambda.
const cache = new Map();
const CACHE_MS = 10 * 60 * 1000;

function cacheGet(key) {
  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < CACHE_MS) return hit.value;
  cache.delete(key);
  return null;
}

function cacheSet(key, value) {
  if (cache.size > 500) cache.clear();
  cache.set(key, { at: Date.now(), value });
}

async function geocodeZip(zip, key) {
  const url = `${GEOCODE_URL}?components=postal_code:${encodeURIComponent(zip)}|country:US&key=${key}`;
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Geocoding failed (${res.status})`);
  const data = await res.json();
  const result = data.results?.[0];
  if (data.status !== 'OK' || !result) {
    const err = new Error('Zip code not found');
    err.userFacing = true;
    err.status = 404;
    throw err;
  }
  return {
    lat: result.geometry.location.lat,
    lng: result.geometry.location.lng,
    place: result.formatted_address?.replace(/, USA$/, '') ?? zip,
  };
}

async function fetchConditions(lat, lng, key) {
  const url =
    `${WEATHER_URL}?key=${key}` +
    `&location.latitude=${lat}&location.longitude=${lng}` +
    `&unitsSystem=IMPERIAL`;
  const res = await fetch(url);
  if (!res.ok) {
    const body = await res.text().catch(() => '');
    throw new Error(`Weather lookup failed (${res.status}): ${body.slice(0, 300)}`);
  }
  return res.json();
}

function num(x) {
  return typeof x === 'number' && !Number.isNaN(x) ? x : undefined;
}

export async function GET(request) {
  const key = process.env.GOOGLE_MAPS_API_KEY;
  if (!key) {
    return Response.json(
      { error: 'Server is missing GOOGLE_MAPS_API_KEY' },
      { status: 500 }
    );
  }

  const { searchParams } = new URL(request.url);
  const zip = searchParams.get('zip')?.trim();
  const latParam = parseFloat(searchParams.get('lat'));
  const lngParam = parseFloat(searchParams.get('lng'));

  try {
    let lat, lng, place;

    if (zip) {
      if (!/^\d{5}$/.test(zip)) {
        return Response.json(
          { error: 'Please enter a 5-digit US zip code.' },
          { status: 400 }
        );
      }
      const geoKey = `geo:${zip}`;
      let geo = cacheGet(geoKey);
      if (!geo) {
        geo = await geocodeZip(zip, key);
        cacheSet(geoKey, geo);
      }
      ({ lat, lng, place } = geo);
    } else if (Number.isFinite(latParam) && Number.isFinite(lngParam)) {
      lat = latParam;
      lng = lngParam;
      place = 'Your location';
    } else {
      return Response.json(
        { error: 'Provide a zip code or coordinates.' },
        { status: 400 }
      );
    }

    // Round coordinates so nearby requests share a cache entry (~1 km).
    const wxKey = `wx:${lat.toFixed(2)},${lng.toFixed(2)}`;
    let wx = cacheGet(wxKey);
    if (!wx) {
      wx = await fetchConditions(lat, lng, key);
      cacheSet(wxKey, wx);
    }

    const temperature = num(wx.temperature?.degrees);
    if (temperature === undefined) {
      throw new Error('Weather response missing temperature');
    }

    const verdict = classify({
      temperature,
      heatIndex: num(wx.heatIndex?.degrees),
      windChill: num(wx.windChill?.degrees),
    });

    const payload = {
      verdict,
      conditions: {
        temperature: Math.round(temperature),
        feelsLike: num(wx.feelsLikeTemperature?.degrees) ?? null,
        humidity: num(wx.relativeHumidity) ?? null,
        windMph: num(wx.wind?.speed?.value) ?? null,
        summary: wx.weatherCondition?.description?.text ?? null,
        isDaytime: wx.isDaytime ?? null,
        observedAt: wx.currentTime ?? null,
      },
      location: { place, lat, lng },
    };

    return Response.json(payload, {
      headers: {
        // Let Vercel's CDN serve repeats for 10 minutes.
        'Cache-Control': 's-maxage=600, stale-while-revalidate=120',
      },
    });
  } catch (err) {
    console.error('check failed:', err);
    const status = err.userFacing ? err.status ?? 400 : 502;
    const message = err.userFacing
      ? err.message
      : 'Could not fetch weather right now. Please try again in a minute.';
    return Response.json({ error: message }, { status });
  }
}
