'use client';
import React, { useRef, useState, useCallback, useEffect } from 'react';
import Webcam from 'react-webcam';
import axios from 'axios';

const API_BASE = 'http://localhost:8000/api/v1';

/* ── Types ───────────────────────────────────────────── */
interface ScoreEntry {
  nama: string;
  n_stored_frames: number;
  top3_mean_score: number;
  max_score: number;
  min_score: number;
  ncc_matrix: number[][];
}

interface DebugResult {
  status: string;
  query_frames_captured: number;
  query_frames_attempted: number;
  face_detected_per_frame: boolean[];
  scores: ScoreEntry[];
  analysis: {
    predicted_winner?: string;
    top_score?: number;
    gap_vs_2nd?: number | null;
    would_accept?: boolean;
    suggestion?: string;
    current_ncc_threshold?: number;
    current_gap_threshold?: number;
  };
}

interface FaceEntry {
  nama: string;
  jabatan: string;
  registered_at: string;
  n_frames: number;
}

/* ── Helpers ─────────────────────────────────────────── */
function ScoreBar({ value, max = 1 }: { value: number; max?: number }) {
  const pct = Math.max(0, Math.min(100, (value / max) * 100));
  const color =
    value >= 0.75 ? '#4ade80'
    : value >= 0.65 ? '#facc15'
    : value >= 0.5  ? '#fb923c'
    : '#f87171';
  return (
    <div className="flex items-center gap-3">
      <div className="flex-1 h-2.5 rounded-full overflow-hidden" style={{ background: 'rgba(255,255,255,0.07)' }}>
        <div
          className="h-full rounded-full transition-all duration-700"
          style={{ width: `${pct}%`, background: color, boxShadow: `0 0 8px ${color}80` }}
        />
      </div>
      <span className="font-mono text-xs w-12 text-right" style={{ color }}>{value.toFixed(4)}</span>
    </div>
  );
}

