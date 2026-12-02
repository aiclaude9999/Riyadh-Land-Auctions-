'use client';
import 'leaflet/dist/leaflet.css';
import L from 'leaflet';
import { useEffect, useRef } from 'react';

export interface MapItem { id: string; lat: number; lng: number; label: string; color: string }

const icon = (color: string, label: string, on: boolean) => L.divIcon({
  className: '',
  iconSize: undefined,
  iconAnchor: [0, 0],
  html: `<div style="transform:translate(-50%,-100%);display:inline-flex;flex-direction:column;align-items:center">
    <span style="white-space:nowrap;font:700 12px/1 Tajawal,'IBM Plex Sans Arabic',sans-serif;padding:5px 8px;border-radius:999px;color:${on ? '#fff' : '#221d16'};background:${on ? color : '#fff'};border:1.5px solid ${color};box-shadow:0 2px 6px rgba(0,0,0,.25);${on ? 'transform:scale(1.12)' : ''}">${label}</span>
    <span style="width:2px;height:6px;background:${color}"></span></div>`,
});

/**
 * The map half of the properties split view: one price/area label per plot on the current page.
 * Hovering a card highlights its pin; clicking a pin calls onPick. With `follow`, moving the map reports its bounds.
 */
export default function ListMap({ items, active, onPick, follow, onBounds }: {
  items: MapItem[]; active: string | null; onPick: (id: string) => void; follow: boolean; onBounds: (b: [number, number, number, number] | null) => void;
}) {
  const el = useRef<HTMLDivElement>(null);
  const map = useRef<L.Map | null>(null);
  const layer = useRef<L.LayerGroup | null>(null);
  const markers = useRef(new Map<string, L.Marker>());
  const fitted = useRef('');
  const followRef = useRef(follow);
  const lastItems = useRef<MapItem[]>([]);
  followRef.current = follow;

  useEffect(() => {
    if (!el.current || map.current) return;
    map.current = L.map(el.current, { center: [24.7136, 46.6753], zoom: 10, zoomControl: true });
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '&copy; OpenStreetMap' }).addTo(map.current);
    layer.current = L.layerGroup().addTo(map.current);
    const report = () => {
      if (!followRef.current || !map.current) return;
      const b = map.current.getBounds();
      onBounds([+b.getSouth().toFixed(5), +b.getWest().toFixed(5), +b.getNorth().toFixed(5), +b.getEast().toFixed(5)]);
    };
    map.current.on('moveend', report);
    let wasHidden = true;
    const ro = new ResizeObserver(([e]) => {
      map.current?.invalidateSize();
      const hidden = e.contentRect.width < 10;
      // shown after being hidden (phone list → map): zoom to the plots again
      if (wasHidden && !hidden && lastItems.current.length && !followRef.current) map.current?.fitBounds(L.latLngBounds(lastItems.current.map((i) => [i.lat, i.lng] as [number, number])).pad(0.2), { maxZoom: 14 });
      wasHidden = hidden;
    });
    ro.observe(el.current);
    return () => { ro.disconnect(); map.current?.remove(); map.current = null; };
  }, []); // eslint-disable-line

  useEffect(() => { if (!follow) onBounds(null); }, [follow]); // eslint-disable-line

  // draw labels; fit to them when the set of plots changes (not while following the map)
  useEffect(() => {
    const lg = layer.current;
    if (!lg || !map.current) return;
    lg.clearLayers();
    markers.current.clear();
    lastItems.current = items;
    for (const it of items) {
      const m = L.marker([it.lat, it.lng], { icon: icon(it.color, it.label, it.id === active), zIndexOffset: it.id === active ? 1000 : 0 })
        .on('click', () => onPick(it.id)).addTo(lg);
      markers.current.set(it.id, m);
    }
    const key = items.map((i) => i.id).join(',');
    if (items.length && key !== fitted.current && !followRef.current) {
      fitted.current = key;
      map.current.fitBounds(L.latLngBounds(items.map((i) => [i.lat, i.lng] as [number, number])).pad(0.2), { maxZoom: 14 });
    }
  }, [items]); // eslint-disable-line

  // highlight without redrawing everything
  useEffect(() => {
    for (const it of items) markers.current.get(it.id)?.setIcon(icon(it.color, it.label, it.id === active)).setZIndexOffset(it.id === active ? 1000 : 0);
  }, [active]); // eslint-disable-line

  return <div ref={el} className="h-full w-full" aria-label="خريطة العقارات المعروضة" />;
}
