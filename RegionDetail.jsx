import React, { useMemo, useEffect } from 'react';
import { MapContainer, TileLayer, GeoJSON, useMap } from 'react-leaflet';
import * as topojson from 'topojson-client';
import {
    Chart as ChartJS,
    CategoryScale,
    LinearScale,
    BarElement,
    Title,
    Tooltip,
    Legend
} from 'chart.js';
import { Bar } from 'react-chartjs-2';

import topoData from '../assets/jawa-timur-simplified-topo.json';

ChartJS.register(
    CategoryScale,
    LinearScale,
    BarElement,
    Title,
    Tooltip,
    Legend
);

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

const WARNA_CLUSTER = {
    0: '#b8cde0', 
    1: '#7fa3c1', 
    2: '#4a7596', 
    3: '#294b63', 
    4: '#132a3e'
};

const DETAIL_CLUSTER = {
    0: { warna: WARNA_CLUSTER[0], deskripsi: 'Kelompok Capaian Rendah / Berkembang' },
    1: { warna: WARNA_CLUSTER[1], deskripsi: 'Kelompok Capaian Sedang-Bawah' },
    2: { warna: WARNA_CLUSTER[2], deskripsi: 'Kelompok Capaian Menengah' },
    3: { warna: WARNA_CLUSTER[3], deskripsi: 'Kelompok Capaian Sedang-Tinggi' },
    4: { warna: WARNA_CLUSTER[4], deskripsi: 'Kelompok Capaian Sangat Tinggi / Unggul' }
};

const WARNA_GRAFIK_WILAYAH = '#2563eb';
const WARNA_GRAFIK_RATARATA = '#cbd5e1';

const konversiKeAngka = (val) => {
    if (val === null || val === undefined) return NaN;
    if (typeof val === 'number') return isNaN(val) ? NaN : val;
    
    let str = val.toString().trim();
    if (str === '' || str === '-') return NaN;

    str = str.replace(/[^0-9.,-]/g, '');

    if (str.includes('.') && str.includes(',')) {
        str = str.replace(/\./g, '').replace(',', '.');
    } 
    else if (str.includes(',') && !str.includes('.')) {
        const parts = str.split(',');
        if (parts[1] && parts[1].length === 2) {
            str = str.replace(',', '.');
        } else {
            str = str.replace(/,/g, '');
        }
    }
    else if ((str.match(/\./g) || []).length > 1) {
        str = str.replace(/\./g, '');
    }

    const parsed = parseFloat(str);
    return isNaN(parsed) ? NaN : parsed;
};

function ChangeMapView({ bounds, center }) {
    const map = useMap();
    useEffect(() => {
        if (bounds && bounds[0][0] !== 90) {
            map.fitBounds(bounds, { padding: [40, 40] });
        } else if (center) {
            map.setView(center, 10);
        }
        const timer = setTimeout(() => { map.invalidateSize(); }, 350);
        return () => clearTimeout(timer);
    }, [bounds, center, map]);
    return null;
}

