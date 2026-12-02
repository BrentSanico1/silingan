import React, { useEffect } from 'react';
import { MapContainer, TileLayer, CircleMarker, Popup, useMap } from 'react-leaflet';
import 'leaflet/dist/leaflet.css';

function FitMarkers({ concerns }) {
  const map = useMap();
  const key = concerns.map((item) => `${item.latitude}:${item.longitude}`).join('|');
  useEffect(() => {
    if (concerns.length === 1) map.setView([concerns[0].latitude, concerns[0].longitude], 15);
    if (concerns.length > 1) map.fitBounds(concerns.map((item) => [item.latitude, item.longitude]), { padding: [28, 28] });
  }, [key]); // eslint-disable-line react-hooks/exhaustive-deps
  return null;
}

/** FR-028: displays all current barangay concern pins together. */
export default function ConcernMap({ concerns }) {
  if (!concerns.length) return null;
  const first = concerns[0];
  return <section className="concern-map"><h3>Concern map</h3>
    <MapContainer center={[first.latitude, first.longitude]} zoom={14} scrollWheelZoom={false}>
      <TileLayer attribution="&copy; OpenStreetMap contributors" url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />
      <FitMarkers concerns={concerns} />
      {concerns.map((item) => <CircleMarker key={item.id} center={[item.latitude, item.longitude]} radius={9} pathOptions={{ color: '#c93636', fillColor: '#e85a4f', fillOpacity: .9 }}>
        <Popup><b>{(item.status || 'SUBMITTED').replace('_', ' ')}</b><br />{item.body}<br /><small>{item.location || 'Pinned location'}</small></Popup>
      </CircleMarker>)}
    </MapContainer>
  </section>;
}
