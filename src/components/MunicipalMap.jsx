import React, { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { Layers, ShieldAlert, Truck, Crosshair, Satellite, Flame } from 'lucide-react';
import { CATEGORY_META, STATUS_META, formatZar } from '../api.js';

function createWorkOrderIcon(wo, isSelected) {
  const isFraud = wo.status === 'FLAGGED_FRAUD';
  const isVerified = wo.status === 'VERIFIED';
  const baseColor = isFraud
    ? '#dc2626'
    : isVerified
    ? '#059669'
    : CATEGORY_META[wo.category]?.color || '#0284c7';

  const glyph = wo.category === 'POTHOLE' ? 'P' : wo.category === 'WATER_LEAK' ? 'W' : 'L';
  const size = isSelected ? 34 : 28;
  const ring = isFraud
    ? `<span class="marker-pulse-ring" style="position:absolute;inset:-6px;border-radius:9999px;border:3px solid #dc2626;"></span>`
    : '';

  return L.divIcon({
    className: 'custom-wo-marker',
    iconSize: [size, size],
    iconAnchor: [size / 2, size / 2],
    html: `
      <div style="position:relative;width:${size}px;height:${size}px;display:flex;align-items:center;justify-content:center;">
        ${ring}
        <div style="
          width:${size}px;height:${size}px;border-radius:9999px;
          background:${baseColor};color:#ffffff;font-weight:800;font-size:${isSelected ? 13 : 11}px;
          display:flex;align-items:center;justify-content:center;
          border:${isSelected ? '3px solid #0f172a' : '2.5px solid #ffffff'};
          box-shadow:0 4px 12px rgba(15,23,42,0.35);
          cursor:pointer;
        ">${isFraud ? '!' : glyph}</div>
      </div>
    `,
  });
}

function createCrewIcon(crew) {
  const color =
    crew.status === 'ON_SITE'
      ? '#059669'
      : crew.status === 'EN_ROUTE'
      ? '#2563eb'
      : crew.status === 'SUSPENDED'
      ? '#dc2626'
      : '#475569';

  return L.divIcon({
    className: 'custom-crew-marker',
    iconSize: [28, 28],
    iconAnchor: [14, 14],
    html: `
      <div title="${crew.name}" style="
        width:26px;height:26px;border-radius:7px;
        background:#0f172a;color:#ffffff;border:2px solid ${color};
        display:flex;align-items:center;justify-content:center;
        box-shadow:0 4px 10px rgba(15,23,42,0.35);
      ">
        <span style="width:8px;height:8px;border-radius:9999px;background:${color};display:inline-block;"></span>
      </div>
    `,
  });
}

export default function MunicipalMap({
  workOrders = [],
  crews = [],
  selectedOrder,
  onSelectOrder,
  onOpenVerify,
}) {
  const containerRef = useRef(null);
  const mapRef = useRef(null);
  const tileLayerRef = useRef(null);
  const layerGroupRef = useRef(null);
  const forensicLayerRef = useRef(null);
  const hotspotLayerRef = useRef(null);

  const [categoryFilter, setCategoryFilter] = useState('ALL');
  const [showFleet, setShowFleet] = useState(true);
  const [mapStyle, setMapStyle] = useState('STREET'); // STREET | SATELLITE
  const [showHotspots, setShowHotspots] = useState(false);

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = L.map(containerRef.current, {
      center: [-26.625, 27.935],
      zoom: 11,
      zoomControl: true,
    });

    tileLayerRef.current = L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors | Batho Pele InfraTrack',
      maxZoom: 19,
    }).addTo(map);

    hotspotLayerRef.current = L.layerGroup().addTo(map);
    layerGroupRef.current = L.layerGroup().addTo(map);
    forensicLayerRef.current = L.layerGroup().addTo(map);
    mapRef.current = map;

    return () => {
      map.remove();
      mapRef.current = null;
    };
  }, []);

  // Switch between Street Map and High-Resolution Esri Satellite Aerial Imagery
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    if (tileLayerRef.current) {
      map.removeLayer(tileLayerRef.current);
    }
    const url =
      mapStyle === 'SATELLITE'
        ? 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}'
        : 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png';
    const attribution =
      mapStyle === 'SATELLITE'
        ? 'Tiles &copy; Esri World Imagery | Batho Pele InfraTrack'
        : '&copy; OpenStreetMap contributors | Batho Pele InfraTrack';
    tileLayerRef.current = L.tileLayer(url, { attribution, maxZoom: 19 }).addTo(map);
  }, [mapStyle]);

  // Citizen Impact & SLA Risk Hotspot Overlay
  useEffect(() => {
    const hGroup = hotspotLayerRef.current;
    if (!hGroup) return;
    hGroup.clearLayers();
    if (!showHotspots) return;

    workOrders.forEach((wo) => {
      if (wo.status === 'VERIFIED') return;
      const reports = Number(wo.resident_reports_count || 1);
      const isDanger = wo.status === 'FLAGGED_FRAUD' || wo.sla_breached;
      const radius = Math.min(1800, 350 + reports * 180 + (isDanger ? 350 : 0));
      L.circle([wo.lat, wo.lng], {
        radius,
        color: isDanger ? '#C81E1E' : '#0066B3',
        fillColor: isDanger ? '#EF4444' : '#0284C7',
        fillOpacity: 0.18,
        weight: 1.5,
      })
        .bindTooltip(
          `Hotspot: Ward ${wo.ward_number} • ${reports} resident(s) • ${wo.sla_breached ? 'SLA OVERDUE' : wo.priority}`,
          { direction: 'top' }
        )
        .addTo(hGroup);
    });
  }, [workOrders, showHotspots]);

  useEffect(() => {
    const map = mapRef.current;
    const group = layerGroupRef.current;
    if (!map || !group) return;

    group.clearLayers();

    const filteredOrders = workOrders.filter((wo) => {
      if (categoryFilter === 'ALL') return true;
      if (categoryFilter === 'FRAUD') return wo.status === 'FLAGGED_FRAUD';
      return wo.category === categoryFilter;
    });

    filteredOrders.forEach((wo) => {
      const isSelected = selectedOrder?.id === wo.id;
      const marker = L.marker([wo.lat, wo.lng], {
        icon: createWorkOrderIcon(wo, isSelected),
        zIndexOffset: wo.status === 'FLAGGED_FRAUD' ? 500 : isSelected ? 400 : 100,
      });

      const statusLabel = STATUS_META[wo.status]?.label || wo.status;
      const popupEl = document.createElement('div');
      popupEl.className = 'p-3.5 text-slate-800';
      popupEl.innerHTML = `
        <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:5px;">
          <span style="font-family:'JetBrains Mono',monospace;font-size:11px;font-weight:700;color:#475569;">${wo.id}</span>
          <span style="font-size:10px;font-weight:700;padding:2px 7px;border-radius:9999px;background:${
            wo.status === 'FLAGGED_FRAUD' ? '#fee2e2;color:#b91c1c' : wo.status === 'VERIFIED' ? '#d1fae5;color:#065f46' : '#f1f5f9;color:#334155'
          };">${statusLabel}</span>
        </div>
        <div style="font-size:10px;font-weight:700;color:#047857;margin-bottom:2px;">${wo.client_entity}</div>
        <div style="font-weight:700;font-size:13px;line-height:1.3;margin-bottom:4px;color:#0f172a;">${wo.title}</div>
        <div style="font-size:11px;color:#64748b;margin-bottom:8px;">${wo.street_address} • Ward ${wo.ward_number}</div>
        <div style="display:flex;align-items:center;justify-content:space-between;font-size:11px;padding-top:8px;border-top:1px solid #e2e8f0;">
          <span style="font-weight:700;color:#0f172a;">${formatZar(wo.claimed_cost_zar || wo.estimated_cost_zar)}</span>
          <button data-inspect="true" style="background:#0f172a;color:#fff;font-size:11px;font-weight:600;padding:4px 10px;border-radius:6px;cursor:pointer;border:none;">
            Inspect Proof
          </button>
        </div>
      `;

      popupEl.querySelector('[data-inspect]')?.addEventListener('click', () => {
        onOpenVerify?.(wo);
      });

      marker.bindPopup(popupEl);
      marker.on('click', () => onSelectOrder?.(wo));
      marker.addTo(group);
    });

    if (showFleet) {
      crews.forEach((crew) => {
        const m = L.marker([crew.current_lat, crew.current_lng], {
          icon: createCrewIcon(crew),
          zIndexOffset: 200,
        });
        m.bindPopup(`
          <div style="padding:12px;">
            <div style="font-size:10px;font-weight:700;text-transform:uppercase;color:#64748b;">${crew.csd_number} • ${crew.vehicle_reg}</div>
            <div style="font-weight:700;font-size:13px;color:#0f172a;margin-top:2px;">${crew.name}</div>
            <div style="font-size:11px;color:#475569;margin-top:4px;">Foreman: ${crew.lead_name}</div>
            <div style="font-size:11px;margin-top:6px;display:flex;justify-content:space-between;border-top:1px solid #e2e8f0;padding-top:6px;">
              <span>Status: <b>${crew.status}</b></span>
              <span>Trust: <b>${crew.trust_score}/100</b></span>
            </div>
          </div>
        `);
        m.addTo(group);
      });
    }
  }, [workOrders, crews, categoryFilter, showFleet, selectedOrder, onSelectOrder, onOpenVerify]);

  // Draw strict 20m GPS Geofence + Red Forensic Spoof Vector when selected
  useEffect(() => {
    const map = mapRef.current;
    const fGroup = forensicLayerRef.current;
    if (!map || !fGroup) return;

    fGroup.clearLayers();
    if (!selectedOrder) return;

    const limit = selectedOrder.geofence_limit_m || 20;
    L.circle([selectedOrder.lat, selectedOrder.lng], {
      radius: limit,
      color: '#003A70',
      fillColor: '#10b981',
      fillOpacity: 0.25,
      weight: 2.5,
      dashArray: '4 3',
    })
      .bindTooltip(`${limit}m Strict Geofence`, { direction: 'bottom' })
      .addTo(fGroup);

    const hasSpoofAfter =
      selectedOrder.after_lat &&
      selectedOrder.after_lng &&
      selectedOrder.after_distance_m > limit;

    if (hasSpoofAfter) {
      const spoofLine = L.polyline(
        [
          [selectedOrder.lat, selectedOrder.lng],
          [selectedOrder.after_lat, selectedOrder.after_lng],
        ],
        {
          color: '#dc2626',
          weight: 3,
          dashArray: '8 6',
        }
      ).addTo(fGroup);

      L.circleMarker([selectedOrder.after_lat, selectedOrder.after_lng], {
        radius: 8,
        color: '#991b1b',
        fillColor: '#ef4444',
        fillOpacity: 0.9,
        weight: 2,
      })
        .bindTooltip(
          `SPOOFED PHOTO LOCATION (${selectedOrder.after_distance_m.toLocaleString()}m vs ${limit}m limit)`,
          { permanent: true, direction: 'top' }
        )
        .addTo(fGroup);

      map.fitBounds(spoofLine.getBounds().pad(0.35), { maxZoom: 14 });
    } else {
      map.flyTo([selectedOrder.lat, selectedOrder.lng], 16, { duration: 0.6 });
    }
  }, [selectedOrder]);

  const handleResetView = () => {
    mapRef.current?.flyTo([-26.625, 27.935], 11, { duration: 0.5 });
  };

  return (
    <div className="bg-white border border-[#DCE3EC] overflow-hidden flex flex-col">
      <div className="px-4 py-2.5 border-b-2 border-[#003A70] bg-[#F5F7FA] flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Layers className="w-4 h-4 text-[#003A70]" />
          <h2 className="text-sm font-bold text-[#003A70]">District &amp; SOE Operations Map</h2>
          <span className="text-[11px] font-mono text-[#003A70] bg-[#EDF4FA] border border-[#C8DDF0] px-2 py-0.5 hidden sm:inline">
            20m Strict GPS Geofence
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {[
            { id: 'ALL', label: 'All' },
            { id: 'POTHOLE', label: 'Potholes' },
            { id: 'WATER_LEAK', label: 'Water' },
            { id: 'STREETLIGHT', label: 'Lights' },
            { id: 'FRAUD', label: 'Blocked Fraud', danger: true },
          ].map((btn) => (
            <button
              key={btn.id}
              type="button"
              onClick={() => setCategoryFilter(btn.id)}
              className={`px-2.5 py-1 text-xs font-bold transition cursor-pointer border ${
                categoryFilter === btn.id
                  ? btn.danger
                    ? 'bg-[#C81E1E] text-white border-[#C81E1E]'
                    : 'bg-[#003A70] text-white border-[#003A70]'
                  : btn.danger
                  ? 'bg-[#FEF2F2] text-[#C81E1E] hover:bg-[#FADDDD] border-[#FECACA]'
                  : 'bg-white text-[#333333] hover:bg-[#EDF4FA] border-[#DCE3EC]'
              }`}
            >
              {btn.label}
            </button>
          ))}

          <button
            type="button"
            onClick={() => setMapStyle((s) => (s === 'STREET' ? 'SATELLITE' : 'STREET'))}
            className={`px-2.5 py-1 rounded-[2px] text-xs font-bold flex items-center gap-1 transition cursor-pointer border ${
              mapStyle === 'SATELLITE'
                ? 'bg-[#003A70] text-white border-[#003A70]'
                : 'bg-white text-[#003A70] hover:bg-[#EDF4FA] border-[#C8DDF0]'
            }`}
            title="Toggle High-Resolution Satellite Aerial Imagery"
          >
            <Satellite className="w-3.5 h-3.5" />
            {mapStyle === 'SATELLITE' ? 'Satellite ON' : 'Satellite'}
          </button>

          <button
            type="button"
            onClick={() => setShowHotspots((v) => !v)}
            className={`px-2.5 py-1 rounded-[2px] text-xs font-bold flex items-center gap-1 transition cursor-pointer border ${
              showHotspots
                ? 'bg-[#C81E1E] text-white border-[#C81E1E]'
                : 'bg-white text-[#374151] hover:bg-[#FEF2F2] border-[#DCE3EC]'
            }`}
            title="Toggle Citizen Impact & SLA Risk Hotspots"
          >
            <Flame className="w-3.5 h-3.5" />
            Hotspots
          </button>

          <button
            type="button"
            onClick={() => setShowFleet((v) => !v)}
            className={`px-2.5 py-1 rounded-[2px] text-xs font-semibold flex items-center gap-1 transition cursor-pointer border ${
              showFleet
                ? 'bg-[#EDF4FA] text-[#003A70] border-[#C8DDF0]'
                : 'bg-white text-slate-500 border-slate-200'
            }`}
          >
            <Truck className="w-3.5 h-3.5" />
            Contractors
          </button>

          <button
            type="button"
            onClick={handleResetView}
            title="Reset District View"
            className="p-1.5 rounded-md bg-white text-slate-600 hover:bg-slate-100 border border-slate-200 cursor-pointer"
          >
            <Crosshair className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      <div className="relative h-[430px] w-full">
        <div ref={containerRef} className="h-full w-full" />

        <div className="absolute bottom-3 left-3 z-[400] bg-white/95 backdrop-blur-xs border border-slate-200 rounded-lg px-3 py-2 shadow-md text-[11px] flex flex-wrap items-center gap-3">
          <span className="flex items-center gap-1.5 font-medium text-slate-700">
            <span className="w-2.5 h-2.5 rounded-full bg-amber-600" /> Pothole
          </span>
          <span className="flex items-center gap-1.5 font-medium text-slate-700">
            <span className="w-2.5 h-2.5 rounded-full bg-sky-600" /> Water Leak
          </span>
          <span className="flex items-center gap-1.5 font-medium text-slate-700">
            <span className="w-2.5 h-2.5 rounded-full bg-indigo-600" /> Streetlight
          </span>
          <span className="flex items-center gap-1.5 font-medium text-emerald-700">
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-600" /> Certified
          </span>
          <span className="flex items-center gap-1.5 font-semibold text-red-700">
            <ShieldAlert className="w-3.5 h-3.5 text-red-600" /> Blocked Fraud
          </span>
        </div>
      </div>
    </div>
  );
}
