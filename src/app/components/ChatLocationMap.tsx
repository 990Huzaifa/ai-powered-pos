import { useEffect } from "react";
import { MapContainer, Marker, TileLayer, useMap } from "react-leaflet";
import L from "leaflet";
import markerIcon2x from "leaflet/dist/images/marker-icon-2x.png";
import markerIcon from "leaflet/dist/images/marker-icon.png";
import markerShadow from "leaflet/dist/images/marker-shadow.png";
import { ExternalLink } from "lucide-react";
import { cn } from "./ui/utils";
import "leaflet/dist/leaflet.css";

const PinIcon = L.icon({
  iconUrl: markerIcon,
  iconRetinaUrl: markerIcon2x,
  shadowUrl: markerShadow,
  iconSize: [22, 36],
  iconAnchor: [11, 36],
  popupAnchor: [1, -30],
  shadowSize: [36, 36],
});

function Recenter({ lat, lng }: { lat: number; lng: number }) {
  const map = useMap();
  useEffect(() => {
    map.setView([lat, lng], map.getZoom(), { animate: false });
    map.invalidateSize();
  }, [lat, lng, map]);
  return null;
}

export function ChatLocationMap({
  latitude,
  longitude,
  name,
  address,
  className,
}: {
  latitude: number;
  longitude: number;
  name?: string | null;
  address?: string | null;
  className?: string;
}) {
  const label = [name, address].filter(Boolean).join(" — ");
  const mapsUrl = `https://www.google.com/maps?q=${latitude},${longitude}`;

  return (
    <div className={cn("overflow-hidden rounded-xl", className)}>
      <div className="relative h-36 w-full overflow-hidden bg-slate-100">
        <MapContainer
          center={[latitude, longitude]}
          zoom={15}
          className="h-full w-full"
          scrollWheelZoom={false}
          dragging={false}
          doubleClickZoom={false}
          zoomControl={false}
          attributionControl={false}
          keyboard={false}
        >
          <TileLayer url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />
          <Marker position={[latitude, longitude]} icon={PinIcon} />
          <Recenter lat={latitude} lng={longitude} />
        </MapContainer>
      </div>
      <div className="flex items-start justify-between gap-2 border-t border-black/5 bg-white px-2.5 py-2">
        <div className="min-w-0">
          <p className="truncate text-xs font-medium text-foreground">
            {label || "Shared location"}
          </p>
          <p className="truncate text-[10px] text-muted-foreground">
            {latitude.toFixed(5)}, {longitude.toFixed(5)}
          </p>
        </div>
        <a
          href={mapsUrl}
          target="_blank"
          rel="noreferrer"
          className="inline-flex shrink-0 items-center gap-1 rounded-md px-1.5 py-1 text-[10px] font-medium text-slate-600 hover:bg-slate-100 hover:text-slate-900"
          onClick={(e) => e.stopPropagation()}
        >
          Open <ExternalLink className="size-3" />
        </a>
      </div>
    </div>
  );
}
