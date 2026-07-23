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

  const [filterMetode, setFilterMetode] = useState<'all' | 'biometrik' | 'manual'>('all');
  const [filterDateRange, setFilterDateRange] = useState<'all' | 'today' | '7days' | 'month'>('all');
  const [showFilterMenu, setShowFilterMenu] = useState(false);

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

  const filteredFaces = faces.filter(face =>
    face.nama.toLowerCase().includes(searchQuery.toLowerCase()) ||
    (face.jabatan && face.jabatan.toLowerCase().includes(searchQuery.toLowerCase()))
  );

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
          <div style={{ marginBottom: 24, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 8 }}>
            <h1 style={{ fontSize: '1.4rem', fontWeight: 700, margin: 0, color: 'var(--text-0)', display: 'flex', alignItems: 'center', gap: 10 }}>
              <span style={{ fontSize: '1.6rem' }}>🔐</span> Akses Admin
            </h1>
            <p style={{ fontSize: '0.95rem', color: 'var(--text-2)', margin: 0 }}>Masukkan PIN 6 digit</p>
          </div>

          <div style={{ display: 'flex', gap: 12, marginBottom: 40, height: 20, alignItems: 'center', animation: pinError ? 'shake 0.4s ease-in-out' : 'none' }}>
            {[...Array(6)].map((_, i) => (
              <div key={i} style={{
                width: 14, height: 14, borderRadius: '50%',
                border: `2px solid ${pinError ? 'var(--error)' : pin.length > i ? '#f59e0b' : 'rgba(255,255,255,0.15)'}`,
                backgroundColor: pinError ? 'var(--error)' : pin.length > i ? '#f59e0b' : 'transparent',
                transition: 'all 0.2s ease',
                boxShadow: pin.length > i && !pinError ? '0 0 10px rgba(245, 158, 11, 0.5)' : 'none'
              }} />
            ))}
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 12, width: '100%', maxWidth: 280 }}>
            {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map(num => (
              <motion.button
                key={num}
                onClick={() => handleNumClick(num)}
                whileHover={{ scale: 1.05, backgroundColor: 'rgba(255, 255, 255, 0.08)' }}
                whileTap={{ scale: 0.95 }}
                style={{
                  height: 70, borderRadius: 16, fontSize: '1.75rem', fontWeight: 700, color: 'var(--text-0)',
                  backgroundColor: 'rgba(255, 255, 255, 0.04)', border: '1px solid rgba(255,255,255,0.05)',
                  cursor: 'pointer', transition: 'background 0.1s'
                }}
              >
                {num}
              </motion.button>
            ))}

            <div style={{ height: 70, borderRadius: 16, backgroundColor: 'rgba(255, 255, 255, 0.02)', border: '1px solid rgba(255, 255, 255, 0.02)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'rgba(255,255,255,0.2)', cursor: 'pointer' }} onClick={() => setPin('')}>
              <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M18 6 6 18" /><path d="m6 6 12 12" /></svg>
            </div>

            <motion.button
              onClick={() => handleNumClick('0')}
              whileHover={{ scale: 1.05, backgroundColor: 'rgba(255, 255, 255, 0.08)' }}
              whileTap={{ scale: 0.95 }}
              style={{
                height: 70, borderRadius: 16, fontSize: '1.75rem', fontWeight: 700, color: 'var(--text-0)',
                backgroundColor: 'rgba(255, 255, 255, 0.04)', border: '1px solid rgba(255,255,255,0.05)',
                cursor: 'pointer', transition: 'background 0.1s'
              }}
            >
              0
            </motion.button>

            <motion.button
              onClick={handleBackspace}
              whileHover={{ scale: 1.05, backgroundColor: 'rgba(255, 255, 255, 0.08)' }}
              whileTap={{ scale: 0.95 }}
              style={{
                height: 70, borderRadius: 16, display: 'flex', alignItems: 'center', justifyContent: 'center',
                backgroundColor: 'rgba(255, 255, 255, 0.04)', border: '1px solid rgba(255,255,255,0.05)',
                cursor: 'pointer', transition: 'background 0.1s', color: 'var(--text-1)'
              }}
            >
              <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M21 4H8l-7 8 7 8h13a2 2 0 0 0 2-2V6a2 2 0 0 0-2-2z"></path>
                <line x1="18" y1="9" x2="12" y2="15"></line>
                <line x1="12" y1="9" x2="18" y2="15"></line>
              </svg>
            </motion.button>
          </div>

          <p style={{ marginTop: 24, fontSize: '0.85rem', color: 'var(--text-3)' }}>Ketuk angka PIN kamu</p>

          <style dangerouslySetInnerHTML={{
            __html: `
            @keyframes shake {
              0%, 100% { transform: translateX(0); }
              20%, 60% { transform: translateX(-8px); }
              40%, 80% { transform: translateX(8px); }
            }
          `}} />
        </motion.div>
      </main>
    );
  }

  return (
    <main className={styles.adminMain}>
      <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ type: 'spring', stiffness: 260, damping: 20 }} className={styles.dashboardContainer}>

        <div className={styles.headerContainer}>
          <div>
            <h1 className={styles.headerTitle} style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
              <span style={{ color: '#38BDF8', fontWeight: 900 }}>ADMIN</span>
              <span style={{ color: '#F59E0B', fontWeight: 900 }}>DASHBOARD</span>
            </h1>
            <p className={styles.headerSubtitle}>
              Manajemen Database Biometrik LPMP
            </p>
          </div>
          <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
            <motion.button
              whileHover={{ scale: 1.04, boxShadow: '0 8px 24px rgba(245, 158, 11, 0.4)' }}
              whileTap={{ scale: 0.96 }}
              onClick={exportToCSV}
              style={{
                display: 'flex', alignItems: 'center', gap: 8, padding: '10px 18px',
                borderRadius: 12, fontSize: 13, fontWeight: 700, cursor: 'pointer',
                background: 'linear-gradient(135deg, rgba(245, 158, 11, 0.22) 0%, rgba(20, 35, 65, 0.85) 100%)',
                border: '1px solid rgba(245, 158, 11, 0.75)',
                borderTop: '1px solid rgba(254, 240, 138, 0.95)',
                color: '#FDE68A',
                backdropFilter: 'blur(16px)',
                WebkitBackdropFilter: 'blur(16px)',
                boxShadow: '0 6px 20px rgba(245, 158, 11, 0.25), inset 0 1px 0 rgba(255,255,255,0.3)',
                transition: 'all 0.3s cubic-bezier(0.16, 1, 0.3, 1)'
              }}
            >
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#FBBF24" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path><polyline points="7 10 12 15 17 10"></polyline><line x1="12" y1="15" x2="12" y2="3"></line></svg>
              <span>Unduh CSV</span>
            </motion.button>

            <motion.button
              whileHover={{ scale: 1.04, boxShadow: '0 8px 24px rgba(56, 189, 248, 0.4)' }}
              whileTap={{ scale: 0.96 }}
              onClick={handleRefresh}
              disabled={loading}
              style={{
                display: 'flex', alignItems: 'center', gap: 8, padding: '10px 18px',
                borderRadius: 12, fontSize: 13, fontWeight: 700, cursor: loading ? 'not-allowed' : 'pointer',
                background: 'linear-gradient(135deg, rgba(56, 189, 248, 0.22) 0%, rgba(20, 35, 65, 0.85) 100%)',
                border: '1px solid rgba(56, 189, 248, 0.75)',
                borderTop: '1px solid rgba(224, 242, 254, 0.95)',
                color: '#BAE6FD',
                backdropFilter: 'blur(16px)',
                WebkitBackdropFilter: 'blur(16px)',
                boxShadow: '0 6px 20px rgba(56, 189, 248, 0.25), inset 0 1px 0 rgba(255,255,255,0.3)',
                transition: 'all 0.3s cubic-bezier(0.16, 1, 0.3, 1)',
                opacity: loading ? 0.6 : 1
              }}
            >
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#38BDF8" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" style={{ animation: loading ? 'spin 1s linear infinite' : 'none' }}>
                <path d="M21.5 2v6h-6M21.34 15.57a10 10 0 1 1-.59-9.21l5.67-5.67" />
              </svg>
              <span>Refresh</span>
            </motion.button>

            <motion.button
              whileHover={{ scale: 1.04, boxShadow: '0 8px 24px rgba(239, 68, 68, 0.4)' }}
              whileTap={{ scale: 0.96 }}
              onClick={() => { setIsAuthenticated(false); setPin(''); setPinError(false); }}
              style={{
                display: 'flex', alignItems: 'center', gap: 8, padding: '10px 18px',
                borderRadius: 12, fontSize: 13, fontWeight: 700, cursor: 'pointer',
                background: 'linear-gradient(135deg, rgba(239, 68, 68, 0.22) 0%, rgba(35, 20, 35, 0.85) 100%)',
                border: '1px solid rgba(239, 68, 68, 0.75)',
                borderTop: '1px solid rgba(254, 202, 202, 0.95)',
                color: '#FCA5A5',
                backdropFilter: 'blur(16px)',
                WebkitBackdropFilter: 'blur(16px)',
                boxShadow: '0 6px 20px rgba(239, 68, 68, 0.25), inset 0 1px 0 rgba(255,255,255,0.3)',
                transition: 'all 0.3s cubic-bezier(0.16, 1, 0.3, 1)'
              }}
            >
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#F87171" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                <rect x="3" y="11" width="18" height="11" rx="2" ry="2"></rect><path d="M7 11V7a5 5 0 0 1 10 0v4"></path>
              </svg>
              <span>Lock</span>
            </motion.button>
          </div>
        </div>

        <div style={{ display: 'flex', gap: 16, alignItems: 'stretch', flexWrap: 'wrap' }}>
          <motion.div whileHover={{ scale: 1.02 }} className={`panel-glass ${styles.statCard}`}>
            <div style={{ width: 48, height: 48, borderRadius: 12, backgroundColor: 'rgba(245, 158, 11, 0.15)', border: '1px solid rgba(245, 158, 11, 0.3)', color: '#f59e0b', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              {activeTab === 'faces' ? (
                <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"></path><circle cx="9" cy="7" r="4"></circle><path d="M23 21v-2a4 4 0 0 0-3-3.87"></path><path d="M16 3.13a4 4 0 0 1 0 7.75"></path></svg>
              ) : (
                <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 20h9"></path><path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z"></path></svg>
              )}
            </div>
            <div>
              <p style={{ margin: 0, fontSize: '0.85rem', color: 'var(--text-2)' }}>
                {activeTab === 'faces' ? 'Total Wajah Terdaftar' : 'Total Kunjungan'}
              </p>
              <h2 style={{ margin: 0, fontSize: '1.75rem', fontWeight: 700, color: '#f59e0b' }}>
                {activeTab === 'faces' ? faces.length : visits.length} <span style={{ fontSize: '1rem', fontWeight: 400, color: 'var(--text-3)' }}>{activeTab === 'faces' ? 'Profil' : 'Kunjungan'}</span>
              </h2>
            </div>
          </motion.div>

          <div className={`panel-glass ${styles.searchBar}`} style={{ position: 'relative', zIndex: 50, overflow: 'visible' }}>
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ color: '#f59e0b', flexShrink: 0 }}><circle cx="11" cy="11" r="8"></circle><line x1="21" y1="21" x2="16.65" y2="16.65"></line></svg>
            <input
              type="text"
              placeholder={activeTab === 'faces' ? "Cari Wajah berdasarkan Nama / Jabatan..." : "Cari berdasarkan Nama, Jabatan/Instansi, Keperluan, Tanggal..."}
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              style={{ width: '100%', height: '100%', background: 'transparent', border: 'none', color: 'var(--text-0)', fontSize: '0.95rem', outline: 'none' }}
            />
            {searchQuery && (
              <button onClick={() => setSearchQuery('')} style={{ background: 'none', border: 'none', color: 'var(--text-3)', cursor: 'pointer', padding: 4, flexShrink: 0 }}>
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>
              </button>
            )}

            {activeTab === 'visits' && (
              <div style={{ position: 'relative', marginLeft: 8, flexShrink: 0 }}>
                <motion.button
                  whileHover={{ scale: 1.05 }}
                  whileTap={{ scale: 0.95 }}
                  onClick={() => setShowFilterMenu(!showFilterMenu)}
                  style={{
                    padding: '6px 14px', borderRadius: 10, cursor: 'pointer',
                    background: (filterMetode !== 'all' || filterDateRange !== 'all') ? 'rgba(245, 158, 11, 0.25)' : 'rgba(255, 255, 255, 0.08)',
                    border: (filterMetode !== 'all' || filterDateRange !== 'all') ? '1px solid rgba(245, 158, 11, 0.6)' : '1px solid rgba(255, 255, 255, 0.15)',
                    color: (filterMetode !== 'all' || filterDateRange !== 'all') ? '#F59E0B' : 'var(--text-1)',
                    display: 'flex', alignItems: 'center', gap: 6, fontSize: '0.85rem', fontWeight: 600,
                    transition: 'all 0.2s'
                  }}
                >
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <polygon points="22 3 2 3 10 12.46 10 19 14 21 14 12.46 22 3"></polygon>
                  </svg>
                  <span>Filter</span>
                  {(filterMetode !== 'all' || filterDateRange !== 'all') && (
                    <span style={{
                      width: 8, height: 8, borderRadius: '50%', background: '#F59E0B',
                      boxShadow: '0 0 8px #F59E0B'
                    }} />
                  )}
                </motion.button>

                {/* Filter Popover Glass Menu */}
                {showFilterMenu && (
                  <motion.div
                    initial={{ opacity: 0, y: -12, scale: 0.95 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: -8, scale: 0.95 }}
                    transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
                    style={{
                      position: 'absolute', top: 'calc(100% + 12px)', right: 0, zIndex: 9999,
                      width: 290, padding: 20, borderRadius: 20,
                      background: 'linear-gradient(145deg, rgba(15, 23, 42, 0.9) 0%, rgba(6, 12, 26, 0.96) 100%)',
                      backdropFilter: 'blur(32px)', WebkitBackdropFilter: 'blur(32px)',
                      border: '1px solid rgba(255, 255, 255, 0.18)',
                      boxShadow: '0 24px 60px rgba(0,0,0,0.9), inset 0 1px 0 rgba(255, 255, 255, 0.25), 0 0 30px rgba(245, 158, 11, 0.12)',
                      display: 'flex', flexDirection: 'column', gap: 16
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid rgba(255, 255, 255, 0.08)', paddingBottom: 12 }}>
                      <span style={{ fontWeight: 800, fontSize: '0.88rem', color: '#F1F5F9', display: 'flex', alignItems: 'center', gap: 8, letterSpacing: 0.3 }}>
                        <span style={{ fontSize: '1rem', color: '#F59E0B' }}>⚙️</span> Filter Kunjungan
                      </span>
                      {(filterMetode !== 'all' || filterDateRange !== 'all') && (
                        <button
                          onClick={() => { setFilterMetode('all'); setFilterDateRange('all'); }}
                          style={{ background: 'none', border: 'none', color: '#F59E0B', fontSize: '0.75rem', fontWeight: 700, cursor: 'pointer', opacity: 0.9 }}
                        >
                          🔄 Reset
                        </button>
                      )}
                    </div>

                    {/* Filter Metode */}
                    <div>
                      <label style={{ display: 'block', fontSize: '0.75rem', color: 'rgba(255,255,255,0.5)', fontWeight: 700, textTransform: 'uppercase', letterSpacing: 1, marginBottom: 8 }}>
                        Metode Check-in
                      </label>
                      <div style={{ display: 'flex', gap: 6 }}>
                        {[
                          { id: 'all', label: 'Semua' },
                          { id: 'biometrik', label: '🛡️ Biometric' },
                          { id: 'manual', label: '📝 Manual' }
                        ].map(m => {
                          const isActive = filterMetode === m.id;
                          return (
                            <motion.button
                              key={m.id}
                              whileHover={{ scale: 1.03 }}
                              whileTap={{ scale: 0.97 }}
                              onClick={() => setFilterMetode(m.id as any)}
                              style={{
                                flex: 1, padding: '8px 10px', borderRadius: 10, fontSize: '0.78rem', fontWeight: 700, cursor: 'pointer',
                                background: isActive
                                  ? 'linear-gradient(135deg, rgba(245, 158, 11, 0.4) 0%, rgba(180, 83, 9, 0.5) 100%)'
                                  : 'rgba(255, 255, 255, 0.04)',
                                border: isActive ? '1px solid #F59E0B' : '1px solid rgba(255, 255, 255, 0.08)',
                                color: isActive ? '#FFFFFF' : 'rgba(255, 255, 255, 0.65)',
                                boxShadow: isActive ? '0 4px 14px rgba(245, 158, 11, 0.35), inset 0 1px 0 rgba(255, 255, 255, 0.4)' : 'none',
                                transition: 'all 0.2s cubic-bezier(0.16, 1, 0.3, 1)'
                              }}
                            >
                              {m.label}
                            </motion.button>
                          );
                        })}
                      </div>
                    </div>

                    {/* Filter Tanggal */}
                    <div>
                      <label style={{ display: 'block', fontSize: '0.75rem', color: 'rgba(255,255,255,0.5)', fontWeight: 700, textTransform: 'uppercase', letterSpacing: 1, marginBottom: 8 }}>
                        Rentang Waktu
                      </label>
                      <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                        {[
                          { id: 'all', label: '🌐 Semua Waktu' },
                          { id: 'today', label: '📅 Hari Ini' },
                          { id: '7days', label: '🗓️ 7 Hari Terakhir' },
                          { id: 'month', label: '📆 Bulan Ini' }
                        ].map(d => {
                          const isActive = filterDateRange === d.id;
                          return (
                            <motion.button
                              key={d.id}
                              whileHover={{ scale: 1.02, x: 2 }}
                              whileTap={{ scale: 0.98 }}
                              onClick={() => setFilterDateRange(d.id as any)}
                              style={{
                                textAlign: 'left', padding: '9px 12px', borderRadius: 10, fontSize: '0.82rem', fontWeight: 700, cursor: 'pointer',
                                background: isActive
                                  ? 'linear-gradient(135deg, rgba(14, 165, 233, 0.35) 0%, rgba(2, 132, 199, 0.45) 100%)'
                                  : 'rgba(255, 255, 255, 0.04)',
                                border: isActive ? '1px solid #38BDF8' : '1px solid rgba(255, 255, 255, 0.08)',
                                color: isActive ? '#FFFFFF' : 'rgba(255, 255, 255, 0.65)',
                                boxShadow: isActive ? '0 4px 14px rgba(56, 189, 248, 0.35), inset 0 1px 0 rgba(255, 255, 255, 0.4)' : 'none',
                                transition: 'all 0.2s cubic-bezier(0.16, 1, 0.3, 1)',
                                display: 'flex', alignItems: 'center', justifyContent: 'space-between'
                              }}
                            >
                              <span>{d.label}</span>
                              {isActive && <span style={{ color: '#38BDF8', fontSize: '0.9rem' }}>✓</span>}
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

        <div style={{
          display: 'flex',
          gap: 8,
          padding: '6px',
          borderRadius: '16px',
          background: 'rgba(10, 18, 36, 0.65)',
          backdropFilter: 'blur(20px)',
          WebkitBackdropFilter: 'blur(20px)',
          border: '1px solid rgba(255, 255, 255, 0.12)',
          boxShadow: '0 8px 24px rgba(0,0,0,0.5), inset 0 1px 0 rgba(255,255,255,0.06)',
          width: 'max-content'
        }}>
          <motion.button
            whileHover={{ scale: activeTab === 'faces' ? 1 : 1.02, backgroundColor: activeTab === 'faces' ? undefined : 'rgba(56,189,248,0.08)' }}
            whileTap={{ scale: 0.98 }}
            onClick={() => setActiveTab('faces')}
            style={{
              padding: '10px 24px',
              borderRadius: '12px',
              borderWidth: '1px',
              borderStyle: 'solid',
              borderColor: activeTab === 'faces' ? 'rgba(56, 189, 248, 0.6)' : 'transparent',
              background: activeTab === 'faces'
                ? 'linear-gradient(135deg, rgba(14, 116, 144, 0.3) 0%, rgba(2, 60, 110, 0.4) 50%, rgba(6, 15, 35, 0.85) 100%)'
                : 'transparent',
              color: activeTab === 'faces' ? '#FFFFFF' : 'rgba(255, 255, 255, 0.6)',
              cursor: 'pointer', fontWeight: 700, fontSize: '0.9rem', transition: 'all 0.25s cubic-bezier(0.16, 1, 0.3, 1)',
              boxShadow: activeTab === 'faces' ? '0 4px 16px rgba(56, 189, 248, 0.25), inset 0 1px 0 rgba(255, 255, 255, 0.2)' : 'none',
              display: 'flex', alignItems: 'center', gap: 8
            }}>
            <span style={{ color: activeTab === 'faces' ? '#38BDF8' : 'inherit' }}>👤</span>
            <span>Data Wajah (Biometrik)</span>
          </motion.button>
          <motion.button
            whileHover={{ scale: activeTab === 'visits' ? 1 : 1.02, backgroundColor: activeTab === 'visits' ? undefined : 'rgba(245,158,11,0.08)' }}
            whileTap={{ scale: 0.98 }}
            onClick={() => setActiveTab('visits')}
            style={{
              padding: '10px 24px',
              borderRadius: '12px',
              borderWidth: '1px',
              borderStyle: 'solid',
              borderColor: activeTab === 'visits' ? 'rgba(245, 158, 11, 0.6)' : 'transparent',
              background: activeTab === 'visits'
                ? 'linear-gradient(135deg, rgba(180, 83, 9, 0.3) 0%, rgba(120, 53, 15, 0.4) 50%, rgba(25, 12, 5, 0.85) 100%)'
                : 'transparent',
              color: activeTab === 'visits' ? '#FFFFFF' : 'rgba(255, 255, 255, 0.6)',
              cursor: 'pointer', fontWeight: 700, fontSize: '0.9rem', transition: 'all 0.25s cubic-bezier(0.16, 1, 0.3, 1)',
              boxShadow: activeTab === 'visits' ? '0 4px 16px rgba(245, 158, 11, 0.25), inset 0 1px 0 rgba(255, 255, 255, 0.2)' : 'none',
              display: 'flex', alignItems: 'center', gap: 8
            }}>
            <span style={{ color: activeTab === 'visits' ? '#F59E0B' : 'inherit' }}>📋</span>
            <span>Riwayat Kunjungan</span>
          </motion.button>
        </div>

        <div className={`panel-glass ${styles.tableContainer}`}>

          {loading && (
            <div style={{ position: 'absolute', inset: 0, backgroundColor: 'rgba(4, 15, 36, 0.8)', backdropFilter: 'blur(4px)', zIndex: 10, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 16 }}>
              <div style={{ width: 48, height: 48, border: '4px solid #f59e0b', borderTopColor: 'transparent', borderRadius: '50%', animation: 'spin 1s linear infinite' }} />
              <p style={{ fontSize: '0.9rem', fontWeight: 600, color: '#f59e0b' }}>Memuat Data...</p>
            </div>
          )}

          {errorMsg && !loading && (
            <div style={{ padding: 24, textAlign: 'center', color: 'var(--error)', backgroundColor: 'var(--error-bg)', borderBottom: '1px solid rgba(239, 68, 68, 0.2)' }}>
              {errorMsg}
            </div>
          )}

          <div style={{ overflowX: 'auto', overflowY: 'auto', maxHeight: '500px', borderTop: '1px solid rgba(255,255,255,0.05)' }} className="custom-scroll">
            {activeTab === 'faces' ? (
              <table style={{ width: '100%', textAlign: 'left', borderCollapse: 'collapse', fontSize: '0.9rem' }}>
                <thead style={{ background: 'linear-gradient(180deg, rgba(4, 10, 24, 0.98) 0%, rgba(8, 18, 36, 0.96) 100%)', backdropFilter: 'blur(16px)', WebkitBackdropFilter: 'blur(16px)', textTransform: 'uppercase', fontSize: '0.75rem', letterSpacing: 1.5, color: '#CBD5E1', position: 'sticky', top: 0, zIndex: 5, borderBottom: '1.5px solid rgba(255, 255, 255, 0.12)', boxShadow: '0 4px 16px rgba(0,0,0,0.6)' }}>
                  <tr>
                    <th style={{ padding: '16px 24px', fontWeight: 600 }}>Nama Terdaftar</th>
                    <th style={{ padding: '16px 24px', fontWeight: 600 }}>Jabatan / Instansi</th>
                    <th style={{ padding: '16px 24px', fontWeight: 600, textAlign: 'center' }}>Data Sample</th>
                    <th style={{ padding: '16px 24px', fontWeight: 600 }}>Tanggal Daftar</th>
                    <th style={{ padding: '16px 24px', fontWeight: 600, textAlign: 'right' }}>Aksi</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredFaces.length === 0 ? (
                    <tr>
                      <td colSpan={5} style={{ textAlign: 'center', padding: '48px 24px', color: 'var(--text-3)' }}>
                        <div style={{ display: 'inline-flex', flexDirection: 'column', alignItems: 'center', gap: 12 }}>
                          <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" style={{ opacity: 0.5 }}>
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
                        style={{ borderBottom: '1px solid rgba(255,255,255,0.05)' }}
                      >
                        <td style={{ padding: '16px 24px' }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                            {f.foto_url ? (
                              <img
                                src={f.foto_url}
                                alt={f.nama}
                                onClick={() => setPreviewPhoto({ url: f.foto_url!, nama: f.nama })}
                                style={{ width: 42, height: 42, borderRadius: '50%', objectFit: 'cover', border: '2px solid rgba(16, 185, 129, 0.4)', flexShrink: 0, cursor: 'pointer', transition: 'transform 0.2s' }}
                                title="Klik untuk perbesar foto biometrik"
                              />
                            ) : (
                              <div style={{ width: 42, height: 42, borderRadius: '50%', backgroundColor: 'rgba(16, 185, 129, 0.1)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 600, color: '#34d399', border: '1px solid rgba(16, 185, 129, 0.3)', flexShrink: 0 }}>
                                {f.nama ? f.nama.charAt(0).toUpperCase() : '?'}
                              </div>
                            )}
                            <div style={{ fontWeight: 600, color: 'var(--text-0)' }}>{f.nama}</div>
                          </div>
                        </td>
                        <td style={{ padding: '16px 24px', color: 'var(--text-2)' }}>
                          {f.jabatan || '-'}
                        </td>
                        <td style={{ padding: '16px 24px', textAlign: 'center' }}>
                          <span style={{ display: 'inline-flex', alignItems: 'center', padding: '4px 10px', borderRadius: 99, fontSize: '0.75rem', fontWeight: 600, backgroundColor: 'rgba(16, 185, 129, 0.15)', color: '#34d399', border: '1px solid rgba(16, 185, 129, 0.3)' }}>
                            {f.n_frames} Frame
                          </span>
                        </td>
                        <td style={{ padding: '16px 24px', color: 'var(--text-2)' }}>
                          {f.registered_at ? new Date(f.registered_at).toLocaleString('id-ID', {
                            day: '2-digit', month: 'short', year: 'numeric',
                            hour: '2-digit', minute: '2-digit'
                          }) : 'N/A'}
                        </td>
                        <td style={{ padding: '16px 24px', textAlign: 'right' }}>
                          <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
                            <motion.button
                              whileHover={{ scale: 1.1, color: '#f59e0b', backgroundColor: 'rgba(245, 158, 11, 0.1)' }} whileTap={{ scale: 0.95 }}
                              onClick={() => openEditModal(f)}
                              style={{ padding: 8, color: 'var(--text-2)', background: 'transparent', border: 'none', cursor: 'pointer', borderRadius: 8 }}
                              title="Edit Profil"
                            >
                              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"></path><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"></path></svg>
                            </motion.button>
                            <motion.button
                              whileHover={{ scale: 1.1, color: 'var(--error)', backgroundColor: 'rgba(239, 68, 68, 0.1)' }} whileTap={{ scale: 0.95 }}
                              onClick={() => setDeleteTarget(f.nama)}
                              disabled={isDeleting}
                              style={{ padding: 8, color: 'var(--text-2)', background: 'transparent', border: 'none', cursor: isDeleting ? 'not-allowed' : 'pointer', borderRadius: 8 }}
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
              <table style={{ width: '100%', textAlign: 'left', borderCollapse: 'collapse', fontSize: '0.9rem' }}>
                <thead style={{ background: 'linear-gradient(180deg, rgba(4, 10, 24, 0.98) 0%, rgba(8, 18, 36, 0.96) 100%)', backdropFilter: 'blur(16px)', WebkitBackdropFilter: 'blur(16px)', textTransform: 'uppercase', fontSize: '0.75rem', letterSpacing: 1.5, color: '#CBD5E1', position: 'sticky', top: 0, zIndex: 5, borderBottom: '1.5px solid rgba(255, 255, 255, 0.12)', boxShadow: '0 4px 16px rgba(0,0,0,0.6)' }}>
                  <tr>
                    <th style={{ padding: '16px 24px', fontWeight: 600 }}>Waktu Masuk</th>
                    <th style={{ padding: '16px 24px', fontWeight: 600 }}>Nama Tamu</th>
                    <th style={{ padding: '16px 24px', fontWeight: 600 }}>Tujuan Divisi</th>
                    <th style={{ padding: '16px 24px', fontWeight: 600 }}>Keperluan</th>
                    <th style={{ padding: '16px 24px', fontWeight: 600 }}>Metode</th>
                    <th style={{ padding: '16px 24px', fontWeight: 600, textAlign: 'right' }}>Aksi</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredVisits.length === 0 ? (
                    <tr>
                      <td colSpan={6} style={{ textAlign: 'center', padding: '48px 24px', color: 'var(--text-3)' }}>
                        <div style={{ display: 'inline-flex', flexDirection: 'column', alignItems: 'center', gap: 12 }}>
                          <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" style={{ opacity: 0.5 }}>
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
                        style={{ borderBottom: '1px solid rgba(255,255,255,0.05)' }}
                      >
                        <td style={{ padding: '16px 24px', color: 'var(--text-1)' }}>
                          {v.waktu_masuk ? new Date(v.waktu_masuk).toLocaleString('id-ID', {
                            day: '2-digit', month: 'short', year: 'numeric',
                            hour: '2-digit', minute: '2-digit'
                          }) : 'N/A'}
                        </td>
                        <td style={{ padding: '16px 24px' }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                            {v.foto_url ? (
                              <img
                                src={v.foto_url}
                                alt={v.nama}
                                onClick={() => setPreviewPhoto({ url: v.foto_url!, nama: v.nama })}
                                style={{ width: 42, height: 42, borderRadius: '50%', objectFit: 'cover', border: '2px solid rgba(56, 189, 248, 0.4)', flexShrink: 0, cursor: 'pointer', transition: 'transform 0.2s' }}
                                title="Klik untuk perbesar foto"
                              />
                            ) : (
                              <div style={{ width: 42, height: 42, borderRadius: '50%', backgroundColor: 'rgba(255,255,255,0.08)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 600, color: '#94a3b8', flexShrink: 0 }}>
                                {v.nama ? v.nama.charAt(0).toUpperCase() : '?'}
                              </div>
                            )}
                            <div>
                              <div style={{ fontWeight: 600, color: 'var(--text-0)' }}>{v.nama}</div>
                              <div style={{ fontSize: '0.75rem', color: 'var(--text-3)', marginTop: 2 }}>{v.instansi_asal || v.jabatan || '-'}</div>
                            </div>
                          </div>
                        </td>
                        <td style={{ padding: '16px 24px', color: 'var(--text-2)' }}>
                          {v.tujuan_divisi || '-'}
                        </td>
                        <td style={{ padding: '16px 24px', color: 'var(--text-2)' }}>
                          {v.keperluan || '-'}
                        </td>
                        <td style={{ padding: '16px 24px' }}>
                          {v.metode === 'biometrik' ? (
                            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4, padding: '4px 8px', borderRadius: 6, fontSize: '0.75rem', fontWeight: 600, backgroundColor: 'rgba(56, 189, 248, 0.1)', color: 'var(--accent-400)', border: '1px solid rgba(56, 189, 248, 0.2)' }}>
                              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 2a10 10 0 1 0 10 10H12V2z"></path><path d="M12 12 2.1 12"></path><path d="M12 12 21.9 21.9"></path></svg>
                              Biometrik
                            </span>
                          ) : (
                            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4, padding: '4px 8px', borderRadius: 6, fontSize: '0.75rem', fontWeight: 600, backgroundColor: 'rgba(245, 158, 11, 0.1)', color: '#fcd34d', border: '1px solid rgba(245, 158, 11, 0.2)' }}>
                              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 20h9"></path><path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z"></path></svg>
                              Manual
                            </span>
                          )}
                        </td>
                        <td style={{ padding: '16px 24px', textAlign: 'right' }}>
                          <motion.button
                            whileHover={{ scale: 1.1, color: 'var(--error)', backgroundColor: 'rgba(239, 68, 68, 0.1)' }} whileTap={{ scale: 0.95 }}
                            onClick={() => handleDeleteVisit(v.id)}
                            disabled={isDeleting}
                            style={{ padding: 8, color: 'var(--text-2)', background: 'transparent', border: 'none', cursor: isDeleting ? 'not-allowed' : 'pointer', borderRadius: 8 }}
                            title="Hapus Kunjungan"
                          >
                            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polyline points="3 6 5 6 21 6"></polyline><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path></svg>
                          </motion.button>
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
          <div style={{ position: 'fixed', inset: 0, zIndex: 100, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16 }}>
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} style={{ position: 'absolute', inset: 0, backgroundColor: 'rgba(0,0,0,0.7)', backdropFilter: 'blur(8px)' }} onClick={() => !isSaving && setEditTarget(null)} />

            <motion.div initial={{ opacity: 0, scale: 0.9, y: 20 }} animate={{ opacity: 1, scale: 1, y: 0 }} exit={{ opacity: 0, scale: 0.95, y: 10 }} transition={{ type: 'spring', stiffness: 400, damping: 25 }} className="panel-glass" style={{ position: 'relative', padding: 32, maxWidth: 500, width: '100%', overflow: 'hidden' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 16, marginBottom: 24 }}>
                <div style={{ width: 48, height: 48, borderRadius: '50%', backgroundColor: 'rgba(245, 158, 11, 0.1)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#f59e0b', flexShrink: 0 }}>
                  <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"></path>
                    <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"></path>
                  </svg>
                </div>
                <h3 style={{ fontSize: '1.25rem', fontWeight: 700, margin: 0, color: 'var(--text-0)' }}>Edit Data Biometrik</h3>
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: 16, marginBottom: 32 }}>
                <div>
                  <label style={{ display: 'block', fontSize: 12, fontWeight: 500, color: 'var(--text-1)', marginBottom: 8 }}>
                    Nama Terdaftar (Database Key)
                  </label>
                  <input
                    type="text"
                    value={editNama}
                    onChange={e => setEditNama(e.target.value)}
                    style={{
                      width: '100%', padding: '12px 16px', borderRadius: 8, border: '1px solid rgba(255,255,255,0.1)',
                      backgroundColor: 'rgba(0,0,0,0.3)', color: 'var(--text-0)', outline: 'none'
                    }}
                  />
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: 12, fontWeight: 500, color: 'var(--text-1)', marginBottom: 8 }}>
                    Jabatan / Instansi
                  </label>
                  <input
                    type="text"
                    value={editJabatan}
                    onChange={e => setEditJabatan(e.target.value)}
                    style={{
                      width: '100%', padding: '12px 16px', borderRadius: 8, border: '1px solid rgba(255,255,255,0.1)',
                      backgroundColor: 'rgba(0,0,0,0.3)', color: 'var(--text-0)', outline: 'none'
                    }}
                  />
                </div>
              </div>

              <div style={{ display: 'flex', gap: 12, justifyContent: 'flex-end' }}>
                <motion.button
                  whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.95 }}
                  onClick={() => setEditTarget(null)}
                  disabled={isSaving}
                  className="btn btn-ghost"
                  style={{ padding: '10px 20px' }}
                >
                  Batal
                </motion.button>
                <motion.button
                  whileHover={(!isSaving && editNama.trim()) ? { scale: 1.05 } : {}} whileTap={(!isSaving && editNama.trim()) ? { scale: 0.95 } : {}}
                  onClick={handleEditSave}
                  disabled={isSaving || !editNama.trim()}
                  style={{
                    padding: '10px 20px', borderRadius: 12, fontWeight: 600, color: '#fff',
                    background: 'linear-gradient(to right, #d97706, #f59e0b)',
                    border: 'none', cursor: (isSaving || !editNama.trim()) ? 'not-allowed' : 'pointer',
                    display: 'flex', alignItems: 'center', gap: 8, boxShadow: '0 4px 12px rgba(245, 158, 11, 0.3)'
                  }}
                >
                  {isSaving ? 'Menyimpan...' : 'Simpan Perubahan'}
                </motion.button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {deleteTarget && (
          <div style={{ position: 'fixed', inset: 0, zIndex: 100, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16 }}>
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} style={{ position: 'absolute', inset: 0, backgroundColor: 'rgba(0,0,0,0.7)', backdropFilter: 'blur(8px)' }} onClick={() => !isDeleting && setDeleteTarget(null)} />

            <motion.div initial={{ opacity: 0, scale: 0.9, y: 20 }} animate={{ opacity: 1, scale: 1, y: 0 }} exit={{ opacity: 0, scale: 0.95, y: 10 }} transition={{ type: 'spring', stiffness: 400, damping: 25 }} className="panel-glass" style={{ position: 'relative', padding: 32, maxWidth: 450, width: '100%', overflow: 'hidden' }}>

              <div style={{ display: 'flex', alignItems: 'center', gap: 16, marginBottom: 16 }}>
                <div style={{ width: 48, height: 48, borderRadius: '50%', backgroundColor: 'var(--error-bg)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--error)', flexShrink: 0 }}>
                  <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z" />
                    <line x1="12" y1="9" x2="12" y2="13" />
                    <line x1="12" y1="17" x2="12.01" y2="17" />
                  </svg>
                </div>
                <h3 style={{ fontSize: '1.25rem', fontWeight: 700, margin: 0, color: 'var(--text-0)' }}>Konfirmasi Penghapusan</h3>
              </div>

              <p style={{ color: 'var(--text-2)', marginBottom: 24, lineHeight: 1.6 }}>
                Anda yakin ingin menghapus data biometrik untuk <strong style={{ color: 'var(--text-0)' }}>{deleteTarget}</strong>?
                <br /><br />
                Tindakan ini permanen dan pengunjung harus merekam ulang wajahnya pada kunjungan berikutnya.
              </p>

              <div style={{ display: 'flex', gap: 12, justifyContent: 'flex-end' }}>
                <motion.button
                  whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.95 }}
                  onClick={() => setDeleteTarget(null)}
                  disabled={isDeleting}
                  className="btn btn-ghost"
                  style={{ padding: '10px 20px' }}
                >
                  Batal
                </motion.button>
                <motion.button
                  whileHover={!isDeleting ? { scale: 1.05 } : {}} whileTap={!isDeleting ? { scale: 0.95 } : {}}
                  onClick={handleDelete}
                  disabled={isDeleting}
                  style={{
                    padding: '10px 20px', borderRadius: 12, fontWeight: 600, color: '#fff',
                    backgroundColor: 'var(--error)', border: 'none', cursor: 'pointer',
                    display: 'flex', alignItems: 'center', gap: 8, boxShadow: '0 4px 12px rgba(239, 68, 68, 0.4)'
                  }}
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
          <div style={{ position: 'fixed', inset: 0, zIndex: 120, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 24 }}>
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} style={{ position: 'absolute', inset: 0, backgroundColor: 'rgba(0,0,0,0.85)', backdropFilter: 'blur(12px)' }} onClick={() => setPreviewPhoto(null)} />

            <motion.div initial={{ opacity: 0, scale: 0.85 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.9 }} transition={{ type: 'spring', stiffness: 350, damping: 25 }} style={{ position: 'relative', zIndex: 121, maxWidth: 500, width: '100%', textAlign: 'center' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
                <h3 style={{ margin: 0, color: 'var(--text-0)', fontSize: '1.1rem', fontWeight: 600 }}>Foto Tamu: {previewPhoto.nama}</h3>
                <button onClick={() => setPreviewPhoto(null)} style={{ background: 'rgba(255,255,255,0.1)', border: 'none', color: '#fff', borderRadius: '50%', width: 32, height: 32, cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>✕</button>
              </div>
              <img src={previewPhoto.url} alt={previewPhoto.nama} style={{ width: '100%', maxHeight: '70vh', objectFit: 'contain', borderRadius: 16, border: '1px solid rgba(255,255,255,0.2)', boxShadow: '0 20px 40px rgba(0,0,0,0.6)' }} />
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </main>
  );
}
