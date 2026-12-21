import { useEffect, useMemo, useState } from "react";
import { Circle, MapContainer, Marker, TileLayer, useMap, useMapEvents } from "react-leaflet";
import L from "leaflet";
import markerIcon2x from "leaflet/dist/images/marker-icon-2x.png";
import markerIcon from "leaflet/dist/images/marker-icon.png";
import markerShadow from "leaflet/dist/images/marker-shadow.png";
import { Crosshair, Loader2, Search } from "lucide-react";
import { Button } from "./ui/button";
import { Input } from "./ui/input";
import "leaflet/dist/leaflet.css";

const DefaultIcon = L.icon({
  iconUrl: markerIcon,
  iconRetinaUrl: markerIcon2x,
  shadowUrl: markerShadow,
  iconSize: [25, 41],
  iconAnchor: [12, 41],
  popupAnchor: [1, -34],
  shadowSize: [41, 41],
});
L.Marker.prototype.options.icon = DefaultIcon;

export type ZoneCircle = {
  lat: number;
  lng: number;
  radiusMeters: number;
  label?: string | null;
};

type SearchHit = {
  display_name: string;
  lat: string;
  lon: string;
};

const DEFAULT_CENTER: [number, number] = [24.8607, 67.0011];
const DEFAULT_RADIUS_M = 1500;

function MapClick({ onPick }: { onPick: (lat: number, lng: number) => void }) {
  useMapEvents({
    click(e) {
      onPick(e.latlng.lat, e.latlng.lng);
    },
  });
  return null;
}

function FitCircle({ center, radiusMeters }: { center: [number, number]; radiusMeters: number }) {
  const map = useMap();
  useEffect(() => {
    const meters = Math.max(radiusMeters, 100);
    const bounds = L.latLng(center[0], center[1]).toBounds(meters * 2.2);
    map.fitBounds(bounds, { padding: [28, 28], maxZoom: 16 });
  }, [map, center, radiusMeters]);
  return null;
}

function InvalidateOnShow() {
  const map = useMap();
  useEffect(() => {
    const t = window.setTimeout(() => map.invalidateSize(), 80);
    return () => window.clearTimeout(t);
  }, [map]);
  return null;
}

function formatMeters(m: number) {
  if (m >= 1000) return `${(m / 1000).toFixed(m % 1000 === 0 ? 0 : 1)} km`;
  return `${Math.round(m)} m`;
}

