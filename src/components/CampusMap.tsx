import React, { useEffect, useState } from 'react';
import {
  APIProvider,
  AdvancedMarker,
  InfoWindow,
  Map as GoogleMap,
  Pin,
  useAdvancedMarkerRef,
} from '@vis.gl/react-google-maps';
import { ExternalLink, MapPin, Navigation } from 'lucide-react';
import {
  OFFICIAL_GEC_GODDA_ADDRESS,
  OFFICIAL_GEC_GODDA_ADDRESS_HI,
  OFFICIAL_GEC_GODDA_COORDS,
  resolveOfficialCampusAddress,
  resolveOfficialCampusCoords,
} from '../utils/homepage';

export {
  OFFICIAL_GEC_GODDA_ADDRESS,
  OFFICIAL_GEC_GODDA_ADDRESS_HI,
  OFFICIAL_GEC_GODDA_COORDS,
  resolveOfficialCampusAddress,
  resolveOfficialCampusCoords,
};

interface CampusMapProps {
  lat: number;
  lng: number;
  institutionName: string;
  address: string;
  openInMapsLabel: string;
  getDirectionsLabel?: string;
  compact?: boolean;
  darkSurface?: boolean;
}

const CampusMarker: React.FC<{
  position: { lat: number; lng: number };
  institutionName: string;
  address: string;
  defaultOpen?: boolean;
}> = ({ position, institutionName, address, defaultOpen = true }) => {
  const [infoOpen, setInfoOpen] = useState(defaultOpen);
  const [markerRef, marker] = useAdvancedMarkerRef();

  return (
    <>
      <AdvancedMarker
        ref={markerRef}
        position={position}
        onClick={() => setInfoOpen((prev) => !prev)}
        title={institutionName}
      >
        <Pin background="#D71920" borderColor="#14213D" glyphColor="#FFFFFF" />
      </AdvancedMarker>
      {infoOpen && marker && (
        <InfoWindow anchor={marker} onCloseClick={() => setInfoOpen(false)} maxWidth={230}>
          <div className="p-1 text-[#252525]">
            <p className="font-semibold text-xs sm:text-sm text-[#14213D]">{institutionName}</p>
            <p className="text-[11px] sm:text-xs text-[#6B7280] mt-1">{address}</p>
          </div>
        </InfoWindow>
      )}
    </>
  );
};

export const CampusMap: React.FC<CampusMapProps> = ({
  lat,
  lng,
  institutionName,
  address,
  openInMapsLabel,
  getDirectionsLabel = 'Get Directions',
  compact = false,
  darkSurface = false,
}) => {
  const apiKey = (import.meta.env.VITE_GOOGLE_MAPS_API_KEY as string | undefined)?.trim() || '';
  const [mapUnavailable, setMapUnavailable] = useState(false);

  useEffect(() => {
    const onQuotaExceeded = () => setMapUnavailable(true);
    window.addEventListener('gmp-quota-exceeded', onQuotaExceeded);
    return () => window.removeEventListener('gmp-quota-exceeded', onQuotaExceeded);
  }, []);

  const resolvedAddress = resolveOfficialCampusAddress(address);
  const center = resolveOfficialCampusCoords(lat, lng);
  const destinationQuery = `${institutionName || 'Government Engineering College Godda'}, ${resolvedAddress}`;

  const externalMapHref = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
    destinationQuery
  )}`;
  const directionsHref = `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(
    destinationQuery
  )}`;

  const actionButtons = (
    <div className="flex flex-wrap items-center gap-2.5">
      <a
        href={directionsHref}
        target="_blank"
        rel="noopener noreferrer"
        className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-md transition-colors ${
          darkSurface
            ? 'bg-[#D71920] text-white hover:bg-[#B51218]'
            : 'bg-[#14213D] text-white hover:bg-[#1E3158]'
        }`}
      >
        <Navigation className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
        <span>{getDirectionsLabel}</span>
      </a>
      <a
        href={externalMapHref}
        target="_blank"
        rel="noopener noreferrer"
        className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-md border transition-colors ${
          darkSurface
            ? 'border-white/25 text-white hover:bg-white/10'
            : 'border-slate-300 text-[#14213D] bg-white hover:bg-[#F3F5F7]'
        }`}
      >
        <span>{openInMapsLabel}</span>
        <ExternalLink className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
      </a>
    </div>
  );

  if (!apiKey || mapUnavailable) {
    return (
      <div className="space-y-3">
        <div
          className={`${compact ? 'min-h-[156px] p-4' : 'h-80 p-6'} w-full rounded-xl border flex flex-col justify-between ${
            darkSurface
              ? 'bg-[#1E3158]/70 border-white/15 text-white'
              : 'bg-[#F3F5F7] border-slate-200 text-[#14213D]'
          }`}
        >
          <div className="flex items-start gap-3">
            <div
              className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 ${
                darkSurface ? 'bg-[#D71920] text-white' : 'bg-white border border-slate-200 text-[#D71920]'
              }`}
            >
              <MapPin className="w-4 h-4" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <p
                className={`font-heading ${compact ? 'text-sm' : 'text-base'} font-semibold ${
                  darkSurface ? 'text-white' : 'text-[#14213D]'
                }`}
              >
                {institutionName}
              </p>
              <p
                className={`text-xs mt-1 leading-relaxed ${
                  darkSurface ? 'text-slate-200' : 'text-[#4B5563]'
                }`}
              >
                {resolvedAddress}
              </p>
              <p
                className={`text-[11px] mt-1.5 tabular-nums ${
                  darkSurface ? 'text-slate-300' : 'text-[#6B7280]'
                }`}
              >
                {center.lat.toFixed(4)}° N, {center.lng.toFixed(4)}° E
              </p>
            </div>
          </div>

          <div className="pt-3">{actionButtons}</div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <div
        className={`${compact ? 'h-40' : 'h-80'} w-full rounded-xl overflow-hidden border ${
          darkSurface ? 'border-white/20' : 'border-slate-200'
        }`}
      >
        <APIProvider apiKey={apiKey} libraries={['marker']} language="en" region="IN">
          <GoogleMap
            mapId="DEMO_MAP_ID"
            defaultCenter={center}
            defaultZoom={14}
            gestureHandling="cooperative"
            internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
            style={{ width: '100%', height: '100%' }}
          >
            <CampusMarker
              position={center}
              institutionName={institutionName}
              address={resolvedAddress}
              defaultOpen={!compact}
            />
          </GoogleMap>
        </APIProvider>
      </div>
      <div>{actionButtons}</div>
    </div>
  );
};