export default function RegionDetail({ namaWilayah, dataWilayah, onKembali }) {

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

    const formatLabelHeader = (key) => {
        if (!key) return "";
        const parts = key.split('_');
        const kataTerakhir = parts[parts.length - 1];
        if (kataTerakhir && kataTerakhir.length <= 12) {
            return kataTerakhir;
        }
        return key.length > 15 ? key.substring(0, 12) + '...' : key;
    };

    const dataSpesifik = useMemo(() => {
        if (!dataWilayah || dataWilayah.length === 0 || !namaWilayah) return null;

        const kodeTarget = Object.keys(MAPPING_KODE_JATIM).find(
            k => MAPPING_KODE_JATIM[k].toLowerCase() === namaWilayah.toLowerCase()
        );

        if (kodeTarget) {
            const matchByCode = dataWilayah.find((w) => {
                const stringWilayah = Object.values(w).join(" ");
                const kodeDitemukan = stringWilayah.match(/\b35\d{2}\b/);
                return kodeDitemukan && kodeDitemukan[0] === kodeTarget;
            });
            if (matchByCode) return matchByCode;
        }

        return dataWilayah.find((w) => {
            const namaExcelRaw = w['Kabupaten/Kota'] || w['Kabupaten'] || w['Kota'] || w['Nama'] || w['Wilayah'] || w['nama_wilayah'] || w['nama'] || w['wilayah'] || "";
            const namaExcelClean = bersihkanNamaMurni(namaExcelRaw);
            const namaTargetClean = bersihkanNamaMurni(namaWilayah);

            if (!namaExcelClean || !namaTargetClean) return false;

            const isExcelKota = namaExcelRaw.toString().toLowerCase().includes("kota");
            const isTargetKota = namaWilayah.toString().toLowerCase().includes("kota");

            return namaExcelClean === namaTargetClean && isExcelKota === isTargetKota;
        }) || null;
    }, [namaWilayah, dataWilayah]);

    const clusterId = useMemo(() => {
        if (!dataSpesifik) return null;

        const foundKey = Object.keys(dataSpesifik).find(
            k => k.toLowerCase() === 'cluster' || k.toLowerCase() === 'kategori' || k.toLowerCase() === 'label' || k.toLowerCase() === 'klaster'
        );

        const val = foundKey ? dataSpesifik[foundKey] : null;
        const num = konversiKeAngka(val);
        return !isNaN(num) ? Math.floor(num) : null;
    }, [dataSpesifik]);

    const infoClusterWilayah = useMemo(() => {
        if (clusterId !== null && DETAIL_CLUSTER[clusterId] !== undefined) {
            return DETAIL_CLUSTER[clusterId];
        }
        return { warna: '#d9e4ec', deskripsi: 'Belum Masuk Kategori / Data Tidak Lengkap' };
    }, [clusterId]);

    const geoJsonTerfilter = useMemo(() => {
        if (!topoData) return null;
        let geoDataMentah = topoData;

        if (topoData.type === "Topology" && topoData.objects) {
            const keys = Object.keys(topoData.objects);
            geoDataMentah = topojson.feature(topoData, topoData.objects[keys[0]]);
        }

        if (!geoDataMentah || !geoDataMentah.features) return null;

        const namaTargetClean = bersihkanNamaMurni(namaWilayah);
        const isTargetKota = namaWilayah.toLowerCase().includes('kota');

        const fiturSesuai = geoDataMentah.features.filter(f => {
            const kodePetaRaw = f.id || f.properties?.id || f.properties?.CC_2 || f.properties?.bps_code || f.properties?.KODE;
            const kodePeta = bersihkanKode(kodePetaRaw);
            const namaResmiPeta = MAPPING_KODE_JATIM[kodePeta] || f.properties?.name || "";

            if (namaResmiPeta) {
                const cocokNama = bersihkanNamaMurni(namaResmiPeta) === namaTargetClean;
                const isPetaKota = namaResmiPeta.toLowerCase().includes('kota');
                return cocokNama && (isTargetKota === isPetaKota);
            }

            return false;
        });

        return { type: "FeatureCollection", features: fiturSesuai };
    }, [namaWilayah]);

    const propertiPeta = useMemo(() => {
        let minLat = 90, maxLat = -90, minLng = 180, maxLng = -180;
        let totalLat = 0, totalLng = 0;
        let jumlahTitik = 0;

        if (geoJsonTerfilter && geoJsonTerfilter.features.length > 0) {
            const feature = geoJsonTerfilter.features[0];
            if (feature.geometry && feature.geometry.coordinates) {
                const ekstrakKoordinat = (coords) => {
                    if (Array.isArray(coords[0]) && typeof coords[0][0] === 'number') {
                        coords.forEach(c => {
                            const lng = c[0]; const lat = c[1];
                            totalLng += lng; totalLat += lat; jumlahTitik++;
                            if (lat < minLat) minLat = lat; if (lat > maxLat) maxLat = lat;
                            if (lng < minLng) minLng = lng; if (lng > maxLng) maxLng = lng;
                        });
                    } else {
                        coords.forEach(subCoords => ekstrakKoordinat(subCoords));
                    }
                };
                ekstrakKoordinat(feature.geometry.coordinates);
                if (jumlahTitik > 0) {
                    return {
                        center: [totalLat / jumlahTitik, totalLng / jumlahTitik],
                        bounds: [[minLat, minLng], [maxLat, maxLng]]
                    };
                }
            }
        }
        return { center: [-7.6500, 112.6000], bounds: null };
    }, [geoJsonTerfilter]);

    const indikatorKeys = useMemo(() => {
        if (!dataWilayah || dataWilayah.length === 0) return [];
        
        const nonIndikatorPattern = /^(id|kode|kabupaten|kota|nama|wilayah|nama_wilayah|cluster|kategori|label|cluster_id|klaster)$/i;

        const setKunci = new Set();
        dataWilayah.forEach(item => {
            Object.keys(item).forEach(k => {
                if (!nonIndikatorPattern.test(k.trim())) {
                    setKunci.add(k);
                }
            });
        });

        return Array.from(setKunci).filter(key => {
            return dataWilayah.some(w => !isNaN(konversiKeAngka(w[key])));
        });
    }, [dataWilayah]);

    const rataRataJatim = useMemo(() => {
        if (!dataWilayah || dataWilayah.length === 0 || indikatorKeys.length === 0) return {};
        const avgObj = {};
        
        indikatorKeys.forEach(key => {
            let total = 0;
            let count = 0;
            
            dataWilayah.forEach(curr => {
                const val = konversiKeAngka(curr[key]);
                if (!isNaN(val)) {
                    total += val;
                    count++;
                }
            });
            
            avgObj[key] = count > 0 ? total / count : 0;
        });
        
        return avgObj;
    }, [dataWilayah, indikatorKeys]);

    const barChartData = useMemo(() => {
        const labels = indikatorKeys.map(k => formatLabelHeader(k));
        const nilaiWilayah = indikatorKeys.map(k => {
            const num = konversiKeAngka(dataSpesifik?.[k]);
            return !isNaN(num) ? num : 0;
        });
        const nilaiRataRata = indikatorKeys.map(k => rataRataJatim[k] || 0);

        return {
            labels,
            datasets: [
                {
                    label: `Nilai ${namaWilayah}`,
                    data: nilaiWilayah,
                    backgroundColor: WARNA_GRAFIK_WILAYAH,
                    borderRadius: 4,
                },
                {
                    label: 'Rata-Rata Jawa Timur',
                    data: nilaiRataRata,
                    backgroundColor: WARNA_GRAFIK_RATARATA,
                    borderRadius: 4,
                }
            ]
        };
    }, [indikatorKeys, dataSpesifik, rataRataJatim, namaWilayah]);

    const barChartOptions = {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
            legend: {
                position: 'top',
                labels: { font: { size: 11, weight: 'bold' } }
            },
            tooltip: {
                callbacks: {
                    title: (items) => {
                        const idx = items[0].dataIndex;
                        return indikatorKeys[idx] || items[0].label;
                    },
                    label: (context) => {
                        const val = context.raw;
                        return `${context.dataset.label}: ${val.toLocaleString('id-ID')}`;
                    }
                }
            }
        },
        scales: {
            x: {
                ticks: { font: { size: 10 }, maxRotation: 0 },
                grid: { display: false }
            },
            y: {
                beginAtZero: true,
                ticks: {
                    font: { size: 9 },
                    callback: function(value) {
                        return value.toLocaleString('id-ID');
                    }
                },
                grid: { color: '#f1f5f9' }
            }
        }
    };

    // ANALISIS DINAMIS PERBAIKAN (SOLUSI DENGAN DETEKSI KATA KUNCI INDIKATOR OTOMATIS)
    const analisisDinamis = useMemo(() => {
        if (!dataSpesifik) return null;

        const diAtasRata = [];
        const diBawahRata = [];

        indikatorKeys.forEach(key => {
            const val = konversiKeAngka(dataSpesifik[key]) || 0;
            const avg = rataRataJatim[key] || 0;
            if (val >= avg) {
                diAtasRata.push(key);
            } else {
                diBawahRata.push(key);
            }
        });

        const totalIndikator = indikatorKeys.length || 1;
        const persenDiAtas = ((diAtasRata.length / totalIndikator) * 100).toFixed(0);
        const persenDiBawah = ((diBawahRata.length / totalIndikator) * 100).toFixed(0);

        // Ambil sampel nama indikator yang di bawah rata-rata
        const sampelDiBawah = diBawahRata.length > 0 
            ? diBawahRata.slice(0, 3).map(k => formatLabelHeader(k)).join(', ') 
            : 'seluruh indikator';

        // FUNGSI LOGIKA SOLUSI OTOMATIS BERDASARKAN KATA KUNCI INDIKATOR
        const buatSolusiOtomatis = (listIndikatorBawah, listIndikatorAtas) => {
            const rekomendasi = [];
            const indikatorEvaluasi = listIndikatorBawah.length > 0 ? listIndikatorBawah : listIndikatorAtas;
            
            // Gabungkan teks indikator untuk pencocokan kata kunci
            const gabunganTeks = indikatorEvaluasi.join(' ').toLowerCase();

            // 1. Pendidikan & Sekolah
            if (/sekolah|didik|lama_sekolah|harapan_lama|rls|hls|buta_huruf|ijazah|literasi/.test(gabunganTeks)) {
                if (listIndikatorBawah.length > 0) {
                    rekomendasi.push("Meningkatkan akses dan sarana pendidikan daerah melalui program beasiswa, perbaikan fasilitas sekolah, serta pemerataan tenaga pengajar.");
                    rekomendasi.push("Menyiapkan program intervensi untuk menekan angka putus sekolah dan mendorong partisipasi pendidikan tinggi.");
                } else {
                    rekomendasi.push("Mempertahankan mutu pendidikan unggul dengan meningkatkan fasilitas pembelajaran modern dan pelatihan kualitas pendidik.");
                }
            }

            // 2. Ketenagakerjaan & Pengangguran
            if (/pengangguran|tpt|kerja|tenaga_kerja|angkatan_kerja|bekerja|pengangguran_terbuka/.test(gabunganTeks)) {
                if (listIndikatorBawah.length > 0) {
                    rekomendasi.push("Memperluas pelatihan vokasi, sertifikasi keahlian, dan bursa kerja (job fair) untuk mempercepat penyerapan tenaga kerja lokal.");
                    rekomendasi.push("Mendorong kemitraan antara pusat pelatihan kerja (BLK) dengan industri dan pelaku UMKM setempat.");
                } else {
                    rekomendasi.push("Menjaga stabilitas tingkat penyerapan tenaga kerja dengan memfasilitasi investasi daerah dan penciptaan lapangan kerja baru.");
                }
            }

            // 3. Pertanian, Pangan & Perkebunan
            if (/pupuk|tani|padi|beras|panen|pertanian|kebun|lahan|pangan|produksi_padi|produksi_tani/.test(gabunganTeks)) {
                if (listIndikatorBawah.length > 0) {
                    rekomendasi.push("Memaksimalkan alokasi serta penyaluran insentif pertanian, bantuan alokasi pupuk, dan bantuan alat sistem pertanian modern sebelum masa tanam.");
                    rekomendasi.push("Memperbaiki jaringan irigasi dan memberikan pendampingan teknis kepada kelompok tani setempat.");
                } else {
                    rekomendasi.push("Menjaga produktivitas sektor pertanian dengan modernisasi alsintan dan peningkatan manajemen rantai pasok hasil panen.");
                }
            }

            // 4. Kesehatan & Stunting
            if (/kesehatan|stunting|gizi|puskesmas|posyandu|imunisasi|kematian|bayi|faskes|rsud/.test(gabunganTeks)) {
                if (listIndikatorBawah.length > 0) {
                    rekomendasi.push("Memperkuat layanan kesehatan dasar melalui penambahan sarana puskesmas, peningkatan gizi balita, dan pendampingan kesehatan masyarakat.");
                } else {
                    rekomendasi.push("Meningkatkan standar pelayanan mutu kesehatan dan integrasi sarana faskes berbasis teknologi digital.");
                }
            }

            // 5. Kemiskinan & Ekonomi
            if (/miskin|kemiskinan|pDRB|pendapatan|pengeluaran|ekonomi|perekonomian|kesejahteraan/.test(gabunganTeks)) {
                if (listIndikatorBawah.length > 0) {
                    rekomendasi.push("Menyalurkan program perlindungan sosial tepat sasaran dan pemberdayaan ekonomi berbasis usaha mikro/kreatif lokal.");
                } else {
                    rekomendasi.push("Memperkuat ketahanan ekonomi lokal dengan stimulus investasi strategis dan perlindungan daya beli masyarakat.");
                }
            }

            // 6. Infrastruktur & Fasilitas Publik
            if (/jalan|air|sanitasi|listrik|bangunan|infrastruktur|jembatan|akses/.test(gabunganTeks)) {
                if (listIndikatorBawah.length > 0) {
                    rekomendasi.push("Mempercepat pembangunan serta perbaikan konektivitas jalan, sanitasi, dan infrastruktur penunjang publik.");
                } else {
                    rekomendasi.push("Memelihara kualitas infrastruktur dasar guna mendukung kelancaran distribusi logistik dan aktivitas ekonomi.");
                }
            }

            // Solusi Umum Antisipatif / Generik jika tidak terdeteksi kata kunci khusus di atas
            if (rekomendasi.length === 0) {
                if (listIndikatorBawah.length > 0) {
                    rekomendasi.push(`Mencermati histori capaian rendah pada indikator (${sampelDiBawah}), pemerintah daerah perlu menyusun langkah intervensi dan alokasi bantuan anggaran lebih awal sebelum periode rawan.`);
                    rekomendasi.push("Pemerataan sarana pendukung dan otomatisasi sistem pencatatan data lapangan untuk memantau perkembangan secara riil.");
                } else {
                    rekomendasi.push("Menjaga konsistensi performa dengan pemantauan berkala agar nilai indikator tetap unggul pada periode mendatang.");
                    rekomendasi.push("Menjadikan tata kelola daerah ini sebagai contoh tolok ukur bagi wilayah lainnya.");
                }
            }

            // Rekomendasi tambahan penutup
            rekomendasi.push("Melakukan evaluasi kerja secara berkala per triwulan dan memperkuat koordinasi lintas instansi/dinas terkait.");

            return rekomendasi;
        };

        const langkahRekomendasi = buatSolusiOtomatis(diBawahRata, diAtasRata);

        let alasanClusterLogis = "";

        if (clusterId === 4) {
            alasanClusterLogis = `Wilayah ${namaWilayah} masuk ke dalam Cluster 4 (${DETAIL_CLUSTER[4].deskripsi}) karena secara keseluruhan profil datanya memiliki kesamaan paling dekat dengan kelompok performa terbaik. Sebanyak ${diAtasRata.length} dari ${totalIndikator} indikator (${persenDiAtas}%) nilainya berhasil melampaui rata-rata Jawa Timur, menjadikan wilayah ini unggul di tingkat provinsi.`;
        } else if (clusterId === 3) {
            alasanClusterLogis = `Wilayah ${namaWilayah} berada dalam Cluster 3 (${DETAIL_CLUSTER[3].deskripsi}) karena sebagian besar nilai indikatornya mendekati kelompok capaian tinggi. Tercatat ${diAtasRata.length} indikator (${persenDiAtas}%) sudah di atas rata-rata provinsi, sedangkan ${diBawahRata.length} indikator (${persenDiBawah}%) masih berada di bawah standar rata-rata.`;
        } else if (clusterId === 2) {
            alasanClusterLogis = `Wilayah ${namaWilayah} dikelompokkan ke dalam Cluster 2 (${DETAIL_CLUSTER[2].deskripsi}) karena secara keseluruhan nilai indikatornya berada di tingkat menengah. Performa wilayah ini berada pas di sekitar angka rata-rata provinsi (tidak terlalu tinggi dan tidak terlalu rendah).`;
        } else if (clusterId === 1) {
            alasanClusterLogis = `Wilayah ${namaWilayah} dikelompokkan ke dalam Cluster 1 (${DETAIL_CLUSTER[1].deskripsi}) karena meskipun ada ${diAtasRata.length} indikator (${persenDiAtas}%) yang bagus, nilai pada ${diBawahRata.length} indikator lainnya (${persenDiBawah}%) masih memiliki selisih angka yang cukup jauh di bawah rata-rata Jawa Timur.`;
        } else if (clusterId === 0) {
            alasanClusterLogis = `Wilayah ${namaWilayah} berada di Cluster 0 (${DETAIL_CLUSTER[0].deskripsi}) karena sebanyak ${diBawahRata.length} dari ${totalIndikator} indikator (${persenDiBawah}%) nilainya masih berada di bawah rata-rata Jawa Timur. Pada grafik, sebagian besar batang biru milik ${namaWilayah} tampak lebih rendah dibanding batang abu-abu rata-rata provinsi.`;
        } else {
            alasanClusterLogis = `Wilayah ${namaWilayah} belum terkelompokkan secara spesifik karena data indikator belum lengkap.`;
        }

        return {
            diAtasRata,
            diBawahRata,
            alasanClusterLogis,
            langkahRekomendasi
        };
    }, [dataSpesifik, indikatorKeys, rataRataJatim, clusterId, namaWilayah]);

    const minChartWidthPx = Math.max(500, indikatorKeys.length * 80);

    return (
        <div className="bg-slate-50 p-6 rounded-xl border border-slate-200 shadow-sm w-full h-full min-h-[500px]">
            <div className="flex items-center justify-between mb-6">
                <h2 className="text-2xl font-bold text-slate-800 tracking-tight">
                    Detail Wilayah: <span className="text-blue-600">{namaWilayah}</span>
                </h2>
                <button 
                    onClick={onKembali} 
                    className="px-3 py-1.5 bg-slate-200 hover:bg-slate-300 transition text-slate-700 text-xs font-semibold rounded-md shadow-sm"
                >
                    &larr; Kembali
                </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-stretch">
                <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm flex flex-col h-[350px]">
                    <h4 className="font-bold text-slate-700 mb-3 text-sm uppercase tracking-wide border-b pb-1 text-center">
                        Peta Wilayah {namaWilayah}
                    </h4>
                    <div className="w-full h-full rounded-lg overflow-hidden border border-slate-100 relative bg-slate-100" style={{ height: '270px', minHeight: '270px' }}>
                        {geoJsonTerfilter && geoJsonTerfilter.features.length > 0 ? (
                            <MapContainer center={propertiPeta.center} bounds={propertiPeta.bounds} zoom={10} zoomControl={false} style={{ width: '100%', height: '100%', background: '#eaf1f7' }} className="z-10">
                                <TileLayer url="https://{s.basemaps.cartocdn.com/light_nolabels/{z}/{x}/{y}{r}.png" />
                                <GeoJSON
                                    key={`geojson-${namaWilayah}-${clusterId}-${infoClusterWilayah.warna}`}
                                    data={geoJsonTerfilter}
                                    style={{
                                        fillColor: infoClusterWilayah.warna,
                                        weight: 1.8, 
                                        opacity: 1, 
                                        color: '#ffffff', 
                                        fillOpacity: 0.85
                                    }}
                                />
                                <ChangeMapView center={propertiPeta.center} bounds={propertiPeta.bounds} />
                            </MapContainer>
                        ) : (
                            <div className="absolute inset-0 flex items-center justify-center text-slate-400 text-xs italic p-4 text-center">
                                Memuat peta spasial wilayah {namaWilayah}...
                            </div>
                        )}
                    </div>
                </div>

                <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm flex flex-col justify-between h-[350px]">
                    <h4 className="font-bold text-slate-700 mb-2 text-sm uppercase tracking-wide border-b pb-1 text-center">
                        Grafik Perbandingan Data
                    </h4>
                    <div className="flex-1 w-full h-[270px] overflow-x-auto overflow-y-hidden">
                        <div style={{ minWidth: `${minChartWidthPx}px`, width: '100%', height: '100%' }}>
                            <Bar data={barChartData} options={barChartOptions} />
                        </div>
                    </div>
                </div>
            </div>

            <div className="mt-6 bg-white p-5 rounded-xl border border-slate-200 shadow-sm">
                <h4 className="font-bold text-slate-700 mb-3 text-sm uppercase tracking-wide border-b pb-1">
                    Hasil Analisis & Kategori Klaster
                </h4>
                
                {dataSpesifik && analisisDinamis ? (
                    <div className="text-slate-600 text-xs leading-relaxed space-y-4">
                        <div className="flex items-center gap-2 flex-wrap">
                            <span>Status Pengelompokan Wilayah <strong className="text-slate-800">{namaWilayah}</strong>:</span>
                            <span className="inline-flex items-center gap-1.5 px-3 py-1 bg-blue-100 text-blue-900 rounded-md border border-blue-300 font-bold text-xs">
                                <span className="w-2.5 h-2.5 rounded-full inline-block" style={{ backgroundColor: infoClusterWilayah.warna }}></span>
                                {clusterId !== null ? `Cluster ${clusterId}` : 'Tanpa Cluster'} ({infoClusterWilayah.deskripsi})
                            </span>
                        </div>

                        <div className="w-full overflow-x-auto pb-2">
                            <div className="flex gap-3 min-w-max bg-slate-50 p-3 rounded-lg border border-slate-200">
                                {indikatorKeys.length > 0 ? (
                                    indikatorKeys.map((key) => {
                                        const nilaiRaw = dataSpesifik[key];
                                        const nilaiNum = konversiKeAngka(nilaiRaw);
                                        const nilaiTampil = !isNaN(nilaiNum) 
                                            ? nilaiNum.toLocaleString('id-ID') 
                                            : (nilaiRaw ?? '-');

                                        return (
                                            <div key={key} className="flex flex-col min-w-[150px] max-w-[220px] bg-white p-2.5 rounded border border-slate-200 shadow-xs">
                                                <span className="text-[10px] text-slate-500 font-semibold uppercase truncate" title={key}>
                                                    {key}
                                                </span>
                                                <span className="text-sm font-bold text-slate-800 mt-1">
                                                    {nilaiTampil}
                                                </span>
                                            </div>
                                        );
                                    })
                                ) : (
                                    <div className="text-slate-400 text-xs italic">Indikator bernilai angka tidak ditemukan dalam dataset wilayah ini.</div>
                                )}
                            </div>
                        </div>

                        <div className="bg-slate-50 p-4 rounded-lg border border-slate-200 space-y-4">
                            <div>
                                <h5 className="font-bold text-slate-800 mb-1.5 text-xs flex items-center gap-1.5">
                                    <span className="w-2 h-2 rounded-full bg-blue-600"></span>
                                    1. Petunjuk Membaca Warna Grafik Batang:
                                </h5>
                                <div className="space-y-1.5 text-slate-700 pl-3">
                                    <div className="flex items-center gap-2">
                                        <span className="w-3.5 h-3.5 rounded border border-slate-400 shrink-0" style={{ backgroundColor: WARNA_GRAFIK_WILAYAH }}></span>
                                        <span><strong>Batang Warna Biru Royal</strong>: Nilai capaian nyata milik {namaWilayah}.</span>
                                    </div>
                                    <div className="flex items-center gap-2">
                                        <span className="w-3.5 h-3.5 rounded border border-slate-400 shrink-0" style={{ backgroundColor: WARNA_GRAFIK_RATARATA }}></span>
                                        <span><strong>Batang Warna Abu-Abu</strong>: Standar Nilai Tengah / Rata-Rata Seluruh Kabupaten & Kota di Jawa Timur.</span>
                                    </div>
                                </div>
                            </div>

                            <div>
                                <h5 className="font-bold text-slate-800 mb-1.5 text-xs flex items-center gap-1.5">
                                    <span className="w-2 h-2 rounded-full bg-blue-600"></span>
                                    2. Alasan Mengapa Masuk Kelompok Ini ({clusterId !== null ? `Cluster ${clusterId}` : 'Non-Cluster'}):
                                </h5>
                                <p className="text-slate-700 leading-relaxed pl-3">
                                    {analisisDinamis.alasanClusterLogis}
                                </p>
                            </div>

                            <div>
                                <h5 className="font-bold text-slate-800 mb-1.5 text-xs flex items-center gap-1.5">
                                    <span className="w-2 h-2 rounded-full bg-blue-600"></span>
                                    3. Rincian Posisi Indikator Wilayah:
                                </h5>
                                <div className="text-slate-700 pl-3 space-y-1.5">
                                    <p>• <strong>Di atas Rata-Rata Jawa Timur (Unggul):</strong> {analisisDinamis.diAtasRata.length > 0 ? analisisDinamis.diAtasRata.join(', ') : 'Tidak ada'}. Pada variabel ini, posisi {namaWilayah} sudah melebihi standar rata-rata provinsi.</p>
                                    <p>• <strong>Di bawah Rata-Rata Jawa Timur (Perlu Perhatian):</strong> {analisisDinamis.diBawahRata.length > 0 ? analisisDinamis.diBawahRata.join(', ') : 'Tidak ada'}. Pada variabel ini, posisi {namaWilayah} masih berada di bawah nilai rata-rata provinsi.</p>
                                    <p className="text-[11px] text-slate-500 italic mt-1 bg-amber-50 p-2 rounded border border-amber-200">
                                        💡 <strong>Catatan Pengelompokan:</strong> Sistem mengelompokkan wilayah ini dengan menghitung gabungan seluruh indikator secara adil (vektor data multidimensi). Jadi, status klaster ditentukan dari kecocokan pola data secara menyeluruh, bukan hanya menghitung berapa jumlah indikator yang di atas atau di bawah rata-rata.
                                    </p>
                                </div>
                            </div>

                            <div className="pt-2 border-t border-slate-200">
                                <h5 className="font-bold text-slate-800 mb-1.5 text-xs flex items-center gap-1.5">
                                    <span className="w-2 h-2 rounded-full bg-blue-600"></span>
                                    4. Solusi & Rekomendasi Langkah Ke Depan:
                                </h5>
                                <ul className="list-disc pl-7 space-y-1.5 text-slate-700">
                                    {analisisDinamis.langkahRekomendasi.map((item, idx) => (
                                        <li key={idx}>{item}</li>
                                    ))}
                                </ul>
                            </div>
                        </div>
                    </div>
                ) : (
                    <p className="text-slate-400 italic text-xs">Data detail tidak ditemukan.</p>
                )}
            </div>
        </div>
    );
}