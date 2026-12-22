import { useState } from 'react';
import { MapPin, Navigation, Loader2, AlertCircle, ExternalLink, Compass } from 'lucide-react';
import { siteConfig, calculateHaversineDistance } from '../config/siteConfig.js';

export default function Location() {
  const { title, cityRegion, publicLabel, latitude, longitude, googleMapsBaseUrl } =
    siteConfig.location;

  const [status, setStatus] = useState('idle'); // idle | loading | ready | denied | unavailable | error
  const [errorMessage, setErrorMessage] = useState('');
  const [userCoords, setUserCoords] = useState(null);
  const [distance, setDistance] = useState(null);

  const directionsUrl = userCoords
    ? `${googleMapsBaseUrl}&origin=${encodeURIComponent(
        `${userCoords.latitude},${userCoords.longitude}`
      )}&destination=${encodeURIComponent(`${latitude},${longitude}`)}`
    : `${googleMapsBaseUrl}&destination=${encodeURIComponent(`${latitude},${longitude}`)}`;

  function handleCalculateDistance() {
    setErrorMessage('');

    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setStatus('unavailable');
      setErrorMessage(
        'Location services are not supported by your browser. You can still open directions using the button below.'
      );
      return;
    }

    setStatus('loading');
    navigator.geolocation.getCurrentPosition(
      (position) => {
        const coords = {
          latitude: position.coords.latitude,
          longitude: position.coords.longitude,
        };
        setUserCoords(coords);
        const result = calculateHaversineDistance(
          coords.latitude,
          coords.longitude,
          latitude,
          longitude
        );
        setDistance(result);
        setStatus('ready');
      },
      (err) => {
        if (err.code === err.PERMISSION_DENIED) {
          setStatus('denied');
          setErrorMessage(
            'Location permission was denied. Allow location access in your browser settings to calculate your distance, or open Google Maps directions directly.'
          );
        } else if (err.code === err.POSITION_UNAVAILABLE) {
          setStatus('unavailable');
          setErrorMessage(
            'Your device could not determine your current location right now. Please try again shortly.'
          );
        } else {
          setStatus('error');
          setErrorMessage(
            'The location request timed out or failed. Please try again.'
          );
        }
      },
      {
        enableHighAccuracy: false,
        timeout: 10000,
        maximumAge: 300000,
      }
    );
  }

  return (
    <section id="location" className="py-20 sm:py-24 bg-white border-t border-slate-100">
      <div className="mx-auto max-w-6xl px-5 sm:px-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-stretch">
          {/* Left details and action */}
          <div className="lg:col-span-5 flex flex-col justify-between">
            <div>
              <p className="text-sm font-semibold text-blue-600">Location &amp; Distance</p>
              <h2 className="mt-2 text-3xl sm:text-4xl font-bold tracking-tight text-slate-900">
                {title}
              </h2>
              <p className="mt-3 text-base text-slate-600 leading-relaxed">
                Calculate the approximate straight-line distance between your current location and my configured public business landmark. Your location is only requested when you click the button below.
              </p>

              <div className="mt-6 pt-5 border-t border-slate-100 space-y-2 text-sm">
                <p className="font-semibold text-slate-900">{cityRegion}</p>
                <p className="text-slate-500">{publicLabel}</p>
                <p className="font-mono text-xs text-slate-500 tabular-nums">
                  {latitude.toFixed(4)}° {latitude >= 0 ? 'N' : 'S'},{' '}
                  {Math.abs(longitude).toFixed(4)}° {longitude >= 0 ? 'E' : 'W'}
                </p>
              </div>
            </div>

            <div className="mt-8 space-y-3">
              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={handleCalculateDistance}
                  disabled={status === 'loading'}
                  className="vt-btn-primary px-5 py-2.5 text-sm cursor-pointer"
                >
                  {status === 'loading' ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>Locating…</span>
                    </>
                  ) : (
                    <>
                      <Navigation className="w-4 h-4" />
                      <span>Calculate Distance</span>
                    </>
                  )}
                </button>

                <a
                  href={directionsUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="vt-btn-secondary px-5 py-2.5 text-sm"
                >
                  <span>Google Maps Directions</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              </div>

              {status === 'ready' && distance && (
                <div className="mt-4 pt-4 border-t border-slate-100 grid grid-cols-2 gap-4">
                  <div>
                    <p className="text-xs font-medium text-slate-500">Kilometres</p>
                    <p className="text-2xl font-bold text-slate-900 font-mono tabular-nums">
                      {distance.km < 1
                        ? distance.km.toFixed(2)
                        : distance.km.toLocaleString('en-US', {
                            maximumFractionDigits: 1,
                          })}{' '}
                      <span className="text-sm font-sans font-medium text-slate-600">km</span>
                    </p>
                  </div>
                  <div>
                    <p className="text-xs font-medium text-slate-500">Miles</p>
                    <p className="text-2xl font-bold text-slate-900 font-mono tabular-nums">
                      {distance.miles < 1
                        ? distance.miles.toFixed(2)
                        : distance.miles.toLocaleString('en-US', {
                            maximumFractionDigits: 1,
                          })}{' '}
                      <span className="text-sm font-sans font-medium text-slate-600">mi</span>
                    </p>
                  </div>
                </div>
              )}

              {errorMessage && (
                <div
                  role="alert"
                  className="mt-3 px-4 py-3 rounded-xl border border-amber-200 bg-amber-50 text-sm text-amber-900 flex items-start gap-2.5"
                >
                  <AlertCircle className="w-4 h-4 text-amber-600 mt-0.5 shrink-0" />
                  <span>{errorMessage}</span>
                </div>
              )}
            </div>
          </div>

          {/* Right clean architectural coordinate preview */}
          <div className="lg:col-span-7">
            <div className="vt-coord-grid relative h-full min-h-[290px] sm:min-h-[340px] rounded-2xl border border-slate-200 overflow-hidden flex items-center justify-center p-8">
              <svg
                className="w-full max-w-md h-auto"
                viewBox="0 0 420 240"
                fill="none"
                role="img"
                aria-label="Schematic distance preview between visitor coordinates and Victor Tech Solution public landmark"
              >
                {/* Concentric distance rings */}
                <circle
                  cx="290"
                  cy="120"
                  r="95"
                  stroke="#BFDBFE"
                  strokeWidth="1"
                  strokeDasharray="4 6"
                />
                <circle
                  cx="290"
                  cy="120"
                  r="58"
                  stroke="#93C5FD"
                  strokeWidth="1.2"
                />

                {/* Route line when visitor coordinates are available */}
                {status === 'ready' && userCoords ? (
                  <>
                    <path
                      d="M 105 145 Q 195 70 290 120"
                      stroke="#2563EB"
                      strokeWidth="2.5"
                      strokeDasharray="6 5"
                      fill="none"
                    />
                    <circle cx="105" cy="145" r="14" fill="#EFF6FF" stroke="#2563EB" strokeWidth="2" />
                    <circle cx="105" cy="145" r="4.5" fill="#2563EB" />
                    <text
                      x="105"
                      y="178"
                      textAnchor="middle"
                      fill="#334155"
                      fontSize="12"
                      fontWeight="600"
                    >
                      Your location
                    </text>
                    <text
                      x="196"
                      y="84"
                      textAnchor="middle"
                      fill="#1D4ED8"
                      fontSize="12"
                      fontWeight="700"
                    >
                      {distance
                        ? `${distance.km.toFixed(distance.km < 10 ? 1 : 0)} km`
                        : ''}
                    </text>
                  </>
                ) : (
                  <>
                    <circle cx="110" cy="140" r="10" fill="#F1F5F9" stroke="#CBD5E1" strokeWidth="1.5" />
                    <text
                      x="110"
                      y="168"
                      textAnchor="middle"
                      fill="#64748B"
                      fontSize="11.5"
                      fontWeight="500"
                    >
                      Click Calculate Distance
                    </text>
                  </>
                )}

                {/* Destination Marker */}
                <circle cx="290" cy="120" r="18" fill="#DBEAFE" />
                <circle cx="290" cy="120" r="10" fill="#2563EB" />
                <circle cx="290" cy="120" r="3.5" fill="#FFFFFF" />
                <text
                  x="290"
                  y="156"
                  textAnchor="middle"
                  fill="#0F172A"
                  fontSize="12.5"
                  fontWeight="700"
                >
                  {siteConfig.brandName}
                </text>
              </svg>

              <div className="absolute top-4 left-4 flex items-center gap-1.5 text-xs font-medium text-slate-600 bg-white/90 px-3 py-1.5 rounded-lg border border-slate-200">
                <Compass className="w-3.5 h-3.5 text-blue-600" />
                <span>Haversine formula · Client-side only</span>
              </div>

              <div className="absolute bottom-4 right-4 flex items-center gap-1.5 text-xs text-slate-500 bg-white/90 px-3 py-1.5 rounded-lg border border-slate-200">
                <MapPin className="w-3.5 h-3.5 text-blue-600" />
                <span>Public landmark only</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
