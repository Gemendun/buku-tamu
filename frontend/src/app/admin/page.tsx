'use client';
import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import axios from 'axios';
import styles from './admin.module.css';

const API_BASE = 'http://localhost:8000/api/v1';

interface FaceData {
  nama: string;
  jabatan: string;
  registered_at: string;
  edited_at?: string;
  n_frames: number;
  foto_url?: string;
}

interface VisitLogData {
  id: number;
  nama: string;
  jabatan: string;
  keperluan: string;
  instansi_asal: string;
  tujuan_divisi: string;
  waktu_masuk: string;
  edited_at?: string;
  akurasi: string;
  metode: string;
  foto_url?: string;
}

export default function AdminDashboard() {
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [pin, setPin] = useState('');
  const [pinError, setPinError] = useState(false);
  const ADMIN_PIN = '123456';

  const [faces, setFaces] = useState<FaceData[]>([]);
  const [visits, setVisits] = useState<VisitLogData[]>([]);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const resolvePhotoUrl = (url?: string) => {
    if (!url) return '';
    if (url.startsWith('/uploads')) return `http://localhost:8000${url}`;
    return url;
  };

  const [filterMetode, setFilterMetode] = useState<'all' | 'biometrik' | 'manual'>('all');
  const [filterDateRange, setFilterDateRange] = useState<'all' | 'today' | '7days' | 'month'>('all');
  const [showFilterMenu, setShowFilterMenu] = useState(false);
  const filterRef = React.useRef<HTMLDivElement>(null);

  const [filterFaceSample, setFilterFaceSample] = useState<'all' | 'single' | 'multi'>('all');
  const [filterFaceDateRange, setFilterFaceDateRange] = useState<'all' | 'today' | '7days' | 'month'>('all');
  const [showFaceFilterMenu, setShowFaceFilterMenu] = useState(false);
  const faceFilterRef = React.useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (filterRef.current && !filterRef.current.contains(event.target as Node)) {
        setShowFilterMenu(false);
      }
      if (faceFilterRef.current && !faceFilterRef.current.contains(event.target as Node)) {
        setShowFaceFilterMenu(false);
      }
    };
    if (showFilterMenu || showFaceFilterMenu) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [showFilterMenu, showFaceFilterMenu]);

  const [activeTab, setActiveTab] = useState<'faces' | 'visits'>('faces');
  const [searchQuery, setSearchQuery] = useState('');

  const [deleteTarget, setDeleteTarget] = useState<string | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const [editTarget, setEditTarget] = useState<string | null>(null);
  const [editNama, setEditNama] = useState('');
  const [editJabatan, setEditJabatan] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const [previewPhoto, setPreviewPhoto] = useState<{ url: string; nama: string } | null>(null);

  const handleNumClick = (num: string) => {
    if (pin.length < 6 && !pinError) {
      const newPin = pin + num;
      setPin(newPin);
      if (newPin.length === 6) {
        if (newPin === ADMIN_PIN) {
          setTimeout(() => {
            setIsAuthenticated(true);
            fetchFaces();
          }, 300);
        } else {
          setPinError(true);
          setTimeout(() => {
            setPin('');
            setPinError(false);
          }, 800);
        }
      }
    }
  };

  const handleBackspace = () => {
    if (pin.length > 0 && !pinError) {
      setPin(pin.slice(0, -1));
    }
  };

  const fetchFaces = async () => {
    try {
      setLoading(true);
      setErrorMsg('');
      const res = await axios.get(`${API_BASE}/admin/faces`);
      const dataArray = Array.isArray(res.data.data)
        ? res.data.data
        : Object.entries(res.data.data).map(([key, val]: any) => ({
          nama: key,
          jabatan: val.jabatan,
          registered_at: val.registered_at,
          n_frames: val.n_frames
        }));
      setFaces(dataArray);
      if (activeTab === 'faces') setSearchQuery('');
    } catch (e: any) {
      setErrorMsg(e.response?.data?.detail || e.message || 'Gagal memuat data biometrik');
    } finally {
      setLoading(false);
    }
  };

  const fetchVisits = async () => {
    try {
      setLoading(true);
      setErrorMsg('');
      const res = await axios.get(`${API_BASE}/log`);
      if (res.data.status === 'ok') {
        setVisits(res.data.data);
      }
      if (activeTab === 'visits') setSearchQuery('');
    } catch (e: any) {
      setErrorMsg(e.response?.data?.detail || e.message || 'Gagal memuat log kunjungan');
    } finally {
      setLoading(false);
    }
  };

  const handleRefresh = () => {
    if (activeTab === 'faces') fetchFaces();
    else fetchVisits();
  };

  useEffect(() => {
    if (isAuthenticated) {
      if (activeTab === 'faces') fetchFaces();
      else fetchVisits();
    }
  }, [isAuthenticated, activeTab]);

  const handleDeleteVisit = async (id: number) => {
    if (!window.confirm('Hapus log kunjungan ini secara permanen?')) return;
    try {
      setIsDeleting(true);
      await axios.delete(`${API_BASE}/log/${id}`);
      fetchVisits();
    } catch (e: any) {
      alert(e.response?.data?.detail || e.message || 'Gagal menghapus log kunjungan');
    } finally {
      setIsDeleting(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    try {
      setIsDeleting(true);
      await axios.delete(`${API_BASE}/admin/faces/${deleteTarget}`);
      setDeleteTarget(null);
      fetchFaces();
    } catch (e: any) {
      alert(e.response?.data?.detail || e.message || 'Gagal menghapus data');
    } finally {
      setIsDeleting(false);
    }
  };

  const [editVisitTarget, setEditVisitTarget] = useState<VisitLogData | null>(null);
  const [editVisitNama, setEditVisitNama] = useState('');
  const [editVisitKeperluan, setEditVisitKeperluan] = useState('');
  const [editVisitInstansi, setEditVisitInstansi] = useState('');
  const [editVisitDivisi, setEditVisitDivisi] = useState('');
  const [isSavingVisit, setIsSavingVisit] = useState(false);

  const openEditModal = (f: FaceData) => {
    setEditTarget(f.nama);
    setEditNama(f.nama);
    setEditJabatan(f.jabatan || '');
  };

  const handleEditSave = async () => {
    if (!editTarget) return;
    setIsSaving(true);
    try {
      await axios.put(`${API_BASE}/admin/faces/${editTarget}`, {
        new_nama: editNama,
        new_jabatan: editJabatan
      });
      setEditTarget(null);
      fetchFaces();
    } catch (e: any) {
      alert(e.response?.data?.detail || e.message || 'Gagal menyimpan perubahan');
    } finally {
      setIsSaving(false);
    }
  };

  const openEditVisitModal = (v: VisitLogData) => {
    setEditVisitTarget(v);
    setEditVisitNama(v.nama);
    setEditVisitKeperluan(v.keperluan || '');
    setEditVisitInstansi(v.instansi_asal || v.jabatan || '');
    setEditVisitDivisi(v.tujuan_divisi || '');
  };

  const handleEditVisitSave = async () => {
    if (!editVisitTarget) return;
    setIsSavingVisit(true);
    try {
      const fd = new FormData();
      fd.append('nama', editVisitNama);
      fd.append('keperluan', editVisitKeperluan);
      fd.append('instansi_asal', editVisitInstansi);
      fd.append('tujuan_divisi', editVisitDivisi);

      await axios.patch(`${API_BASE}/log/${editVisitTarget.id}`, fd);
      setEditVisitTarget(null);
      fetchVisits();
    } catch (e: any) {
      alert('Gagal memperbarui data kunjungan: ' + (e.response?.data?.detail || e.message));
    } finally {
      setIsSavingVisit(false);
    }
  };

  const exportToCSV = () => {
    let headers: string[];
    let csvContentStr = '';
    let filename = '';

    if (activeTab === 'faces') {
      if (faces.length === 0) return;
      headers = ['Nama Terdaftar', 'Jabatan / Instansi', 'Jumlah Frame', 'Tanggal Daftar'];
      csvContentStr = [
        headers.join(','),
        ...faces.map(face => `"${face.nama}","${face.jabatan || '-'}","${face.n_frames}","${face.registered_at}"`)
      ].join('\n');
      filename = `Laporan_Biometrik_LPMP_${new Date().toISOString().split('T')[0]}.csv`;
    } else {
      if (visits.length === 0) return;
      headers = ['ID', 'Waktu Masuk', 'Nama', 'Instansi', 'Tujuan Divisi', 'Keperluan', 'Metode', 'Akurasi AI'];
      csvContentStr = [
        headers.join(','),
        ...visits.map(v => `"${v.id}","${v.waktu_masuk}","${v.nama}","${v.instansi_asal || v.jabatan}","${v.tujuan_divisi || '-'}","${v.keperluan || '-'}","${v.metode}","${v.akurasi}"`)
      ].join('\n');
      filename = `Log_Kunjungan_LPMP_${new Date().toISOString().split('T')[0]}.csv`;
    }

    const blob = new Blob([csvContentStr], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', filename);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const loadImageBase64 = (src: string): Promise<string | null> => {
    return new Promise((resolve) => {
      if (!src) return resolve(null);
      const img = new Image();
      img.crossOrigin = 'Anonymous';
      img.onload = () => {
        try {
          const canvas = document.createElement('canvas');
          canvas.width = img.naturalWidth || img.width;
          canvas.height = img.naturalHeight || img.height;
          const ctx = canvas.getContext('2d');
          if (ctx) {
            ctx.drawImage(img, 0, 0);
            const dataURL = canvas.toDataURL('image/jpeg', 0.8);
            resolve(dataURL);
          } else {
            resolve(null);
          }
        } catch {
          resolve(null);
        }
      };
      img.onerror = () => resolve(null);
      img.src = src;
    });
  };

  const exportToPDF = async () => {
    try {
      const { default: jsPDF } = await import('jspdf');
      const { default: autoTable } = await import('jspdf-autotable');

      const isVisits = activeTab === 'visits';
      const doc = new jsPDF({
        orientation: isVisits ? 'landscape' : 'portrait',
        unit: 'mm',
        format: 'a4'
      });

      const todayStr = new Date().toLocaleDateString('id-ID', {
        day: 'numeric',
        month: 'long',
        year: 'numeric'
      });
      const timeStr = new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' });
      const pageWidth = doc.internal.pageSize.getWidth();

      // Kop Instansi BBPMP Jawa Tengah
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(13);
      doc.setTextColor(15, 23, 42);
      doc.text('BALAI BESAR PENJAMINAN MUTU PENDIDIKAN (BBPMP)', pageWidth / 2, 16, { align: 'center' });

      doc.setFontSize(10);
      doc.setFont('helvetica', 'normal');
      doc.text('PROVINSI JAWA TENGAH', pageWidth / 2, 22, { align: 'center' });

      doc.setFontSize(8.5);
      doc.setTextColor(100, 116, 139);
      doc.text('Sistem Buku Tamu Digital & Pengenalan Wajah Biometrik', pageWidth / 2, 27, { align: 'center' });

      // Garis Kop Surat
      doc.setDrawColor(203, 213, 225);
      doc.setLineWidth(0.5);
      doc.line(14, 31, pageWidth - 14, 31);

      // Judul Laporan
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(12);
      doc.setTextColor(30, 41, 59);
      const titleText = isVisits
        ? 'LAPORAN RIWAYAT KUNJUNGAN TAMU'
        : 'LAPORAN DATA WAJAH BIOMETRIK TERDAFTAR';
      doc.text(titleText, 14, 40);

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8.5);
      doc.setTextColor(100, 116, 139);
      doc.text(`Dicetak pada: ${todayStr} pukul ${timeStr} WIB`, 14, 46);

      if (!isVisits) {
        const tableData = filteredFaces.map((f, idx) => [
          (idx + 1).toString(),
          f.nama || '-',
          f.jabatan || '-',
          `${f.n_frames || 1} Frame`,
          f.registered_at ? new Date(f.registered_at).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '-'
        ]);

        autoTable(doc, {
          startY: 51,
          head: [['No', 'Nama Terdaftar', 'Jabatan / Instansi', 'Sampel Frame', 'Tanggal Terdaftar']],
          body: tableData,
          theme: 'striped',
          headStyles: { fillColor: [30, 41, 59], textColor: [255, 255, 255], fontStyle: 'bold' },
          alternateRowStyles: { fillColor: [248, 250, 252] },
          styles: { font: 'helvetica', fontSize: 9, cellPadding: 3 },
          columnStyles: {
            0: { cellWidth: 12, halign: 'center' },
            3: { cellWidth: 30, halign: 'center' }
          }
        });

        doc.save(`Laporan_Biometrik_LPMP_${new Date().toISOString().split('T')[0]}.pdf`);
      } else {
        // Pre-fetch base64 images for filtered visits
        const photoMap: { [key: number]: string | null } = {};
        await Promise.all(
          filteredVisits.map(async (v, idx) => {
            const fullUrl = resolvePhotoUrl(v.foto_url);
            if (fullUrl) {
              const b64 = await loadImageBase64(fullUrl);
              photoMap[idx] = b64;
            }
          })
        );

        const tableData = filteredVisits.map((v, idx) => [
          (idx + 1).toString(),
          '', // Placeholder untuk gambar foto
          v.nama || '-',
          v.instansi_asal || v.jabatan || '-',
          `Tujuan: ${v.tujuan_divisi || '-'}\nKeperluan: ${v.keperluan || '-'}`,
          v.waktu_masuk ? new Date(v.waktu_masuk).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '-'
        ]);

        autoTable(doc, {
          startY: 51,
          head: [['No', 'Foto', 'Nama Tamu', 'Jabatan / Instansi', 'Tujuan & Keperluan', 'Waktu Masuk']],
          body: tableData,
          theme: 'striped',
          headStyles: { fillColor: [30, 41, 59], textColor: [255, 255, 255], fontStyle: 'bold', halign: 'center' },
          alternateRowStyles: { fillColor: [248, 250, 252] },
          styles: { font: 'helvetica', fontSize: 8.5, cellPadding: 3, verticalAlign: 'middle' },
          columnStyles: {
            0: { cellWidth: 10, halign: 'center' },
            1: { cellWidth: 22, halign: 'center' },
            2: { cellWidth: 48 },
            3: { cellWidth: 50 },
            4: { cellWidth: 85 },
            5: { cellWidth: 35, halign: 'center' }
          },
          didDrawCell: (data) => {
            if (data.section === 'body' && data.column.index === 1) {
              const rowIndex = data.row.index;
              const imgBase64 = photoMap[rowIndex];
              if (imgBase64) {
                const cell = data.cell;
                const size = 12; // 12mm x 12mm size for photo in PDF cell
                const posX = cell.x + (cell.width - size) / 2;
                const posY = cell.y + (cell.height - size) / 2;
                try {
                  doc.addImage(imgBase64, 'JPEG', posX, posY, size, size);
                } catch {
                  // Ignore drawing errors if image format is unsupported
                }
              }
            }
          }
        });

        doc.save(`Log_Kunjungan_LPMP_${new Date().toISOString().split('T')[0]}.pdf`);
      }
    } catch (e: any) {
      alert('Gagal membuat dokumen PDF: ' + (e.message || e));
    }
  };

  const exportSingleVisitPDF = async (v: VisitLogData) => {
    try {
      const { default: jsPDF } = await import('jspdf');

      const doc = new jsPDF({
        orientation: 'portrait',
        unit: 'mm',
        format: 'a5'
      });

      const pageWidth = doc.internal.pageSize.getWidth();

      // Kop Instansi BBPMP Jawa Tengah
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(11);
      doc.setTextColor(15, 23, 42);
      doc.text('BALAI BESAR PENJAMINAN MUTU PENDIDIKAN (BBPMP)', pageWidth / 2, 14, { align: 'center' });

      doc.setFontSize(9);
      doc.setFont('helvetica', 'normal');
      doc.text('PROVINSI JAWA TENGAH', pageWidth / 2, 19, { align: 'center' });

      doc.setFontSize(7.5);
      doc.setTextColor(100, 116, 139);
      doc.text('Sistem Buku Tamu Digital & Verifikasi Wajah Biometrik', pageWidth / 2, 23, { align: 'center' });

      // Garis Pembatas Kop
      doc.setDrawColor(203, 213, 225);
      doc.setLineWidth(0.5);
      doc.line(10, 26, pageWidth - 10, 26);

      // Judul Bukti Kunjungan
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(12);
      doc.setTextColor(245, 158, 11);
      doc.text('BUKTI KUNJUNGAN TAMU', pageWidth / 2, 34, { align: 'center' });

      // Card Background Box
      doc.setDrawColor(226, 232, 240);
      doc.setFillColor(248, 250, 252);
      doc.roundedRect(10, 39, pageWidth - 20, 112, 3, 3, 'FD');

      let startY = 45;
      const fullPhotoUrl = resolvePhotoUrl(v.foto_url);
      if (fullPhotoUrl) {
        const photoB64 = await loadImageBase64(fullPhotoUrl);
        if (photoB64) {
          const imgSize = 34;
          const imgX = (pageWidth - imgSize) / 2;
          try {
            doc.addImage(photoB64, 'JPEG', imgX, startY, imgSize, imgSize);
            doc.setDrawColor(56, 189, 248);
            doc.setLineWidth(0.5);
            doc.rect(imgX, startY, imgSize, imgSize);
          } catch {
            // ignore
          }
          startY += 38;
        }
      }

      const items = [
        { label: 'Nama Tamu', val: v.nama || '-' },
        { label: 'Jabatan / Instansi', val: v.instansi_asal || v.jabatan || '-' },
        { label: 'Tujuan Divisi', val: v.tujuan_divisi || '-' },
        { label: 'Keperluan', val: v.keperluan || '-' },
        { label: 'Waktu Masuk', val: v.waktu_masuk ? new Date(v.waktu_masuk).toLocaleString('id-ID', { day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit' }) + ' WIB' : '-' },
        { label: 'Metode Check-in', val: v.metode === 'biometrik' ? `Biometrik AI (Akurasi: ${v.akurasi || '100%'})` : 'Manual Check-in' }
      ];

      const labelX = 16;
      const valX = 52;
      let currY = startY + 4;

      items.forEach((item) => {
        doc.setFontSize(8.5);
        doc.setFont('helvetica', 'bold');
        doc.setTextColor(71, 85, 105);
        doc.text(item.label, labelX, currY);
        doc.text(':', valX - 2, currY);

        doc.setFont('helvetica', item.label === 'Nama Tamu' ? 'bold' : 'normal');
        doc.setTextColor(15, 23, 42);

        const splitText = doc.splitTextToSize(item.val, pageWidth - valX - 16);
        doc.text(splitText, valX, currY);
        currY += (splitText.length * 4.2) + 2.5;
      });

      // Footer Note
      doc.setFontSize(7.5);
      doc.setFont('helvetica', 'italic');
      doc.setTextColor(148, 163, 184);
      doc.text('Dokumen ini dicetak otomatis dari Sistem Buku Tamu Digital BBPMP Jawa Tengah.', pageWidth / 2, 162, { align: 'center' });

      const sanitizeName = (v.nama || 'Tamu').replace(/\s+/g, '_');
      doc.save(`Bukti_Kunjungan_${sanitizeName}_${v.id}.pdf`);
    } catch (e: any) {
      alert('Gagal mengunduh PDF kunjungan: ' + (e.message || e));
    }
  };

  const filteredFaces = faces.filter(face => {
    const matchesSearch = face.nama.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (face.jabatan && face.jabatan.toLowerCase().includes(searchQuery.toLowerCase()));
    if (!matchesSearch) return false;

    // Filter Frame Sample
    if (filterFaceSample === 'single' && face.n_frames !== 1) return false;
    if (filterFaceSample === 'multi' && face.n_frames <= 1) return false;

    // Filter Tanggal Daftar
    if (filterFaceDateRange !== 'all' && face.registered_at) {
      const regTime = new Date(face.registered_at).getTime();
      const now = new Date();
      const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();

      if (filterFaceDateRange === 'today') {
        if (regTime < todayStart) return false;
      } else if (filterFaceDateRange === '7days') {
        const sevenDaysAgo = todayStart - (7 * 24 * 60 * 60 * 1000);
        if (regTime < sevenDaysAgo) return false;
      } else if (filterFaceDateRange === 'month') {
        const monthStart = new Date(now.getFullYear(), now.getMonth(), 1).getTime();
        if (regTime < monthStart) return false;
      }
    }

    return true;
  });

  const filteredVisits = visits.filter(v => {
    // Filter Metode
    if (filterMetode !== 'all' && v.metode !== filterMetode) return false;

    // Filter Rentang Tanggal
    if (filterDateRange !== 'all' && v.waktu_masuk) {
      const visitTime = new Date(v.waktu_masuk).getTime();
      const now = new Date();
      const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();

      if (filterDateRange === 'today') {
        if (visitTime < todayStart) return false;
      } else if (filterDateRange === '7days') {
        const sevenDaysAgo = todayStart - (7 * 24 * 60 * 60 * 1000);
        if (visitTime < sevenDaysAgo) return false;
      } else if (filterDateRange === 'month') {
        const monthStart = new Date(now.getFullYear(), now.getMonth(), 1).getTime();
        if (visitTime < monthStart) return false;
      }
    }

    // Filter Query Teks
    const q = searchQuery.toLowerCase().trim();
    if (!q) return true;
    const formattedDate = v.waktu_masuk ? new Date(v.waktu_masuk).toLocaleDateString('id-ID', {
      day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit'
    }).toLowerCase() : '';
    const rawDate = (v.waktu_masuk || '').toLowerCase();

    return (
      (v.nama && v.nama.toLowerCase().includes(q)) ||
      (v.jabatan && v.jabatan.toLowerCase().includes(q)) ||
      (v.instansi_asal && v.instansi_asal.toLowerCase().includes(q)) ||
      (v.keperluan && v.keperluan.toLowerCase().includes(q)) ||
      (v.tujuan_divisi && v.tujuan_divisi.toLowerCase().includes(q)) ||
      formattedDate.includes(q) ||
      rawDate.includes(q)
    );
  });

  if (!isAuthenticated) {
    return (
      <main className={styles.authMain}>
        <motion.div initial={{ opacity: 0, scale: 0.9, y: 30 }} animate={{ opacity: 1, scale: 1, y: 0 }} transition={{ type: 'spring', stiffness: 300, damping: 25 }} className={`panel-glass ${styles.authPanel}`}>
          <div className={styles.authHeader}>
            <h1 className={styles.authTitle}>
              Akses Admin
            </h1>
            <p className={styles.authSubtitle}>Masukkan PIN 6 digit</p>
          </div>

          <div className={`${styles.pinDotsContainer} ${pinError ? styles.pinDotsContainerShake : ''}`}>
            {[...Array(6)].map((_, i) => (
              <div key={i} className={`${styles.pinDot} ${pinError ? styles.pinDotError : pin.length > i ? styles.pinDotFilled : ''}`} />
            ))}
          </div>

          <div className={styles.pinPadGrid}>
            {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map(num => (
              <motion.button
                key={num}
                onClick={() => handleNumClick(num)}
                whileHover={{ scale: 1.05, backgroundColor: 'rgba(255, 255, 255, 0.08)' }}
                whileTap={{ scale: 0.95 }}
                className={styles.pinBtn}
              >
                {num}
              </motion.button>
            ))}

            <div className={styles.pinClearBtn} onClick={() => setPin('')}>
              <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M18 6 6 18" /><path d="m6 6 12 12" /></svg>
            </div>

            <motion.button
              onClick={() => handleNumClick('0')}
              whileHover={{ scale: 1.05, backgroundColor: 'rgba(255, 255, 255, 0.08)' }}
              whileTap={{ scale: 0.95 }}
              className={styles.pinBtn}
            >
              0
            </motion.button>

            <motion.button
              onClick={handleBackspace}
              whileHover={{ scale: 1.05, backgroundColor: 'rgba(255, 255, 255, 0.08)' }}
              whileTap={{ scale: 0.95 }}
              className={styles.pinBackspaceBtn}
            >
              <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M21 4H8l-7 8 7 8h13a2 2 0 0 0 2-2V6a2 2 0 0 0-2-2z"></path>
                <line x1="18" y1="9" x2="12" y2="15"></line>
                <line x1="12" y1="9" x2="18" y2="15"></line>
              </svg>
            </motion.button>
          </div>

          <p className={styles.authHint}>Ketuk angka PIN kamu</p>
        </motion.div>
      </main>
    );
  }

  return (
    <main className={styles.adminMain}>
      <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ type: 'spring', stiffness: 260, damping: 20 }} className={styles.dashboardContainer}>

        <div className={styles.headerContainer}>
          <div>
            <h1 className={styles.headerTitle}>
              <span>ADMIN DASHBOARD</span>
              <span style={{ fontSize: '0.72rem', padding: '3px 10px', borderRadius: '20px', background: 'rgba(16, 185, 129, 0.15)', border: '1px solid rgba(16, 185, 129, 0.4)', color: '#34D399', fontWeight: 700, textTransform: 'none', letterSpacing: '0.5px' }}>
                DATABASE ACTIVE
              </span>
            </h1>
            <p className={styles.headerSubtitle}>
              BBPMP PROVINSI JAWA TENGAH — SISTEM KUNJUNGAN & BIOMETRIK
            </p>
          </div>
          <div className={styles.headerActionGroup}>
            <motion.button
              whileHover={{ scale: 1.04, boxShadow: '0 8px 24px rgba(245, 158, 11, 0.4)' }}
              whileTap={{ scale: 0.96 }}
              onClick={exportToCSV}
              className={styles.btnCsv}
            >
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#FBBF24" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path><polyline points="7 10 12 15 17 10"></polyline><line x1="12" y1="15" x2="12" y2="3"></line></svg>
              <span>Unduh CSV</span>
            </motion.button>

            <motion.button
              whileHover={{ scale: 1.04, boxShadow: '0 8px 24px rgba(239, 68, 68, 0.4)' }}
              whileTap={{ scale: 0.96 }}
              onClick={exportToPDF}
              className={styles.btnPdf}
            >
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#FCA5A5" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path>
                <polyline points="14 2 14 8 20 8"></polyline>
                <path d="M12 18v-6"></path>
                <path d="m9 15 3 3 3-3"></path>
              </svg>
              <span>Unduh PDF</span>
            </motion.button>

            <motion.button
              whileHover={{ scale: 1.04, boxShadow: '0 8px 24px rgba(56, 189, 248, 0.4)' }}
              whileTap={{ scale: 0.96 }}
              onClick={handleRefresh}
              disabled={loading}
              className={`${styles.btnRefresh} ${loading ? styles.btnRefreshDisabled : ''}`}
            >
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#38BDF8" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" className={loading ? styles.spinAnimation : ''}>
                <path d="M21.5 2v6h-6M21.34 15.57a10 10 0 1 1-.59-9.21l5.67-5.67" />
              </svg>
              <span>Refresh</span>
            </motion.button>

            <motion.button
              whileHover={{ scale: 1.04, boxShadow: '0 8px 24px rgba(239, 68, 68, 0.4)' }}
              whileTap={{ scale: 0.96 }}
              onClick={() => { setIsAuthenticated(false); setPin(''); setPinError(false); }}
              className={styles.btnLock}
            >
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#F87171" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                <rect x="3" y="11" width="18" height="11" rx="2" ry="2"></rect><path d="M7 11V7a5 5 0 0 1 10 0v4"></path>
              </svg>
              <span>Lock</span>
            </motion.button>
          </div>
        </div>

        <div className={styles.statsGrid}>
          <motion.div whileHover={{ scale: 1.02 }} className={`panel-glass ${styles.statCard}`}>
            <div className={styles.statIcon} style={{ color: '#F59E0B' }}>
              <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"></path><circle cx="9" cy="7" r="4"></circle><path d="M23 21v-2a4 4 0 0 0-3-3.87"></path><path d="M16 3.13a4 4 0 0 1 0 7.75"></path></svg>
            </div>
            <div>
              <p className={styles.statLabel}>Total Terdaftar</p>
              <h2 className={styles.statValue}>
                {faces.length} <span className={styles.statUnit}>Profil</span>
              </h2>
            </div>
          </motion.div>

          <motion.div whileHover={{ scale: 1.02 }} className={`panel-glass ${styles.statCard}`}>
            <div className={styles.statIcon} style={{ color: '#38BDF8' }}>
              <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="4" width="18" height="18" rx="2" ry="2"></rect><line x1="16" y1="2" x2="16" y2="6"></line><line x1="8" y1="2" x2="8" y2="6"></line><line x1="3" y1="10" x2="21" y2="10"></line></svg>
            </div>
            <div>
              <p className={styles.statLabel}>Kunjungan Hari Ini</p>
              <h2 className={styles.statValue}>
                {visits.filter(v => v.waktu_masuk && v.waktu_masuk.startsWith(new Date().toISOString().split('T')[0])).length} <span className={styles.statUnit}>Tamu</span>
              </h2>
            </div>
          </motion.div>
        </div>

        <div className={styles.toolbarRow}>
          <div className={styles.tabNavWrapper}>
            <motion.button
              whileHover={{ scale: activeTab === 'faces' ? 1 : 1.02, backgroundColor: activeTab === 'faces' ? undefined : 'rgba(255,255,255,0.06)' }}
              whileTap={{ scale: 0.98 }}
              onClick={() => setActiveTab('faces')}
              className={`${styles.tabBtn} ${activeTab === 'faces' ? styles.tabBtnActiveFaces : ''}`}
            >
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke={activeTab === 'faces' ? '#38BDF8' : 'currentColor'} strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"></path><circle cx="12" cy="13" r="4"></circle></svg>
              <span>Data Wajah (Biometrik)</span>
            </motion.button>

            <div className={styles.tabDivider} />

            <motion.button
              whileHover={{ scale: activeTab === 'visits' ? 1 : 1.02, backgroundColor: activeTab === 'visits' ? undefined : 'rgba(255,255,255,0.06)' }}
              whileTap={{ scale: 0.98 }}
              onClick={() => setActiveTab('visits')}
              className={`${styles.tabBtn} ${activeTab === 'visits' ? styles.tabBtnActiveVisits : ''}`}
            >
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke={activeTab === 'visits' ? '#FBBF24' : 'currentColor'} strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"></path><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"></path></svg>
              <span>Riwayat Kunjungan</span>
            </motion.button>
          </div>

          <div className={styles.searchAndFilterWrapper}>
            <div className={`panel-glass ${styles.searchBar}`}>
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={styles.searchIcon}><circle cx="11" cy="11" r="8"></circle><line x1="21" y1="21" x2="16.65" y2="16.65"></line></svg>
              <input
                type="text"
                placeholder={activeTab === 'faces' ? "Cari nama / jabatan..." : "Cari nama, instansi, keperluan..."}
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
              {searchQuery && (
                <button onClick={() => setSearchQuery('')} className={styles.clearSearchBtn}>
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>
                </button>
              )}
            </div>

            {activeTab === 'faces' && (
              <div className={styles.filterWrapper} ref={faceFilterRef}>
                <motion.button
                  whileHover={{ scale: 1.05 }}
                  whileTap={{ scale: 0.95 }}
                  onClick={() => setShowFaceFilterMenu(!showFaceFilterMenu)}
                  className={`${styles.filterTriggerBtn} ${(filterFaceSample !== 'all' || filterFaceDateRange !== 'all') ? styles.filterTriggerBtnActive : ''}`}
                >
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <polygon points="22 3 2 3 10 12.46 10 19 14 21 14 12.46 22 3"></polygon>
                  </svg>
                  <span>Filter</span>
                  {(filterFaceSample !== 'all' || filterFaceDateRange !== 'all') && (
                    <span className={styles.filterDotIndicator} />
                  )}
                </motion.button>

                {/* Filter Popover Glass Menu for Faces */}
                {showFaceFilterMenu && (
                  <motion.div
                    initial={{ opacity: 0, y: -12, scale: 0.95 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: -8, scale: 0.95 }}
                    transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
                    className={styles.filterPopover}
                  >
                    <div className={styles.filterHeader}>
                      <span className={styles.filterTitle}>
                        Filter Data Wajah
                      </span>
                      {(filterFaceSample !== 'all' || filterFaceDateRange !== 'all') && (
                        <motion.button
                          whileHover={{ scale: 1.08 }}
                          whileTap={{ scale: 0.95 }}
                          onClick={() => { setFilterFaceSample('all'); setFilterFaceDateRange('all'); }}
                          className={styles.filterResetBtn}
                        >
                          Reset
                        </motion.button>
                      )}
                    </div>

                    {/* Filter Frame Sample */}
                    <div>
                      <label className={styles.filterLabel}>
                        Sample Frame
                      </label>
                      <div className={styles.filterMethodGrid}>
                        {[
                          { id: 'all', label: 'Semua' },
                          { id: 'single', label: '1 Frame' },
                          { id: 'multi', label: 'Multi Frame' }
                        ].map(s => {
                          const isActive = filterFaceSample === s.id;
                          return (
                            <motion.button
                              key={s.id}
                              whileHover={{ scale: 1.04 }}
                              whileTap={{ scale: 0.96 }}
                              onClick={() => setFilterFaceSample(s.id as any)}
                              className={`${styles.filterOptionBtn} ${isActive ? styles.filterOptionBtnActive : ''}`}
                            >
                              {s.label}
                            </motion.button>
                          );
                        })}
                      </div>
                    </div>

                    {/* Filter Tanggal Daftar */}
                    <div>
                      <label className={styles.filterLabel}>
                        Tanggal Pendaftaran
                      </label>
                      <div className={styles.filterDateList}>
                        {[
                          { id: 'all', label: 'Semua Waktu' },
                          { id: 'today', label: 'Hari Ini' },
                          { id: '7days', label: '7 Hari Terakhir' },
                          { id: 'month', label: 'Bulan Ini' }
                        ].map(d => {
                          const isActive = filterFaceDateRange === d.id;
                          return (
                            <motion.button
                              key={d.id}
                              whileHover={{ scale: 1.02, x: 4 }}
                              whileTap={{ scale: 0.98 }}
                              onClick={() => setFilterFaceDateRange(d.id as any)}
                              className={`${styles.filterDateBtn} ${isActive ? styles.filterDateBtnActive : ''}`}
                            >
                              <span>{d.label}</span>
                              {isActive && <span className={styles.checkIcon}>✓</span>}
                            </motion.button>
                          );
                        })}
                      </div>
                    </div>
                  </motion.div>
                )}
              </div>
            )}

            {activeTab === 'visits' && (
              <div className={styles.filterWrapper} ref={filterRef}>
                <motion.button
                  whileHover={{ scale: 1.05 }}
                  whileTap={{ scale: 0.95 }}
                  onClick={() => setShowFilterMenu(!showFilterMenu)}
                  className={`${styles.filterTriggerBtn} ${(filterMetode !== 'all' || filterDateRange !== 'all') ? styles.filterTriggerBtnActive : ''}`}
                >
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <polygon points="22 3 2 3 10 12.46 10 19 14 21 14 12.46 22 3"></polygon>
                  </svg>
                  <span>Filter</span>
                  {(filterMetode !== 'all' || filterDateRange !== 'all') && (
                    <span className={styles.filterDotIndicator} />
                  )}
                </motion.button>

                {/* Filter Popover Glass Menu */}
                {showFilterMenu && (
                  <motion.div
                    initial={{ opacity: 0, y: -12, scale: 0.95 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: -8, scale: 0.95 }}
                    transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
                    className={styles.filterPopover}
                  >
                    <div className={styles.filterHeader}>
                      <span className={styles.filterTitle}>
                        Filter Kunjungan
                      </span>
                      {(filterMetode !== 'all' || filterDateRange !== 'all') && (
                        <motion.button
                          whileHover={{ scale: 1.08 }}
                          whileTap={{ scale: 0.95 }}
                          onClick={() => { setFilterMetode('all'); setFilterDateRange('all'); }}
                          className={styles.filterResetBtn}
                        >
                          Reset
                        </motion.button>
                      )}
                    </div>

                    {/* Filter Metode */}
                    <div>
                      <label className={styles.filterLabel}>
                        Metode Check-in
                      </label>
                      <div className={styles.filterMethodGrid}>
                        {[
                          { id: 'all', label: 'Semua' },
                          { id: 'biometrik', label: 'Biometric' },
                          { id: 'manual', label: 'Manual' }
                        ].map(m => {
                          const isActive = filterMetode === m.id;
                          return (
                            <motion.button
                              key={m.id}
                              whileHover={{ scale: 1.04 }}
                              whileTap={{ scale: 0.96 }}
                              onClick={() => setFilterMetode(m.id as any)}
                              className={`${styles.filterOptionBtn} ${isActive ? styles.filterOptionBtnActive : ''}`}
                            >
                              {m.label}
                            </motion.button>
                          );
                        })}
                      </div>
                    </div>

                    {/* Filter Tanggal */}
                    <div>
                      <label className={styles.filterLabel}>
                        Rentang Waktu
                      </label>
                      <div className={styles.filterDateList}>
                        {[
                          { id: 'all', label: 'Semua Waktu' },
                          { id: 'today', label: 'Hari Ini' },
                          { id: '7days', label: '7 Hari Terakhir' },
                          { id: 'month', label: 'Bulan Ini' }
                        ].map(d => {
                          const isActive = filterDateRange === d.id;
                          return (
                            <motion.button
                              key={d.id}
                              whileHover={{ scale: 1.02, x: 4 }}
                              whileTap={{ scale: 0.98 }}
                              onClick={() => setFilterDateRange(d.id as any)}
                              className={`${styles.filterDateBtn} ${isActive ? styles.filterDateBtnActive : ''}`}
                            >
                              <span>{d.label}</span>
                              {isActive && <span className={styles.checkIcon}>✓</span>}
                            </motion.button>
                          );
                        })}
                      </div>
                    </div>
                  </motion.div>
                )}
              </div>
            )}
          </div>
        </div>

        <div className={`panel-glass ${styles.tableContainer}`}>

          {loading && (
            <div className={styles.loadingOverlay}>
              <div className={styles.spinner} />
              <p className={styles.loadingText}>Memuat Data...</p>
            </div>
          )}

          {errorMsg && !loading && (
            <div className={styles.errorMessage}>
              {errorMsg}
            </div>
          )}

          <div className={`${styles.tableScroll} custom-scroll`}>
            {activeTab === 'faces' ? (
              <table className={styles.adminTable}>
                <thead className={styles.tableThead}>
                  <tr>
                    <th className={styles.tableTh}>Nama Terdaftar</th>
                    <th className={styles.tableTh}>Jabatan / Instansi</th>
                    <th className={styles.tableThCenter}>Data Sample</th>
                    <th className={styles.tableTh}>Tanggal Daftar</th>
                    <th className={styles.tableThRight}>Aksi</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredFaces.length === 0 ? (
                    <tr>
                      <td colSpan={5} className={styles.emptyTd}>
                        <div className={styles.emptyState}>
                          <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" className={styles.emptyIcon}>
                            <circle cx="12" cy="12" r="10"></circle><path d="M16 16s-1.5-2-4-2-4 2-4 2"></path><line x1="9" y1="9" x2="9.01" y2="9"></line><line x1="15" y1="9" x2="15.01" y2="9"></line>
                          </svg>
                          <p style={{ margin: 0 }}>{searchQuery ? 'Tidak ada data wajah yang sesuai dengan pencarian Anda.' : 'Belum ada data biometrik yang terdaftar di sistem.'}</p>
                        </div>
                      </td>
                    </tr>
                  ) : (
                    filteredFaces.map((f, i) => (
                      <motion.tr
                        key={i}
                        initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.05 }}
                        whileHover={{ backgroundColor: 'rgba(255,255,255,0.02)' }}
                        className={styles.tableRow}
                      >
                        <td className={styles.tableTd}>
                          <div className={styles.personContainer}>
                            {f.foto_url ? (
                              <img
                                src={resolvePhotoUrl(f.foto_url)}
                                alt={f.nama}
                                onClick={() => setPreviewPhoto({ url: resolvePhotoUrl(f.foto_url!), nama: f.nama })}
                                className={styles.avatarImageFaces}
                                title="Klik untuk perbesar foto biometrik"
                              />
                            ) : (
                              <div className={styles.avatarFallback} style={{ backgroundColor: 'rgba(16, 185, 129, 0.1)', color: '#34d399', border: '1px solid rgba(16, 185, 129, 0.3)' }}>
                                {f.nama ? f.nama.charAt(0).toUpperCase() : '?'}
                              </div>
                            )}
                            <div className={styles.personName}>{f.nama}</div>
                          </div>
                        </td>
                        <td className={styles.tableTd} style={{ color: 'var(--text-2)' }}>
                          {f.jabatan || '-'}
                        </td>
                        <td className={styles.tableTdCenter}>
                          <span className={styles.badgeSample}>
                            {f.n_frames} Frame
                          </span>
                        </td>
                        <td className={styles.tableTd} style={{ color: 'var(--text-2)' }}>
                          <div>
                            {f.registered_at ? new Date(f.registered_at).toLocaleString('id-ID', {
                              day: '2-digit', month: 'short', year: 'numeric',
                              hour: '2-digit', minute: '2-digit'
                            }) : 'N/A'}
                          </div>
                          {f.edited_at && (
                            <div style={{ fontSize: '0.72rem', color: '#F59E0B', marginTop: '4px', fontWeight: 600 }} title={`Terakhir diedit pada: ${new Date(f.edited_at).toLocaleString('id-ID')}`}>
                              Diedit {new Date(f.edited_at).toLocaleString('id-ID', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })}
                            </div>
                          )}
                        </td>
                        <td className={styles.tableTdRight}>
                          <div className={styles.actionBtnGroup}>
                            {f.foto_url && (
                              <motion.a
                                href={resolvePhotoUrl(f.foto_url)}
                                download={`Profil_Biometrik_${f.nama.replace(/\s+/g, '_')}.jpg`}
                                target="_blank"
                                rel="noopener noreferrer"
                                whileHover={{ scale: 1.1, color: '#34D399', backgroundColor: 'rgba(16, 185, 129, 0.1)' }}
                                whileTap={{ scale: 0.95 }}
                                className={styles.actionIconBtn}
                                title="Download Foto Biometrik JPEG"
                              >
                                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                  <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path>
                                  <polyline points="7 10 12 15 17 10"></polyline>
                                  <line x1="12" y1="15" x2="12" y2="3"></line>
                                </svg>
                              </motion.a>
                            )}
                            <motion.button
                              whileHover={{ scale: 1.1, color: '#f59e0b', backgroundColor: 'rgba(245, 158, 11, 0.1)' }} whileTap={{ scale: 0.95 }}
                              onClick={() => openEditModal(f)}
                              className={styles.actionIconBtn}
                              title="Edit Profil"
                            >
                              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"></path><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"></path></svg>
                            </motion.button>
                            <motion.button
                              whileHover={{ scale: 1.1, color: 'var(--error)', backgroundColor: 'rgba(239, 68, 68, 0.1)' }} whileTap={{ scale: 0.95 }}
                              onClick={() => setDeleteTarget(f.nama)}
                              disabled={isDeleting}
                              className={styles.actionIconBtn}
                              style={{ cursor: isDeleting ? 'not-allowed' : 'pointer' }}
                              title="Hapus Profil"
                            >
                              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polyline points="3 6 5 6 21 6"></polyline><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path></svg>
                            </motion.button>
                          </div>
                        </td>
                      </motion.tr>
                    ))
                  )}
                </tbody>
              </table>
            ) : (
              <table className={styles.adminTable}>
                <thead className={styles.tableThead}>
                  <tr>
                    <th className={styles.tableTh}>Nama Tamu</th>
                    <th className={styles.tableTh}>Jabatan / Instansi</th>
                    <th className={styles.tableTh}>Tujuan & Keperluan</th>
                    <th className={styles.tableTh}>Waktu Masuk</th>
                    <th className={styles.tableThCenter}>Metode</th>
                    <th className={styles.tableThRight}>Aksi</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredVisits.length === 0 ? (
                    <tr>
                      <td colSpan={6} className={styles.emptyTd}>
                        <div className={styles.emptyState}>
                          <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" className={styles.emptyIcon}>
                            <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path><polyline points="14 2 14 8 20 8"></polyline><line x1="16" y1="13" x2="8" y2="13"></line><line x1="16" y1="17" x2="8" y2="17"></line><polyline points="10 9 9 9 8 9"></polyline>
                          </svg>
                          <p style={{ margin: 0 }}>{searchQuery ? 'Tidak ada data kunjungan yang sesuai dengan pencarian Anda.' : 'Belum ada kunjungan yang tercatat.'}</p>
                        </div>
                      </td>
                    </tr>
                  ) : (
                    filteredVisits.map((v, i) => (
                      <motion.tr
                        key={i}
                        initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.05 }}
                        whileHover={{ backgroundColor: 'rgba(255,255,255,0.02)' }}
                        className={styles.tableRow}
                      >
                        {/* 1. Nama Tamu (Foto + Nama) */}
                        <td className={styles.tableTd}>
                          <div className={styles.personContainer}>
                            {v.foto_url ? (
                              <img
                                src={resolvePhotoUrl(v.foto_url)}
                                alt={v.nama}
                                onClick={() => setPreviewPhoto({ url: resolvePhotoUrl(v.foto_url!), nama: v.nama })}
                                className={styles.avatarImageVisits}
                                title="Klik untuk perbesar foto"
                              />
                            ) : (
                              <div className={styles.avatarFallback}>
                                {v.nama ? v.nama.charAt(0).toUpperCase() : '?'}
                              </div>
                            )}
                            <div className={styles.personName}>{v.nama}</div>
                          </div>
                        </td>

                        {/* 2. Jabatan / Instansi */}
                        <td className={styles.tableTd} style={{ color: 'var(--text-2)' }}>
                          {v.instansi_asal || v.jabatan || '-'}
                        </td>

                        {/* 3. Tujuan & Keperluan */}
                        <td className={styles.tableTd} style={{ color: 'var(--text-2)' }}>
                          <div style={{ fontWeight: 600, color: 'var(--text-1)' }}>{v.keperluan || 'Kunjungan LPMP'}</div>
                          {v.tujuan_divisi && (
                            <div style={{ fontSize: '0.78rem', color: 'rgba(255, 255, 255, 0.5)', marginTop: 2 }}>
                              • {v.tujuan_divisi}
                            </div>
                          )}
                        </td>

                        {/* 4. Waktu Masuk & Audit Trail */}
                        <td className={styles.tableTd} style={{ color: 'var(--text-2)' }}>
                          <div>
                            {v.waktu_masuk ? new Date(v.waktu_masuk).toLocaleString('id-ID', {
                              day: '2-digit', month: 'short', year: 'numeric',
                              hour: '2-digit', minute: '2-digit'
                            }) : 'N/A'}
                          </div>
                          {v.edited_at && (
                            <div style={{ fontSize: '0.72rem', color: '#F59E0B', marginTop: '4px', fontWeight: 600 }} title={`Terakhir diedit pada: ${new Date(v.edited_at).toLocaleString('id-ID')}`}>
                              Diedit {new Date(v.edited_at).toLocaleString('id-ID', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })}
                            </div>
                          )}
                        </td>

                        {/* 5. Metode Badge */}
                        <td className={styles.tableTdCenter}>
                          {v.metode === 'biometrik' ? (
                            <span className={styles.badgeBiometric}>
                              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 2a10 10 0 1 0 10 10H12V2z"></path><path d="M12 12 2.1 12"></path><path d="M12 12 21.9 21.9"></path></svg>
                              Biometrik
                            </span>
                          ) : (
                            <span className={styles.badgeManual}>
                              Manual
                            </span>
                          )}
                        </td>
                        <td className={styles.tableTdRight}>
                          <div className={styles.actionBtnGroup}>
                            <motion.button
                              onClick={() => exportSingleVisitPDF(v)}
                              whileHover={{ scale: 1.1, color: '#38BDF8', backgroundColor: 'rgba(56, 189, 248, 0.1)' }}
                              whileTap={{ scale: 0.95 }}
                              className={styles.actionIconBtn}
                              title="Unduh PDF Bukti Kunjungan"
                            >
                              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path>
                                <polyline points="7 10 12 15 17 10"></polyline>
                                <line x1="12" y1="15" x2="12" y2="3"></line>
                              </svg>
                            </motion.button>
                            <motion.button
                              whileHover={{ scale: 1.1, color: '#f59e0b', backgroundColor: 'rgba(245, 158, 11, 0.1)' }}
                              whileTap={{ scale: 0.95 }}
                              onClick={() => openEditVisitModal(v)}
                              className={styles.actionIconBtn}
                              title="Edit Data Kunjungan"
                            >
                              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"></path><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"></path></svg>
                            </motion.button>
                            <motion.button
                              whileHover={{ scale: 1.1, color: 'var(--error)', backgroundColor: 'rgba(239, 68, 68, 0.1)' }} whileTap={{ scale: 0.95 }}
                              onClick={() => handleDeleteVisit(v.id)}
                              disabled={isDeleting}
                              className={styles.actionIconBtn}
                              style={{ cursor: isDeleting ? 'not-allowed' : 'pointer' }}
                              title="Hapus Kunjungan"
                            >
                              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polyline points="3 6 5 6 21 6"></polyline><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path></svg>
                            </motion.button>
                          </div>
                        </td>
                      </motion.tr>
                    ))
                  )}
                </tbody>
              </table>
            )}
          </div>
        </div>
      </motion.div>

      <AnimatePresence>
        {editTarget && (
          <div className={styles.modalOverlay}>
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className={styles.modalBackdropBlur} onClick={() => !isSaving && setEditTarget(null)} />

            <motion.div initial={{ opacity: 0, scale: 0.9, y: 20 }} animate={{ opacity: 1, scale: 1, y: 0 }} exit={{ opacity: 0, scale: 0.95, y: 10 }} transition={{ type: 'spring', stiffness: 400, damping: 25 }} className={`panel-glass ${styles.modalContent}`}>
              <div className={styles.modalHeader}>
                <div className={styles.editIconWrapper}>
                  <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"></path>
                    <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"></path>
                  </svg>
                </div>
                <h3 className={styles.modalTitle}>Edit Data Biometrik</h3>
              </div>

              <div className={styles.modalBody}>
                <div className={styles.inputGroup}>
                  <label className={styles.inputLabel}>
                    Nama Terdaftar (Database Key)
                  </label>
                  <input
                    type="text"
                    value={editNama}
                    onChange={e => setEditNama(e.target.value)}
                    className={styles.textInput}
                  />
                </div>
                <div className={styles.inputGroup}>
                  <label className={styles.inputLabel}>
                    Jabatan / Instansi
                  </label>
                  <input
                    type="text"
                    value={editJabatan}
                    onChange={e => setEditJabatan(e.target.value)}
                    className={styles.textInput}
                  />
                </div>
              </div>

              <div className={styles.modalFooter}>
                <motion.button
                  whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.95 }}
                  onClick={() => setEditTarget(null)}
                  disabled={isSaving}
                  className={`btn btn-ghost ${styles.cancelBtn}`}
                >
                  Batal
                </motion.button>
                <motion.button
                  whileHover={(!isSaving && editNama.trim()) ? { scale: 1.05 } : {}} whileTap={(!isSaving && editNama.trim()) ? { scale: 0.95 } : {}}
                  onClick={handleEditSave}
                  disabled={isSaving || !editNama.trim()}
                  className={styles.submitBtn}
                  style={{ cursor: (isSaving || !editNama.trim()) ? 'not-allowed' : 'pointer' }}
                >
                  {isSaving ? 'Menyimpan...' : 'Simpan Perubahan'}
                </motion.button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {editVisitTarget && (
          <div className={styles.modalOverlay}>
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className={styles.modalBackdropBlur} onClick={() => setEditVisitTarget(null)} />
            <motion.div initial={{ opacity: 0, scale: 0.9, y: 20 }} animate={{ opacity: 1, scale: 1, y: 0 }} exit={{ opacity: 0, scale: 0.95, y: 10 }} transition={{ type: 'spring', stiffness: 400, damping: 25 }} className={`panel-glass ${styles.modalContent}`}>
              <div className={styles.modalHeader}>
                <div className={styles.editIconWrapper}>
                  <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#F59E0B" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"></path><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"></path></svg>
                </div>
                <h3 className={styles.modalTitle}>Edit Data Kunjungan ID #{editVisitTarget.id}</h3>
              </div>

              <div className={styles.modalBody}>
                <div className={styles.inputGroup}>
                  <label className={styles.inputLabel}>Nama Tamu</label>
                  <input type="text" value={editVisitNama} onChange={e => setEditVisitNama(e.target.value)} className={styles.textInput} />
                </div>
                <div className={styles.inputGroup}>
                  <label className={styles.inputLabel}>Instansi / Jabatan</label>
                  <input type="text" value={editVisitInstansi} onChange={e => setEditVisitInstansi(e.target.value)} className={styles.textInput} />
                </div>
                <div className={styles.inputGroup}>
                  <label className={styles.inputLabel}>Tujuan Divisi</label>
                  <input type="text" value={editVisitDivisi} onChange={e => setEditVisitDivisi(e.target.value)} className={styles.textInput} />
                </div>
                <div className={styles.inputGroup}>
                  <label className={styles.inputLabel}>Keperluan</label>
                  <input type="text" value={editVisitKeperluan} onChange={e => setEditVisitKeperluan(e.target.value)} className={styles.textInput} />
                </div>
              </div>

              <div className={styles.modalFooter}>
                <motion.button whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.95 }} onClick={() => setEditVisitTarget(null)} disabled={isSavingVisit} className={`btn btn-ghost ${styles.cancelBtn}`}>
                  Batal
                </motion.button>
                <motion.button whileHover={(!isSavingVisit && editVisitNama.trim()) ? { scale: 1.05 } : {}} whileTap={(!isSavingVisit && editVisitNama.trim()) ? { scale: 0.95 } : {}} onClick={handleEditVisitSave} disabled={isSavingVisit || !editVisitNama.trim()} className={styles.submitBtn} style={{ cursor: (isSavingVisit || !editVisitNama.trim()) ? 'not-allowed' : 'pointer' }}>
                  {isSavingVisit ? 'Menyimpan...' : 'Simpan Perubahan'}
                </motion.button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {deleteTarget && (
          <div className={styles.modalOverlay}>
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className={styles.modalBackdropBlur} onClick={() => !isDeleting && setDeleteTarget(null)} />

            <motion.div initial={{ opacity: 0, scale: 0.9, y: 20 }} animate={{ opacity: 1, scale: 1, y: 0 }} exit={{ opacity: 0, scale: 0.95, y: 10 }} transition={{ type: 'spring', stiffness: 400, damping: 25 }} className={`panel-glass ${styles.modalContent}`}>

              <div className={styles.modalHeader}>
                <div className={styles.deleteIconWrapper}>
                  <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z" />
                    <line x1="12" y1="9" x2="12" y2="13" />
                    <line x1="12" y1="17" x2="12.01" y2="17" />
                  </svg>
                </div>
                <h3 className={styles.modalTitle}>Konfirmasi Penghapusan</h3>
              </div>

              <p className={styles.modalDescription}>
                Anda yakin ingin menghapus data biometrik untuk <strong style={{ color: 'var(--text-0)' }}>{deleteTarget}</strong>?
                <br /><br />
                Tindakan ini permanen dan pengunjung harus merekam ulang wajahnya pada kunjungan berikutnya.
              </p>

              <div className={styles.modalFooter}>
                <motion.button
                  whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.95 }}
                  onClick={() => setDeleteTarget(null)}
                  disabled={isDeleting}
                  className={`btn btn-ghost ${styles.cancelBtn}`}
                >
                  Batal
                </motion.button>
                <motion.button
                  whileHover={!isDeleting ? { scale: 1.05 } : {}} whileTap={!isDeleting ? { scale: 0.95 } : {}}
                  onClick={handleDelete}
                  disabled={isDeleting}
                  className={styles.deleteSubmitBtn}
                >
                  {isDeleting ? 'Menghapus...' : 'Ya, Hapus Data'}
                </motion.button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {previewPhoto && (
          <div className={styles.previewOverlay}>
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className={styles.previewBackdropBlur} onClick={() => setPreviewPhoto(null)} />

            <motion.div initial={{ opacity: 0, scale: 0.85 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.9 }} transition={{ type: 'spring', stiffness: 350, damping: 25 }} className={styles.previewContainer}>
              <div className={styles.previewHeader}>
                <h3 className={styles.previewTitle}>Foto Tamu: {previewPhoto.nama}</h3>
                <button onClick={() => setPreviewPhoto(null)} className={styles.previewCloseBtn}>✕</button>
              </div>
              <img src={previewPhoto.url} alt={previewPhoto.nama} className={styles.photoPreviewImg} />
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </main>
  );
}
