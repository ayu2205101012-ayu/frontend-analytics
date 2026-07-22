import React, { useEffect, useState } from 'react';
import { MapContainer as LeafletMap, TileLayer, GeoJSON, Marker } from 'react-leaflet';
import * as topojson from 'topojson-client';
import L from 'leaflet';

import topoData from '../assets/jawa-timur-simplified-topo.json';

const MAPPING_KODE_JATIM = {
  "3501": "Pacitan", "3502": "Ponorogo", "3503": "Trenggalek", "3504": "Tulungagung",
  "3505": "Blitar", "3506": "Kediri", "3507": "Malang", "3508": "Lumajang",
  "3509": "Jember", "3510": "Banyuwangi", "3511": "Bondowoso", "3512": "Situbondo",
  "3513": "Probolinggo", "3514": "Pasuruan", "3515": "Sidoarjo", "3516": "Mojokerto",
  "3517": "Jombang", "3518": "Nganjuk", "3519": "Madiun", "3520": "Magetan",
  "3521": "Ngawi", "3522": "Bojonegoro", "3523": "Tuban", "3524": "Lamongan",
  "3525": "Gresik", "3526": "Bangkalan", "3527": "Sampang", "3528": "Pamekasan",
  "3529": "Sumenep", "3571": "Kota Kediri", "3572": "Kota Blitar", "3573": "Kota Malang",
  "3574": "Kota Probolinggo", "3575": "Kota Pasuruan", "3576": "Kota Mojokerto",
  "3577": "Kota Madiun", "3578": "Kota Surabaya", "3579": "Kota Batu"
};

// KOORDINAT PRESISI DARATAN UTAMA UNTUK SETIAP WILAYAH (TIDAK AKAN MELAYANG KE LAUT)
const KOORDINAT_LABEL_PRESISI = {
  "3501": [-8.12, 111.15], // Pacitan
  "3502": [-7.92, 111.48], // Ponorogo
  "3503": [-8.10, 111.62], // Trenggalek
  "3504": [-8.08, 111.90], // Tulungagung
  "3505": [-8.12, 112.25], // Blitar
  "3506": [-7.82, 112.12], // Kediri
  "3507": [-8.08, 112.63], // Malang (Tarik naik ke daratan tengah)
  "3508": [-8.12, 113.12], // Lumajang
  "3509": [-8.18, 113.68], // Jember (Tarik naik ke daratan tengah)
  "3510": [-8.25, 114.22], // Banyuwangi
  "3511": [-7.92, 113.82], // Bondowoso
  "3512": [-7.72, 114.02], // Situbondo
  "3513": [-7.80, 113.32], // Probolinggo
  "3514": [-7.68, 112.82], // Pasuruan
  "3515": [-7.45, 112.70], // Sidoarjo
  "3516": [-7.55, 112.43], // Mojokerto
  "3517": [-7.55, 112.23], // Jombang
  "3518": [-7.60, 111.90], // Nganjuk
  "3519": [-7.62, 111.65], // Madiun
  "3520": [-7.65, 111.35], // Magetan
  "3521": [-7.40, 111.43], // Ngawi
  "3522": [-7.15, 111.68], // Bojonegoro
  "3523": [-6.95, 111.90], // Tuban
  "3524": [-7.08, 112.32], // Lamongan
  "3525": [-7.12, 112.55], // Gresik
  "3526": [-7.05, 112.92], // Bangkalan
  "3527": [-7.05, 113.25], // Sampang
  "3528": [-7.05, 113.50], // Pamekasan
  "3529": [-6.98, 113.85], // Sumenep (Daratan Madura Utama)
  "3571": [-7.81, 112.01], // Kota Kediri
  "3572": [-8.10, 112.16], // Kota Blitar
  "3573": [-7.98, 112.63], // Kota Malang
  "3574": [-7.75, 113.21], // Kota Probolinggo
  "3575": [-7.64, 112.90], // Kota Pasuruan
  "3576": [-7.46, 112.43], // Kota Mojokerto
  "3577": [-7.63, 111.52], // Kota Madiun
  "3578": [-7.25, 112.75], // Kota Surabaya
  "3579": [-7.87, 112.52]  // Kota Batu
};