function MatrixTable({ matrix, queryCount }: { matrix: number[][]; queryCount: number }) {
  if (matrix.length === 0) return <p className="text-xs" style={{ color: 'var(--text-muted)' }}>Tidak ada data</p>;
  return (
    <div className="overflow-x-auto">
      <table className="text-xs font-mono border-collapse w-full">
        <thead>
          <tr>
            <th className="px-2 py-1 text-left" style={{ color: 'var(--text-muted)' }}>frame↓ / query→</th>
            {Array.from({ length: queryCount }, (_, i) => (
              <th key={i} className="px-3 py-1" style={{ color: 'var(--blue-300)' }}>Q{i + 1}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {matrix.map((row, si) => (
            <tr key={si}>
              <td className="px-2 py-1" style={{ color: 'var(--text-muted)' }}>S{si + 1}</td>
              {row.map((val, qi) => {
                const color = val >= 0.75 ? '#4ade80' : val >= 0.65 ? '#facc15' : val >= 0.5 ? '#fb923c' : '#f87171';
                return (
                  <td key={qi} className="px-3 py-1 text-center rounded" style={{ color }}>
                    {val.toFixed(3)}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/* ══════════════════════════════════════════════════════
   Main Debug Page
══════════════════════════════════════════════════════ */
export default function DebugPage() {
  const webcamRef = useRef<Webcam>(null!);
  const [isCapturing, setIsCapturing] = useState(false);
  const [result, setResult] = useState<DebugResult | null>(null);
  const [faces, setFaces] = useState<FaceEntry[]>([]);
  const [deleteTarget, setDeleteTarget] = useState<string | null>(null);
  const [deleteLoading, setDeleteLoading] = useState(false);
  const [expandMatrix, setExpandMatrix] = useState<string | null>(null);

  /* Fetch registered faces */
  const fetchFaces = useCallback(async () => {
    try {
      const res = await axios.get(`${API_BASE}/admin/faces`);
      setFaces(res.data.data || []);
    } catch { setFaces([]); }
  }, []);

  useEffect(() => { fetchFaces(); }, [fetchFaces]);

  /* Capture helper */
  const captureFrame = useCallback((): Blob | null => {
    const src = webcamRef.current?.getScreenshot();
    if (!src) return null;
    const arr  = src.split(',');
    const mime = arr[0].match(/:(.*?);/)![1];
    const bstr = atob(arr[1]);
    let n = bstr.length;
    const u8arr = new Uint8Array(n);
    while (n--) u8arr[n] = bstr.charCodeAt(n);
    return new Blob([u8arr], { type: mime });
  }, []);

  /* Run debug scan */
  const handleDebugScan = async () => {
    setIsCapturing(true);
    setResult(null);
    try {
      const formData = new FormData();
      for (let i = 0; i < 5; i++) {
        const blob = captureFrame();
        if (blob) formData.append('images', blob, `dbg_${i}.jpg`);
        if (i < 4) await new Promise(r => setTimeout(r, 300));
      }
      const res = await axios.post(`${API_BASE}/debug-verify`, formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
        timeout: 15000,
      });
      setResult(res.data);
    } catch (e: any) {
      console.error(e);
    } finally {
      setIsCapturing(false);
    }
  };

  /* Delete face */
  const handleDelete = async (nama: string) => {
    setDeleteLoading(true);
    try {
      await axios.delete(`${API_BASE}/admin/faces/${encodeURIComponent(nama)}`);
      await fetchFaces();
      setDeleteTarget(null);
      setResult(null);
    } catch { } finally {
      setDeleteLoading(false);
    }
  };

  return (
    <main style={{ minHeight: '100vh', fontFamily: "'Inter', sans-serif" }}>
      <div style={{ maxWidth: '860px', margin: '0 auto', padding: '0 16px 60px' }}>

        {/* Header */}
        <div className="h-1 w-full" style={{
          background: 'linear-gradient(90deg, #003087, #0060cc, #f57c00, #ff9800)'
        }} />
        <div className="glass-strong px-6 py-4 flex items-center justify-between gap-4 mb-5">
          <div>
            <h1 className="font-black text-lg" style={{ color: 'var(--text-primary)' }}>
              🔬 Debug Biometrik
            </h1>
            <p className="text-xs mt-0.5" style={{ color: 'var(--text-muted)' }}>
              Analisis raw NCC score — tidak mencatat log kunjungan
            </p>
          </div>
          <a href="/"
            className="text-xs px-4 py-2 rounded-lg font-semibold transition-all"
            style={{ background: 'rgba(59,142,255,0.12)', color: 'var(--blue-300)', border: '1px solid rgba(59,142,255,0.2)' }}>
            ← Kembali ke Buku Tamu
          </a>
        </div>

        <div className="flex flex-col gap-5">

          {/* ── Webcam + Scan ── */}
          <div className="glass-strong rounded-2xl p-5 flex flex-col gap-4">
            <div className="flex items-center gap-2">
              <div className="w-1 h-5 rounded-full" style={{ background: 'var(--orange-500)' }} />
              <p className="text-xs font-bold uppercase tracking-widest" style={{ color: 'var(--orange-300)' }}>
                Kamera Debug
              </p>
            </div>

            {/* Webcam */}
            <div className="relative w-full rounded-2xl overflow-hidden"
              style={{ boxShadow: 'var(--shadow-card), 0 0 0 1px var(--border-glow)' }}>
              <Webcam
                audio={false}
                ref={webcamRef}
                screenshotFormat="image/jpeg"
                videoConstraints={{ width: 640, height: 480, facingMode: 'user' }}
                className="w-full aspect-video object-cover"
                style={{ display: 'block', background: '#001020' }}
              />
              {isCapturing && (
                <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 z-20"
                  style={{ background: 'rgba(0,10,30,0.82)', backdropFilter: 'blur(4px)' }}>
                  <div className="w-12 h-12 rounded-full border-4"
                    style={{ borderColor: 'var(--orange-400)', borderTopColor: 'transparent', animation: 'spin 0.8s linear infinite' }} />
                  <span className="font-mono text-sm" style={{ color: 'var(--orange-300)' }}>
                    Mengambil 5 frame...
                  </span>
                </div>
              )}
              {/* scan line */}
              {isCapturing && <div className="absolute inset-0 scan-overlay pointer-events-none" />}
            </div>

            <button
              onClick={handleDebugScan}
              disabled={isCapturing}
              className="btn-orange w-full"
              style={{ padding: '14px', fontSize: '0.9rem' }}
            >
              <span className="mr-2">🔬</span>
              {isCapturing ? 'Mengambil & Menganalisis...' : 'Scan Debug — Lihat Semua Skor NCC'}
            </button>
          </div>

          {/* ── Hasil Debug ── */}
          {result && (
            <div className="glass-strong rounded-2xl p-5 flex flex-col gap-5">
              <div className="flex items-center gap-2">
                <div className="w-1 h-5 rounded-full" style={{ background: 'var(--blue-500)' }} />
                <p className="text-xs font-bold uppercase tracking-widest" style={{ color: 'var(--blue-300)' }}>
                  Hasil Analisis
                </p>
              </div>

              {/* Frame detection summary */}
              <div className="rounded-xl px-4 py-3 flex flex-wrap gap-2"
                style={{ background: 'rgba(0,96,204,0.1)', border: '1px solid rgba(59,142,255,0.2)' }}>
                <span className="text-xs" style={{ color: 'var(--text-secondary)' }}>
                  Frame dikirim: <strong>{result.query_frames_attempted}</strong>
                </span>
                <span className="text-xs" style={{ color: 'var(--text-muted)' }}>·</span>
                <span className="text-xs" style={{ color: 'var(--text-secondary)' }}>
                  Wajah terdeteksi: <strong style={{ color: result.query_frames_captured > 0 ? '#4ade80' : '#f87171' }}>
                    {result.query_frames_captured}
                  </strong>
                </span>
                <span className="text-xs" style={{ color: 'var(--text-muted)' }}>·</span>
                <span className="text-xs flex gap-1">
                  {result.face_detected_per_frame.map((ok, i) => (
                    <span key={i} title={`Frame ${i + 1}: ${ok ? 'OK' : 'Gagal'}`}
                      style={{ fontSize: '10px' }}>{ok ? '✅' : '❌'}</span>
                  ))}
                </span>
              </div>

              {/* Analysis card */}
              {result.analysis?.predicted_winner && (
                <div className="rounded-xl p-4 flex flex-col gap-3"
                  style={{
                    background: result.analysis.would_accept
                      ? 'linear-gradient(135deg, rgba(20,80,40,0.5), rgba(0,80,40,0.3))'
                      : 'linear-gradient(135deg, rgba(80,20,20,0.5), rgba(60,10,10,0.3))',
                    border: `1px solid ${result.analysis.would_accept ? 'rgba(74,222,128,0.3)' : 'rgba(248,113,113,0.3)'}`,
                  }}>
                  <div className="flex items-center justify-between gap-4">
                    <div>
                      <p className="text-xs" style={{ color: 'var(--text-muted)' }}>Prediksi Engine</p>
                      <p className="font-black text-xl" style={{ color: result.analysis.would_accept ? '#4ade80' : '#f87171' }}>
                        {result.analysis.would_accept ? '✅ AKAN DITERIMA' : '❌ AKAN DITOLAK'}
                      </p>
                      <p className="font-bold text-base mt-0.5" style={{ color: 'var(--text-primary)' }}>
                        {result.analysis.predicted_winner}
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="text-xs" style={{ color: 'var(--text-muted)' }}>Top Score</p>
                      <p className="font-mono font-bold text-2xl" style={{
                        color: (result.analysis.top_score ?? 0) >= 0.65 ? '#4ade80' : '#f87171'
                      }}>
                        {(result.analysis.top_score ?? 0).toFixed(4)}
                      </p>
                      {result.analysis.gap_vs_2nd !== undefined && result.analysis.gap_vs_2nd !== null && (
                        <p className="text-xs font-mono mt-0.5" style={{
                          color: result.analysis.gap_vs_2nd >= 0.08 ? '#4ade80' : '#fb923c'
                        }}>
                          Gap: {result.analysis.gap_vs_2nd.toFixed(4)}
                        </p>
                      )}
                    </div>
                  </div>
                  <div className="rounded-lg px-3 py-2 text-xs font-mono"
                    style={{ background: 'rgba(0,0,0,0.25)', color: 'var(--text-secondary)' }}>
                    💡 {result.analysis.suggestion}
                  </div>
                </div>
              )}

              {/* Score table */}
              <div className="flex flex-col gap-3">
                <p className="text-xs font-semibold" style={{ color: 'var(--text-muted)' }}>
                  Skor NCC per orang (threshold: ≥ 0.65, gap: ≥ 0.08)
                </p>
                {result.scores.map((entry, rank) => (
                  <div key={entry.nama}
                    className="rounded-xl p-4 flex flex-col gap-3"
                    style={{
                      background: rank === 0 ? 'rgba(0,96,204,0.12)' : 'rgba(255,255,255,0.03)',
                      border: `1px solid ${rank === 0 ? 'rgba(59,142,255,0.3)' : 'rgba(255,255,255,0.07)'}`,
                    }}>
                    {/* Header row */}
                    <div className="flex items-center justify-between gap-3">
                      <div className="flex items-center gap-3">
                        <span className="w-7 h-7 rounded-lg flex items-center justify-center text-xs font-bold flex-shrink-0"
                          style={{
                            background: rank === 0 ? 'var(--blue-700)' : 'rgba(255,255,255,0.07)',
                            color: rank === 0 ? '#fff' : 'var(--text-muted)',
                          }}>
                          #{rank + 1}
                        </span>
                        <div>
                          <p className="font-bold text-sm" style={{ color: 'var(--text-primary)' }}>{entry.nama}</p>
                          <p className="text-xs font-mono" style={{ color: 'var(--text-muted)' }}>
                            {entry.n_stored_frames} frame tersimpan · max={entry.max_score.toFixed(4)} · min={entry.min_score.toFixed(4)}
                          </p>
                        </div>
                      </div>
                      <button
                        onClick={() => setExpandMatrix(expandMatrix === entry.nama ? null : entry.nama)}
                        className="text-xs px-2 py-1 rounded-lg flex-shrink-0"
                        style={{ background: 'rgba(59,142,255,0.1)', color: 'var(--blue-300)', border: '1px solid rgba(59,142,255,0.15)' }}>
                        {expandMatrix === entry.nama ? '▲ Tutup' : '▼ Matriks'}
                      </button>
                    </div>

                    {/* Score bar */}
                    <ScoreBar value={entry.top3_mean_score} />

                    {/* Threshold indicators */}
                    <div className="flex gap-3 flex-wrap">
                      <span className="text-xs px-2 py-0.5 rounded-full font-mono"
                        style={{
                          background: entry.top3_mean_score >= 0.65 ? 'rgba(74,222,128,0.15)' : 'rgba(248,113,113,0.15)',
                          color: entry.top3_mean_score >= 0.65 ? '#4ade80' : '#f87171',
                        }}>
                        NCC {entry.top3_mean_score >= 0.65 ? '≥' : '<'} 0.65
                      </span>
                      {rank === 0 && result.analysis.gap_vs_2nd !== undefined && result.analysis.gap_vs_2nd !== null && (
                        <span className="text-xs px-2 py-0.5 rounded-full font-mono"
                          style={{
                            background: result.analysis.gap_vs_2nd >= 0.08 ? 'rgba(74,222,128,0.15)' : 'rgba(251,146,60,0.15)',
                            color: result.analysis.gap_vs_2nd >= 0.08 ? '#4ade80' : '#fb923c',
                          }}>
                          Gap {result.analysis.gap_vs_2nd >= 0.08 ? '≥' : '<'} 0.08
                        </span>
                      )}
                    </div>

                    {/* NCC Matrix (collapsible) */}
                    {expandMatrix === entry.nama && (
                      <div className="rounded-lg p-3 mt-1"
                        style={{ background: 'rgba(0,0,0,0.2)', border: '1px solid rgba(255,255,255,0.06)' }}>
                        <p className="text-xs font-semibold mb-2" style={{ color: 'var(--text-muted)' }}>
                          Matriks NCC [stored frame × query frame]
                        </p>
                        <MatrixTable matrix={entry.ncc_matrix} queryCount={result.query_frames_captured} />
                      </div>
                    )}
                  </div>
                ))}
              </div>

              {/* Legend */}
              <div className="flex flex-wrap gap-3 pt-1">
                {[
                  { color: '#4ade80', label: '≥ 0.75 Sangat kuat' },
                  { color: '#facc15', label: '0.65–0.74 Diterima' },
                  { color: '#fb923c', label: '0.50–0.64 Borderline' },
                  { color: '#f87171', label: '< 0.50 Ditolak' },
                ].map(l => (
                  <div key={l.label} className="flex items-center gap-1.5">
                    <div className="w-2.5 h-2.5 rounded-full" style={{ background: l.color }} />
                    <span className="text-xs" style={{ color: 'var(--text-muted)' }}>{l.label}</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* ── Manajemen DB ── */}
          <div className="glass-strong rounded-2xl p-5 flex flex-col gap-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className="w-1 h-5 rounded-full" style={{ background: '#f87171' }} />
                <p className="text-xs font-bold uppercase tracking-widest" style={{ color: '#f87171' }}>
                  Manajemen Database Wajah
                </p>
              </div>
              <button onClick={fetchFaces}
                className="text-xs px-3 py-1.5 rounded-lg"
                style={{ background: 'rgba(59,142,255,0.1)', color: 'var(--blue-300)', border: '1px solid var(--border-subtle)' }}>
                ↻ Refresh
              </button>
            </div>

            {faces.length === 0 ? (
              <p className="text-sm text-center py-4" style={{ color: 'var(--text-muted)' }}>
                Database kosong. Daftarkan wajah terlebih dahulu.
              </p>
            ) : (
              <div className="flex flex-col gap-2">
                {faces.map(f => (
                  <div key={f.nama} className="log-entry flex items-center gap-3">
                    <div className="w-10 h-10 rounded-lg flex items-center justify-center text-lg flex-shrink-0"
                      style={{ background: 'linear-gradient(135deg, var(--blue-800), var(--blue-700))' }}>
                      👤
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="font-bold text-sm" style={{ color: 'var(--text-primary)' }}>{f.nama}</p>
                      <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
                        {f.jabatan || 'Tanpa jabatan'} · <span style={{ color: 'var(--blue-300)' }}>{f.n_frames} frame</span>
                      </p>
                      {f.registered_at && (
                        <p className="text-xs font-mono" style={{ color: 'var(--text-muted)' }}>
                          {new Date(f.registered_at).toLocaleString('id-ID')}
                        </p>
                      )}
                    </div>
                    {deleteTarget === f.nama ? (
                      <div className="flex gap-2 flex-shrink-0">
                        <button
                          onClick={() => handleDelete(f.nama)}
                          disabled={deleteLoading}
                          className="text-xs px-3 py-1.5 rounded-lg font-bold"
                          style={{ background: 'rgba(248,113,113,0.2)', color: '#f87171', border: '1px solid rgba(248,113,113,0.3)' }}>
                          {deleteLoading ? '...' : '✓ Hapus'}
                        </button>
                        <button
                          onClick={() => setDeleteTarget(null)}
                          className="text-xs px-3 py-1.5 rounded-lg"
                          style={{ background: 'rgba(255,255,255,0.05)', color: 'var(--text-muted)' }}>
                          Batal
                        </button>
                      </div>
                    ) : (
                      <button
                        onClick={() => setDeleteTarget(f.nama)}
                        className="text-xs px-3 py-1.5 rounded-lg flex-shrink-0 transition-all"
                        style={{ background: 'rgba(248,113,113,0.08)', color: '#f87171', border: '1px solid rgba(248,113,113,0.15)' }}
                        onMouseEnter={e => (e.currentTarget.style.background = 'rgba(248,113,113,0.2)')}
                        onMouseLeave={e => (e.currentTarget.style.background = 'rgba(248,113,113,0.08)')}>
                        🗑 Hapus
                      </button>
                    )}
                  </div>
                ))}
              </div>
            )}

            {/* Warning */}
            <div className="rounded-xl px-4 py-3 flex items-start gap-2"
              style={{ background: 'rgba(251,146,60,0.08)', border: '1px solid rgba(251,146,60,0.2)' }}>
              <span className="text-sm flex-shrink-0">⚠️</span>
              <p className="text-xs leading-relaxed" style={{ color: 'var(--orange-300)' }}>
                Setelah update engine NCC (dari versi MSE lama), <strong>wajib hapus semua entri dan daftar ulang</strong> agar data kompatibel dengan algoritma baru.
              </p>
            </div>
          </div>

        </div>
      </div>
    </main>
  );
}
