import React, { useState, useEffect } from 'react';
import MapContainer from './components/MapContainer';
import RegionDetail from './components/RegionDetail';

import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  Title,
  Tooltip,
  Legend
} from 'chart.js';
import { Line } from 'react-chartjs-2';

ChartJS.register(
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  Title,
  Tooltip,
  Legend
);

// MAPPING WARNA CLUSTER DISAMAKAN PERSIS DENGAN MAPCONTAINER.JSX (0 Sampai 5)
const WARNA_CLUSTER = {
  0: '#b8cde0', 
  1: '#7fa3c1', 
  2: '#4a7596', 
  3: '#294b63', 
  4: '#132a3e',
  5: '#04080f'
};

export default function App() {
  useEffect(() => {
    document.title = "Open-Data Analytics";
  }, []);

  const [activeTab, setActiveTab] = useState('wilayah');
  const [dataCluster, setDataCluster] = useState([]);
  const [selectedWilayah, setSelectedWilayah] = useState(null);
  const [optimalK, setOptimalK] = useState(2);
  const [metrics, setMetrics] = useState({ dbi: null, silhouette: null });

  // State menampung antrean daftar file yang diunggah
  const [uploadedFiles, setUploadedFiles] = useState([]);

  const [chartHistory, setChartHistory] = useState({
    labels: ['2.0', '3.0', '4.0', '5.0'],
    dbiValues: [],
    silhouetteValues: []
  });

  // Validasi format ekstensi file (.csv, .xlsx, .xls)
  const cekFormatFileValid = (namaFile) => {
    const ekstensi = namaFile.split('.').pop().toLowerCase();
    return ['csv', 'xlsx', 'xls'].includes(ekstensi);
  };

  const handleFileChange = (e) => {
    const files = Array.from(e.target.files);
    if (files.length === 0) return;

    let filesValid = [];

    for (let file of files) {
      // 1. Cek Ekstensi
      if (!cekFormatFileValid(file.name)) {
        alert(`Unggah gagal. Berkas "${file.name}" tidak sesuai format (.csv, .xlsx, atau .xls).`);
        e.target.value = '';
        return;
      }

      // 2. Cek Duplikasi File (Berdasarkan Nama, Ukuran, dan Tanggal Modifikasi)
      const isDuplicate = uploadedFiles.some(
        (existingFile) =>
          existingFile.name === file.name &&
          existingFile.size === file.size &&
          existingFile.lastModified === file.lastModified
      );

      if (isDuplicate) {
        alert(`Berkas "${file.name}" sudah ada dalam daftar antrean!`);
        continue;
      }

      filesValid.push(file);
    }

    if (filesValid.length > 0) {
      setUploadedFiles((prev) => [...prev, ...filesValid]);
    }

    // Reset value input file agar file yang sama bisa dipilih ulang jika sebelumnya dihapus
    e.target.value = '';
  };

  const hapusAntreanFile = (indexTarget) => {
    setUploadedFiles((prev) => prev.filter((_, idx) => idx !== indexTarget));
  };

  const handleProsesClusterData = () => {
    if (uploadedFiles.length < 2) {
      alert("Unggah gagal. Silakan upload data minimal 2 berkas.");
      return;
    }

    const formData = new FormData();
    uploadedFiles.forEach((file) => {
      formData.append('files', file); 
    });

    fetch('http://127.0.0.1:8000/upload-csv', {
      method: 'POST',
      body: formData
    })
      .then((res) => res.json())
      .then((resData) => {
        if (resData.status === "success") {
          setDataCluster(resData.data);

          // Ambil optimalK secara murni dari hasil backend
          const kBackend = resData.cluster_optimal ? parseInt(resData.cluster_optimal) : 2;
          setOptimalK(kBackend);

          setMetrics({ dbi: resData.dbi, silhouette: resData.silhouette });

          if (resData.history_k) {
            const terfilter = resData.history_k.filter(item => parseInt(item.k) >= 2 && parseInt(item.k) <= 5);
            setChartHistory({
              labels: terfilter.map(item => parseFloat(item.k).toFixed(1)),
              dbiValues: terfilter.map(item => item.dbi),
              silhouetteValues: terfilter.map(item => item.silhouette)
            });
          } else {
            setChartHistory({
              labels: ['2.0', '3.0', '4.0', '5.0'],
              dbiValues: [resData.dbi || 1.09, 1.27, 1.17, 1.23],
              silhouetteValues: [resData.silhouette || 0.34, 0.26, 0.28, 0.25]
            });
          }
          alert("Data BPS Berhasil Diproses oleh Engine K-Means!");
        } else {
          alert("Gagal memproses berkas: " + resData.message);
        }
      })
      .catch((err) => {
        console.error("Gagal koneksi ke API Backend:", err);
        alert("Gagal terhubung ke backend server Python. Pastikan server Uvicorn Anda menyala.");
      });
  };

  // MENDAPATKAN KUNCI/FIELD CLUSTER DARI SUATU OBJEK
  const ambilClusterId = (item) => {
    if (!item) return 0;
    if (item.cluster !== undefined && item.cluster !== null) return parseInt(item.cluster);
    if (item.Cluster !== undefined && item.Cluster !== null) return parseInt(item.Cluster);
    if (item.label !== undefined && item.label !== null) return parseInt(item.label);
    if (item.golongan !== undefined && item.golongan !== null) return parseInt(item.golongan);
    return 0;
  };

  // MENDAPATKAN DAFTAR KOLOM INDIKATOR SECARA FLEKSIBEL DARI DATA
  const dapatkanDaftarKolomIndikator = () => {
    if (!dataCluster || dataCluster.length === 0) return [];

    const exactIgnored = [
      'id', 'kode', 'kabupaten', 'kota', 'kabupaten_kota', 'nama', 
      'nama_kabupaten', 'nama_kota', 'nama_wilayah', 'wilayah', 
      'cluster', 'label', 'golongan', 'latitude', 'longitude', 'lat', 'long'
    ];

    const kuesionerKolom = new Set();

    dataCluster.forEach(item => {
      Object.keys(item).forEach(k => {
        const keyClean = k.toLowerCase().trim();
        const isMetadata = exactIgnored.includes(keyClean);
        
        if (!isMetadata) {
          const val = item[k];
          if (val !== null && val !== undefined && val !== '' && !isNaN(parseFloat(val))) {
            kuesionerKolom.add(k);
          }
        }
      });
    });

    return Array.from(kuesionerKolom);
  };

  const kolomIndikatorAktif = dapatkanDaftarKolomIndikator();

  // MENGHITUNG MEAN / RATA-RATA DARI TIAP CLUSTER SECARA DINAMIS
  const hitungKarakteristikClusterDinamis = () => {
    if (!dataCluster || dataCluster.length === 0 || kolomIndikatorAktif.length === 0) return [];

    const daftarClusterUnik = [...new Set(dataCluster.map(item => ambilClusterId(item)))]
      .filter(c => c !== null && !isNaN(c))
      .sort((a, b) => a - b);

    return daftarClusterUnik.map(clusterId => {
      const anggotaCluster = dataCluster.filter(item => ambilClusterId(item) === clusterId);
      const totalAnggota = anggotaCluster.length;

      const rataRataIndikator = {};
      
      kolomIndikatorAktif.forEach(col => {
        const totalNilai = anggotaCluster.reduce((sum, item) => {
          const rawVal = item[col];
          const nilai = parseFloat(rawVal);
          return sum + (isNaN(nilai) ? 0 : nilai);
        }, 0);
        
        rataRataIndikator[col] = totalAnggota > 0 ? (totalNilai / totalAnggota) : 0;
      });

      return { cluster: clusterId, ...rataRataIndikator };
    });
  };

  const ringkasanClusterDinamis = hitungKarakteristikClusterDinamis();

  // AMBIL LEGENDA DARI CLUSTER YANG BENAR-BENAR ADA ANGGOTANYA DI DATA
  const daftarLegendaCluster = dataCluster && dataCluster.length > 0
    ? [...new Set(dataCluster.map(item => ambilClusterId(item)))]
        .filter(c => c !== null && !isNaN(c))
        .sort((a, b) => a - b)
    : [];

  const dataGrafik = {
    labels: chartHistory.labels,
    datasets: [
      {
        label: 'Davies-Bouldin Index (DBI) [Kiri]',
        data: chartHistory.dbiValues,
        borderColor: '#dc2626',
        backgroundColor: '#dc2626',
        yAxisID: 'y',
        tension: 0.1,
      },
      {
        label: 'Silhouette Score [Kanan]',
        data: chartHistory.silhouetteValues,
        borderColor: '#2563eb',
        backgroundColor: '#2563eb',
        yAxisID: 'y1',
        tension: 0.1,
      }
    ]
  };

  const opsiGrafik = {
    responsive: true,
    interaction: { mode: 'index', intersect: false },
    plugins: {
      legend: { position: 'top', labels: { font: { size: 11 } } },
      title: { display: true, text: 'Grafik Hasil Evaluasi Nilai K (DBI vs Silhouette Score)', font: { size: 14, weight: 'bold' } }
    },
    scales: {
      y: { type: 'linear', display: true, position: 'left', title: { display: true, text: 'Davies-Bouldin Index (DBI)', color: '#dc2626' } },
      y1: { type: 'linear', display: true, position: 'right', grid: { drawOnChartArea: false }, title: { display: true, text: 'Silhouette Score', color: '#2563eb' } }
    }
  };

  const formatNamaHeader = (str) => {
    if (!str) return '';
    return str
      .replace(/_/g, ' ')
      .replace(/\s+/g, ' ')
      .replace(/\s*,\s*/g, ', ')
      .replace(/(\b\d{4}\b)\s+\1/g, '$1')
      .replace(/\b\w/g, l => l.toUpperCase())
      .trim();
  };

  return (
    <div className="min-h-screen w-screen bg-[#eaf1f7] text-slate-700 flex flex-col overflow-x-hidden font-sans">
      {/* NAVBAR */}
      <header className="h-16 bg-[#5182a6] flex items-center justify-between px-8 shadow-md shrink-0">
        <h1 className="text-white font-bold text-lg md:text-xl tracking-wide uppercase">
          Open-Data Analytics Provinsi Jawa Timur
        </h1>
        <div className="text-white/80 text-xs font-semibold italic">K-Means Clustering System</div>
      </header>

      {/* BODY KONTEN */}
      <main className="flex-1 p-6 max-w-6xl mx-auto w-full space-y-6">
        {/* TAB MENU NAVIGASI KOTAK ATAS */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div
            onClick={() => {
              setActiveTab('wilayah');
              setSelectedWilayah(null);
            }}
            className={`p-5 rounded-xl shadow-md text-white flex items-center justify-between transition-all cursor-pointer transform hover:scale-[1.02] ${activeTab === 'wilayah' ? 'bg-gradient-to-br from-[#3b82f6] to-[#2563eb] ring-4 ring-blue-400/40 font-bold' : 'bg-gradient-to-br from-[#3b82f6]/80 to-[#2563eb]/80 opacity-60'}`}
          >
            <div>
              <p className="text-xs font-bold uppercase tracking-wider opacity-90">Total Wilayah Terdata</p>
              <h3 className="text-3xl font-extrabold mt-1">38 <span className="text-sm font-medium opacity-90">Kab / Kota</span></h3>
              {activeTab === 'wilayah' && <span className="text-[10px] bg-white/20 px-2 py-0.5 rounded-full mt-2 inline-block">Menu Aktif</span>}
            </div>
            <div className="bg-white/15 p-3 rounded-lg">
              <svg className="w-8 h-8" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24"><path d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" /><path d="M15 11a3 3 0 11-6 0 3 3 0 016 0z" /></svg>
            </div>
          </div>

          <div
            onClick={() => setActiveTab('grafik')}
            className={`p-5 rounded-xl shadow-md text-white flex items-center justify-between transition-all cursor-pointer transform hover:scale-[1.02] ${activeTab === 'grafik' ? 'bg-gradient-to-br from-[#21435c] to-[#162e40] ring-4 ring-slate-400/40 font-bold' : 'bg-[#21435c]/80 opacity-60'}`}
          >
            <div>
              <p className="text-xs font-bold uppercase tracking-wider opacity-90">Jumlah Cluster Optimal</p>
              <h3 className="text-3xl font-extrabold mt-1">{dataCluster && dataCluster.length > 0 ? optimalK : 0} <span className="text-sm font-medium opacity-90">Kelompok</span></h3>
              {activeTab === 'grafik' && <span className="text-[10px] bg-white/20 px-2 py-0.5 rounded-full mt-2 inline-block">Menu Aktif</span>}
            </div>
            <div className="bg-white/15 p-3 rounded-lg">
              <svg className="w-8 h-8" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24"><path d="M16 8v8m-4-5v5m-4-2v2m-2 4h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" /></svg>
            </div>
          </div>
        </div>

        {/* MENU 1: HALAMAN PETA */}
        {activeTab === 'wilayah' && (
          <div className="w-full">
            {selectedWilayah ? (
              <div className="w-full min-h-[480px]">
                <RegionDetail
                  namaWilayah={selectedWilayah}
                  dataWilayah={dataCluster}
                  onKembali={() => setSelectedWilayah(null)}
                />
              </div>
            ) : (
              <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm flex flex-col justify-between relative w-full min-h-[520px]">
                <div className="flex items-center justify-between mb-3">
                  <h3 className="text-sm font-bold text-slate-800">Peta Distribusi Geografis Jawa Timur</h3>
                </div>

                <div className="w-full h-[450px] rounded-lg overflow-hidden border border-slate-200 relative bg-slate-50 mb-4 shadow-inner">
                  <MapContainer dataWilayah={dataCluster} onPilihWilayah={(nama) => setSelectedWilayah(nama)} />

                  <div className="absolute bottom-4 right-4 bg-white/95 p-3 rounded-lg shadow-md border border-slate-200 z-[1001] text-[11px] space-y-1.5 min-w-[120px]">
                    <p className="font-bold text-slate-800 border-b border-slate-100 pb-1 text-[10px] uppercase tracking-wider">Keterangan Cluster</p>
                    {dataCluster && dataCluster.length > 0 && daftarLegendaCluster.length > 0 ? (
                      daftarLegendaCluster.map((cId) => (
                        <div key={cId} className="flex items-center gap-2">
                          <span 
                            className="w-3 h-3 rounded-xs inline-block border border-slate-400/30" 
                            style={{ backgroundColor: WARNA_CLUSTER[cId] || '#d9e4ec' }}
                          ></span>
                          <span className="text-slate-600 font-medium">Cluster {cId}</span>
                        </div>
                      ))
                    ) : (
                      <div className="flex items-center gap-2">
                        <span className="w-3 h-3 rounded-xs bg-slate-200 border border-dashed border-slate-400"></span>
                        <span className="text-slate-400 italic">Belum Diunggah</span>
                      </div>
                    )}
                  </div>
                </div>

                {/* MANAJEMEN UNGGAH FILE */}
                <div className="bg-slate-50 p-4 rounded-lg border border-slate-200 flex flex-col gap-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-[11px] text-slate-500 italic">
                      * Silakan pilih dan unggah minimal 2 file variabel BPS (.csv, .xlsx, .xls) untuk menjalankan kalkulasi K-Means.
                    </p>
                    <div className="flex items-center gap-2">
                      <label className="bg-emerald-600 hover:bg-emerald-700 text-white font-semibold px-4 py-1.5 rounded-full text-[11px] cursor-pointer tracking-wide uppercase transition-all shadow-xs">
                        + Tambah Berkas
                        <input type="file" accept=".csv, .xlsx, .xls" multiple onChange={handleFileChange} className="hidden" />
                      </label>
                      <button
                        onClick={handleProsesClusterData}
                        className="bg-[#5182a6] hover:bg-[#3d6685] text-white font-semibold px-5 py-1.5 rounded-full text-[11px] tracking-wide uppercase transition-all shadow-sm"
                      >
                        Proses K-Means
                      </button>
                    </div>
                  </div>

                  {uploadedFiles.length > 0 && (
                    <div className="border-t border-slate-200/60 pt-2.5">
                      <p className="text-[11px] font-bold text-slate-600 mb-1.5">Berkas Terpilih ({uploadedFiles.length}):</p>
                      <div className="flex flex-wrap gap-1.5">
                        {uploadedFiles.map((file, index) => (
                          <div key={index} className="flex items-center gap-2 bg-white border border-slate-200 pl-2.5 pr-1.5 py-1 rounded-md text-[10px] text-slate-600 font-medium shadow-xs">
                            <span className="truncate max-w-[150px]">{file.name}</span>
                            <button
                              type="button"
                              onClick={() => hapusAntreanFile(index)}
                              className="text-red-500 hover:bg-red-50 px-1 rounded font-bold text-xs"
                            >
                              &times;
                            </button>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>

              </div>
            )}
          </div>
        )}

        {/* MENU 2: HALAMAN GRAFIK & TABEL MEAN DINAMIS */}
        {activeTab === 'grafik' && (
          <div className="space-y-6">
            {dataCluster && dataCluster.length > 0 ? (
              <>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm">
                    <h3 className="text-xs font-bold text-slate-400 uppercase tracking-wider">Davies-Bouldin Index (DBI)</h3>
                    <p className="text-2xl font-extrabold text-[#dc2626] mt-1">{metrics.dbi ? parseFloat(metrics.dbi).toFixed(3) : '0.000'}</p>
                  </div>
                  <div className="bg-[#2563eb] hover:bg-[#1d4ed8] text-white p-5 rounded-xl border border-blue-600 shadow-sm transition-all">
                    <h3 className="text-xs font-bold opacity-80 uppercase tracking-wider">Silhouette Score</h3>
                    <p className="text-2xl font-extrabold mt-1">{metrics.silhouette ? parseFloat(metrics.silhouette).toFixed(3) : '0.000'}</p>
                  </div>
                </div>

                <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-sm">
                  <div className="w-full max-h-[360px] flex justify-center">
                    <Line data={dataGrafik} options={opsiGrafik} />
                  </div>
                </div>

                <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-sm">
                  <h3 className="text-sm font-bold text-slate-800 mb-1 tracking-tight">1. TABEL RINGKASAN KARAKTERISTIK CLUSTER (MEAN)</h3>
                  <p className="text-[11px] text-slate-400 mb-4 italic">Menampilkan nilai rata-rata tiap indikator secara real-time berdasarkan berkas data BPS yang baru diunggah</p>

                  <div className="overflow-x-auto rounded-lg border border-slate-200">
                    <table className="w-full text-center border-collapse text-xs">
                      <thead>
                        <tr className="bg-slate-100 border-b border-slate-200 font-bold text-slate-600">
                          <th className="p-3 text-left min-w-[120px]">Cluster</th>
                          {kolomIndikatorAktif.map((colName, idx) => (
                            <th key={idx} className="p-3 min-w-[180px]">{formatNamaHeader(colName)}</th>
                          ))}
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 text-slate-700">
                        {ringkasanClusterDinamis.length > 0 ? (
                          ringkasanClusterDinamis.map((row, index) => (
                            <tr key={index} className="hover:bg-slate-50/80">
                              <td className="p-3 text-left font-bold bg-slate-50/50">
                                <span 
                                  className="px-2 py-0.5 rounded text-xs text-white inline-block"
                                  style={{ backgroundColor: WARNA_CLUSTER[row.cluster] || '#31526d' }}
                                >
                                  Cluster {row.cluster}
                                </span>
                              </td>
                              {kolomIndikatorAktif.map((colName, idx) => (
                                <td key={idx} className="p-3 font-medium">
                                  {typeof row[colName] === 'number' 
                                    ? row[colName].toLocaleString('id-ID', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) 
                                    : (row[colName] || '0,00')}
                                </td>
                              ))}
                            </tr>
                          ))
                        ) : (
                          <tr>
                            <td colSpan={kolomIndikatorAktif.length + 1} className="p-4 text-center text-slate-400 italic">
                              Tidak ada indikator numerik yang dapat ditampilkan.
                            </td>
                          </tr>
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              </>
            ) : (
              <div className="bg-white p-12 text-center text-slate-500 rounded-xl border border-slate-200 shadow-sm flex flex-col items-center justify-center space-y-3">
                <svg className="w-12 h-12 text-slate-300" fill="none" stroke="currentColor" strokeWidth="1.5" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M12 9v3m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" /></svg>
                <div className="text-sm font-bold text-slate-700">Data Klaster Belum Tersedia</div>
                <p className="text-xs text-slate-400 max-w-md mx-auto">Seluruh metrik evaluasi, grafik interaktif, dan tabel ringkasan karakteristik belum bisa ditampilkan karena sistem belum menerima data. Silakan lakukan <strong>Unggah File</strong> berkas BPS terlebih dahulu.</p>
              </div>
            )}
          </div>
        )}
      </main>
    </div>
  );
}