const WARNA_CLUSTER = {
  0: '#b8cde0', 
  1: '#7fa3c1', 
  2: '#4a7596', 
  3: '#294b63', 
  4: '#132a3e'
};

export default function MapContainer({ dataWilayah, onPilihWilayah }) {
  const [geoJsonData, setGeoJsonData] = useState(null);
  const [daftarLabel, setDaftarLabel] = useState([]);

  const posisiTengah = [-7.6500, 112.6000];
  const batasWilayahJatim = [
    [-8.90, 110.80], 
    [-6.30, 116.00]  
  ];

  useEffect(() => {
    if (topoData && topoData.objects) {
      try {
        const namaObjek = Object.keys(topoData.objects)[0];
        const convertedGeoJson = topojson.feature(topoData, topoData.objects[namaObjek]);
        setGeoJsonData(convertedGeoJson);

        // Ekstrak daftar wilayah untuk Marker Label khusus
        const labels = [];
        convertedGeoJson.features.forEach((feature) => {
          const kodePetaRaw = feature.id || feature.properties.id || feature.properties.CC_2 || feature.properties.bps_code || feature.properties.KODE;
          const kodePeta = (kodePetaRaw || "").toString().replace(/[^0-9]/g, "").trim();
          const namaKab = MAPPING_KODE_JATIM[kodePeta] || feature.properties.name || "Daerah Jatim";

          if (KOORDINAT_LABEL_PRESISI[kodePeta]) {
            labels.push({
              kode: kodePeta,
              nama: namaKab,
              posisi: KOORDINAT_LABEL_PRESISI[kodePeta]
            });
          }
        });
        setDaftarLabel(labels);

      } catch (error) {
        console.error("Gagal membaca TopoJSON peta:", error);
      }
    }
  }, []);

  const bersihkanKode = (kode) => {
    if (!kode) return "";
    return kode.toString().replace(/[^0-9]/g, "").trim();
  };

  const bersihkanNamaMurni = (str) => {
    if (!str) return "";
    return str
      .toString()
      .toLowerCase()
      .replace(/[^a-z\s]/g, "")
      .replace(/kabupaten|kota|kab/g, "")
      .replace(/\s+/g, " ")
      .trim();
  };

  const ambilIdCluster = (matchObj) => {
    if (!matchObj) return null;
    const foundKey = Object.keys(matchObj).find(
      k => k.toLowerCase() === 'cluster' || k.toLowerCase() === 'kategori' || k.toLowerCase() === 'label'
    );
    const val = foundKey ? matchObj[foundKey] : null;
    return val !== null && val !== undefined ? parseInt(val) : null;
  };

  const temukanDataCluster = (kodePeta, namaAlternatif) => {
    if (!dataWilayah || dataWilayah.length === 0) return null;

    const matchByCode = dataWilayah.find((w) => {
      const stringWilayah = Object.values(w).join(" ");
      const kodeDitemukan = stringWilayah.match(/\b35\d{2}\b/);
      if (kodeDitemukan && kodePeta) {
        return kodeDitemukan[0] === kodePeta;
      }
      return false;
    });

    if (matchByCode) return matchByCode;

    return dataWilayah.find((w) => {
      const namaExcelRaw = w['Kabupaten/Kota'] || w['Kabupaten'] || w['Kota'] || w['Nama'] || w['Wilayah'] || w['nama_wilayah'] || "";
      const namaExcelClean = bersihkanNamaMurni(namaExcelRaw);
      const namaPetaClean = bersihkanNamaMurni(namaAlternatif);

      if (!namaExcelClean || !namaPetaClean) return false;

      const isExcelKota = namaExcelRaw.toString().toLowerCase().includes("kota");
      const isPetaKota = namaAlternatif.toString().toLowerCase().includes("kota");

      return namaExcelClean === namaPetaClean && isExcelKota === isPetaKota;
    });
  };

  const gayaWilayah = (feature) => {
    const kodePetaRaw = feature.id || feature.properties.id || feature.properties.CC_2 || feature.properties.bps_code || feature.properties.KODE;
    const kodePeta = bersihkanKode(kodePetaRaw);
    const namaResmi = MAPPING_KODE_JATIM[kodePeta] || feature.properties.name || "Daerah Jatim";

    const match = temukanDataCluster(kodePeta, namaResmi);
    const clusterId = ambilIdCluster(match);

    let warnaSektor = '#d9e4ec';
    if (clusterId !== null && WARNA_CLUSTER[clusterId] !== undefined) {
      warnaSektor = WARNA_CLUSTER[clusterId];
    }

    return {
      fillColor: warnaSektor,
      weight: 1.2,
      opacity: 1,
      color: '#ffffff',
      fillOpacity: 0.85,
    };
  };

  const onEachFeature = (feature, layer) => {
    const kodePetaRaw = feature.id || feature.properties.id || feature.properties.CC_2 || feature.properties.bps_code || feature.properties.KODE;
    const kodePeta = bersihkanKode(kodePetaRaw);
    const namaKab = MAPPING_KODE_JATIM[kodePeta] || feature.properties.name || "Daerah Jatim";

    const match = temukanDataCluster(kodePeta, namaKab);
    const clusterId = ambilIdCluster(match);
    const statusCluster = clusterId !== null ? `Cluster ${clusterId}` : "Belum Masuk Kategori";

    layer.bindPopup(`
      <div style="font-family: sans-serif; color: #1e293b; padding: 4px;">
        <h4 style="margin: 0 0 4px; font-size: 13px; font-weight: 600; color: #1e293b;">${namaKab}</h4>
        <div style="font-size: 11px; opacity: 0.85;">Kode Peta: <b>${kodePeta || '-'}</b></div>
        <div style="font-size: 11px; opacity: 0.85;">Kategori: <b>${statusCluster}</b></div>
      </div>
    `);

    layer.on({
      mouseover: (e) => {
        e.target.setStyle({ weight: 2.5, color: '#f8fafc', fillOpacity: 0.95 });
      },
      mouseout: (e) => {
        e.target.setStyle(gayaWilayah(feature));
      },
      click: () => {
        if (onPilihWilayah) {
          onPilihWilayah(namaKab);
        }
      }
    });
  };

  const buatCustomIconLabel = (teksNama) => {
    return L.divIcon({
      className: 'custom-text-label',
      html: `<div style="
        font-size: 9px; 
        font-weight: 700; 
        color: #ffffff; 
        text-shadow: 1px 1px 2px #000, -1px -1px 2px #000, 1px -1px 2px #000, -1px 1px 2px #000;
        white-space: nowrap;
        text-align: center;
        pointer-events: none;
      ">${teksNama}</div>`,
      iconSize: [80, 20],
      iconAnchor: [40, 10]
    });
  };

  if (!geoJsonData) return null;

  return (
    <div className="relative w-full h-full">
      <LeafletMap 
        center={posisiTengah} 
        zoom={8} 
        minZoom={7}
        maxZoom={11}
        maxBounds={batasWilayahJatim}
        maxBoundsViscosity={0.8}
        zoomControl={true} 
        style={{ height: '100%', width: '100%', background: '#eaf1f7' }}
        className="w-full h-full rounded-lg"
      >
        <TileLayer 
          url="https://{s}.basemaps.cartocdn.com/light_nolabels/{z}/{x}/{y}{r}.png"
          attribution='&copy; OpenStreetMap'
        />
        
        {/* Layer Polygon Wilayah */}
        <GeoJSON
          key={JSON.stringify(dataWilayah)}
          data={geoJsonData}
          style={gayaWilayah}
          onEachFeature={onEachFeature}
        />

        {/* Layer Marker Label Kustom Presisi */}
        {daftarLabel.map((item) => (
          <Marker
            key={item.kode}
            position={item.posisi}
            icon={buatCustomIconLabel(item.nama)}
            interactive={false}
          />
        ))}
      </LeafletMap>
    </div>
  );
}