export function DeliveryZoneMap({
  value,
  onChange,
}: {
  value: ZoneCircle | null;
  onChange: (next: ZoneCircle) => void;
}) {
  const [query, setQuery] = useState("");
  const [hits, setHits] = useState<SearchHit[]>([]);
  const [searching, setSearching] = useState(false);
  const [locating, setLocating] = useState(false);

  const center = useMemo<[number, number]>(
    () => (value ? [value.lat, value.lng] : DEFAULT_CENTER),
    [value],
  );
  const radiusMeters = value?.radiusMeters ?? DEFAULT_RADIUS_M;

  const setPin = (lat: number, lng: number, label?: string | null) => {
    onChange({
      lat: Number(lat.toFixed(6)),
      lng: Number(lng.toFixed(6)),
      radiusMeters,
      label: label ?? value?.label ?? null,
    });
  };

  const search = async () => {
    const q = query.trim();
    if (!q) return;
    setSearching(true);
    try {
      const url = `https://nominatim.openstreetmap.org/search?format=json&limit=5&q=${encodeURIComponent(q)}`;
      const res = await fetch(url, { headers: { Accept: "application/json" } });
      const data = (await res.json()) as SearchHit[];
      setHits(Array.isArray(data) ? data : []);
      if (data?.[0]) {
        setPin(Number(data[0].lat), Number(data[0].lon), data[0].display_name);
      }
    } catch {
      setHits([]);
    } finally {
      setSearching(false);
    }
  };

  const useMyLocation = () => {
    if (!navigator.geolocation) return;
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setPin(pos.coords.latitude, pos.coords.longitude, "Current location");
        setLocating(false);
      },
      () => setLocating(false),
      { enableHighAccuracy: true, timeout: 12000 },
    );
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-2">
        <div className="relative min-w-[14rem] flex-1">
          <Search className="absolute top-2.5 left-2.5 size-4 text-muted-foreground" />
          <Input
            className="pl-8"
            placeholder="Search area (e.g. Shah Faisal Colony)"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                void search();
              }
            }}
          />
        </div>
        <Button type="button" variant="outline" onClick={() => void search()} disabled={searching}>
          {searching ? <Loader2 className="animate-spin" /> : <Search />} Search
        </Button>
        <Button type="button" variant="outline" onClick={useMyLocation} disabled={locating}>
          {locating ? <Loader2 className="animate-spin" /> : <Crosshair />} My location
        </Button>
      </div>

      {!!hits.length && (
        <ul className="max-h-28 overflow-y-auto rounded-lg border bg-card text-sm">
          {hits.map((hit) => (
            <li key={`${hit.lat}-${hit.lon}-${hit.display_name}`}>
              <button
                type="button"
                className="w-full truncate px-3 py-2 text-left hover:bg-muted"
                onClick={() => {
                  setPin(Number(hit.lat), Number(hit.lon), hit.display_name);
                  setQuery(hit.display_name);
                  setHits([]);
                }}
              >
                {hit.display_name}
              </button>
            </li>
          ))}
        </ul>
      )}

      <div className="relative z-0 isolate overflow-hidden rounded-xl border">
        <MapContainer center={center} zoom={13} className="h-72 w-full" scrollWheelZoom>
          <TileLayer
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OSM</a>'
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          />
          <InvalidateOnShow />
          <MapClick onPick={(lat, lng) => setPin(lat, lng)} />
          {value && (
            <>
              <Marker
                position={[value.lat, value.lng]}
                draggable
                eventHandlers={{
                  dragend: (e) => {
                    const marker = e.target as L.Marker;
                    const pos = marker.getLatLng();
                    setPin(pos.lat, pos.lng, value.label);
                  },
                }}
              />
              <Circle
                center={[value.lat, value.lng]}
                radius={value.radiusMeters}
                pathOptions={{ color: "#0a0a0a", fillColor: "#0a0a0a", fillOpacity: 0.12, weight: 2 }}
              />
              <FitCircle center={[value.lat, value.lng]} radiusMeters={value.radiusMeters} />
            </>
          )}
        </MapContainer>
      </div>

      <div className="space-y-2">
        <div className="flex items-center justify-between gap-3 text-sm">
          <span className="font-medium">Radius</span>
          <div className="flex items-center gap-2">
            <Input
              type="number"
              min={50}
              max={50000}
              step={50}
              className="h-8 w-28"
              value={radiusMeters}
              onChange={(e) => {
                const next = Math.min(50000, Math.max(50, Number(e.target.value) || 50));
                onChange({
                  lat: value?.lat ?? center[0],
                  lng: value?.lng ?? center[1],
                  radiusMeters: next,
                  label: value?.label ?? null,
                });
              }}
            />
            <span className="text-muted-foreground">m</span>
          </div>
        </div>
        <input
          type="range"
          min={50}
          max={20000}
          step={50}
          value={Math.min(radiusMeters, 20000)}
          className="w-full accent-foreground"
          onChange={(e) => {
            const next = Number(e.target.value);
            onChange({
              lat: value?.lat ?? center[0],
              lng: value?.lng ?? center[1],
              radiusMeters: next,
              label: value?.label ?? null,
            });
          }}
        />
        <p className="text-xs text-muted-foreground">
          {formatMeters(radiusMeters)} · diameter {formatMeters(radiusMeters * 2)}. Tap map or drag pin.
        </p>
        {value && (
          <p className="text-xs text-muted-foreground">
            Pin: {value.lat.toFixed(5)}, {value.lng.toFixed(5)}
            {value.label ? ` · ${value.label}` : ""}
          </p>
        )}
      </div>
    </div>
  );
}
