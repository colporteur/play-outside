'use client';

import { useCallback, useEffect, useState } from 'react';

const ICONS = { green: '✅', yellow: '⚠️', red: '⛔' };

function fmtTime(iso) {
  if (!iso) return null;
  try {
    return new Date(iso).toLocaleTimeString([], {
      hour: 'numeric',
      minute: '2-digit',
    });
  } catch {
    return null;
  }
}

export default function Home() {
  const [zip, setZip] = useState('');
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  const [loading, setLoading] = useState(false);
  const [locating, setLocating] = useState(false);
  const [showControls, setShowControls] = useState(true);

  const check = useCallback(async (query) => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/check?${query}`);
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Something went wrong.');
      setData(json);
      setShowControls(false);
    } catch (e) {
      setError(e.message);
      setData(null);
      setShowControls(true);
    } finally {
      setLoading(false);
      setLocating(false);
    }
  }, []);

  const checkZip = useCallback(
    (z) => {
      const clean = z.trim();
      if (!/^\d{5}$/.test(clean)) {
        setError('Please enter a 5-digit zip code.');
        return;
      }
      try {
        localStorage.setItem('lastZip', clean);
      } catch {}
      check(`zip=${clean}`);
    },
    [check]
  );

  const useMyLocation = useCallback(() => {
    if (!navigator.geolocation) {
      setError('Location is not available on this device — enter a zip code instead.');
      return;
    }
    setLocating(true);
    setError(null);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        try {
          localStorage.removeItem('lastZip');
        } catch {}
        check(`lat=${pos.coords.latitude.toFixed(4)}&lng=${pos.coords.longitude.toFixed(4)}`);
      },
      () => {
        setLocating(false);
        setError('Could not get your location — enter a zip code instead.');
      },
      { timeout: 10000, maximumAge: 5 * 60 * 1000 }
    );
  }, [check]);

  const refresh = useCallback(() => {
    if (!data) return;
    const { lat, lng } = data.location;
    const saved = (() => {
      try {
        return localStorage.getItem('lastZip');
      } catch {
        return null;
      }
    })();
    if (saved) checkZip(saved);
    else check(`lat=${lat.toFixed(4)}&lng=${lng.toFixed(4)}`);
  }, [data, check, checkZip]);

  // On first visit, auto-check the remembered zip.
  useEffect(() => {
    let saved = null;
    try {
      saved = localStorage.getItem('lastZip');
    } catch {}
    if (saved && /^\d{5}$/.test(saved)) {
      setZip(saved);
      checkZip(saved);
    }
  }, [checkZip]);

  const v = data?.verdict;
  const c = data?.conditions;
  const time = fmtTime(c?.observedAt);

  return (
    <main>
      <div className="header">
        <h1>Play Outside?</h1>
        <p>Quick safety check for outdoor play, based on the Child&nbsp;Care Weather&nbsp;Watch chart</p>
      </div>

      {(showControls || !data) && (
        <div className="controls">
          <button className="locate-btn" onClick={useMyLocation} disabled={locating || loading}>
            {locating ? 'Finding your location…' : '📍 Use my location'}
          </button>
          <div className="divider">or enter a zip code</div>
          <form
            className="zip-row"
            onSubmit={(e) => {
              e.preventDefault();
              checkZip(zip);
            }}
          >
            <input
              inputMode="numeric"
              pattern="\d{5}"
              maxLength={5}
              placeholder="e.g. 60601"
              value={zip}
              onChange={(e) => setZip(e.target.value.replace(/\D/g, ''))}
              aria-label="Zip code"
            />
            <button type="submit" disabled={loading}>
              Check
            </button>
          </form>
        </div>
      )}

      {error && <div className="error" role="alert">{error}</div>}
      {loading && <div className="loading">Checking the weather…</div>}

      {v && c && !loading && (
        <>
          <section className={`verdict ${v.level}`} aria-live="polite">
            <div className="icon" aria-hidden="true">{ICONS[v.level]}</div>
            <h2>{v.label}</h2>
            <p className="subtitle">{v.short}</p>
            <p className="description">{v.description}</p>
            <p className="basis">
              Based on a {v.basis} of {v.basisValue}°F
            </p>
          </section>

          <section className="conditions">
            <p className="place">{data.location.place}</p>
            {c.summary && <p className="summary">{c.summary}</p>}
            <div className="grid">
              <div className="stat">
                <div className="k">Temperature</div>
                <div className="v">{c.temperature}°F</div>
              </div>
              <div className="stat">
                <div className="k">Feels like</div>
                <div className="v">{c.feelsLike != null ? `${Math.round(c.feelsLike)}°F` : '—'}</div>
              </div>
              <div className="stat">
                <div className="k">Wind</div>
                <div className="v">{c.windMph != null ? `${Math.round(c.windMph)} mph` : '—'}</div>
              </div>
              <div className="stat">
                <div className="k">Humidity</div>
                <div className="v">{c.humidity != null ? `${Math.round(c.humidity)}%` : '—'}</div>
              </div>
            </div>
            <div className="meta-row">
              <span className="timestamp">{time ? `Conditions as of ${time}` : 'Current conditions'}</span>
              <button className="refresh" onClick={refresh}>↻ Refresh</button>
            </div>
          </section>

          {!showControls && (
            <button className="change-loc" onClick={() => setShowControls(true)}>
              Change location
            </button>
          )}
        </>
      )}

      <p className="footer">
        Thresholds from the Iowa Dept. of Public Health “Child Care Weather Watch” chart.
        Weather data by Google. Always use your own judgment — conditions like air quality,
        lightning, and ice are not included.
      </p>
    </main>
  );
}
