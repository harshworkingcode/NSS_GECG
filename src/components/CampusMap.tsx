import React, { useState } from 'react';
import {
  APIProvider,
  AdvancedMarker,
  InfoWindow,
  Map as GoogleMap,
  Pin,
  useAdvancedMarkerRef,
} from '@vis.gl/react-google-maps';
import { MapPin, ExternalLink } from 'lucide-react';

interface CampusMapProps {
  lat: number;
  lng: number;
  institutionName: string;
  address: string;
  openInMapsLabel: string;
}

const CampusMarker: React.FC<{
  position: { lat: number; lng: number };
  institutionName: string;
  address: string;
}> = ({ position, institutionName, address }) => {
  const [infoOpen, setInfoOpen] = useState(true);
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
        <InfoWindow anchor={marker} onCloseClick={() => setInfoOpen(false)} maxWidth={240}>
          <div className="p-1 text-[#252525]">
            <p className="font-semibold text-sm text-[#14213D]">{institutionName}</p>
            <p className="text-xs text-[#6B7280] mt-1">{address}</p>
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
}) => {
  const apiKey = (import.meta.env.VITE_GOOGLE_MAPS_API_KEY as string | undefined) || '';
  const center = { lat: Number(lat) || 24.8286, lng: Number(lng) || 87.2135 };
  const externalMapHref = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
    `${institutionName}, ${address}`
  )}`;

  if (!apiKey) {
    return (
      <div className="h-80 w-full bg-[#F3F5F7] border border-slate-200 rounded-xl flex flex-col items-center justify-center p-6 text-center">
        <MapPin className="w-8 h-8 text-[#D71920] mb-3" aria-hidden="true" />
        <h3 className="font-heading text-base font-semibold text-[#14213D]">{institutionName}</h3>
        <p className="text-sm text-[#6B7280] mt-1 max-w-md">{address}</p>
        <p className="text-xs text-[#6B7280] mt-2 tabular-nums">
          Coordinates: {center.lat.toFixed(4)}° N, {center.lng.toFixed(4)}° E
        </p>
        <a
          href={externalMapHref}
          target="_blank"
          rel="noopener noreferrer"
          className="mt-4 inline-flex items-center gap-2 px-4 py-2 bg-[#14213D] text-white text-xs font-semibold rounded-md hover:bg-[#1E3158] transition-colors"
        >
          <span>{openInMapsLabel}</span>
          <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
        </a>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <div className="h-80 w-full rounded-xl overflow-hidden border border-slate-200">
        <APIProvider apiKey={apiKey} libraries={['marker']} language="en" region="IN">
          <GoogleMap
            mapId="DEMO_MAP_ID"
            defaultCenter={center}
            defaultZoom={13}
            gestureHandling="cooperative"
            internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
            style={{ width: '100%', height: '100%' }}
          >
            <CampusMarker position={center} institutionName={institutionName} address={address} />
          </GoogleMap>
        </APIProvider>
      </div>
      <div className="flex justify-end">
        <a
          href={externalMapHref}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#14213D] hover:text-[#D71920] underline"
        >
          <span>{openInMapsLabel}</span>
          <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
        </a>
      </div>
    </div>
  );
};
