'use client';
import React, { useRef, useState, useCallback, useEffect } from 'react';
import Webcam from 'react-webcam';
import axios from 'axios';
import { motion, AnimatePresence } from 'framer-motion';
import Link from 'next/link';

const API_BASE = 'http://localhost:8000/api/v1';

/* ── Types ───────────────────────────────────────────────── */
type AppStatus = 'idle' | 'processing' | 'success' | 'error';
type ActiveTab = 'register' | 'checkin';
type CheckinMode = null | 'asking' | 'biometric' | 'manual';

const DIVISI_LPMP = [
  'Umum / Tata Usaha',
  'Bidang Pemetaan Mutu Pendidikan (PMP)',
  'Bidang Supervisi Mutu Pendidikan (SMP)',
  'Bidang Fasilitasi Peningkatan Mutu Pendidikan (FPMP)',
  'Lainnya'
];

/* ── Guided Poses ────────────────────────────────────────── */
const POSES = [
  { label: 'HADAP LURUS (DEPAN)', hint: 'Tatap lensa kamera dengan tegak lurus. Tahan posisi Anda.' },
  { label: 'HADAP PUNDAK KIRI', hint: 'Putar perlahan wajah Anda ke arah pundak KIRI.' },
  { label: 'HADAP PUNDAK KANAN', hint: 'Putar perlahan wajah Anda ke arah pundak KANAN.' },
  { label: 'KEDIPKAN MATA', hint: 'Kedipkan mata Anda secara perlahan untuk Liveness Detection. Selesai.' },
];
const CD = 5; // number of successful frames required (real-time loop)

interface VisitEntry {
  id: number;
  nama: string;
  jabatan?: string;
  keperluan: string;
  instansi_asal?: string;
  tujuan_divisi?: string;
  waktu_masuk: string;
  akurasi: string;
  metode?: string;
}

/* ── Helpers ─────────────────────────────────────────────── */
function fmt(iso: string) {
  try {
    return new Date(iso).toLocaleString('id-ID', {
      day: '2-digit', month: 'short', year: 'numeric',
      hour: '2-digit', minute: '2-digit',
    });
  } catch { return iso; }
}

function fmtErr(e: any, fallback: string) {
  const d = e.response?.data?.detail;
  if (typeof d === 'string') return d;
  if (Array.isArray(d)) return d.map((x: any) => x.msg || JSON.stringify(x)).join(', ');
  return e.message || fallback;
}

/* ══════════════════════════════════════════════════════════
   FACE GUIDE SVG — draws guide oval WITHOUT blocking face
══════════════════════════════════════════════════════════ */
function FaceGuide({
  isScanning,
  poseDir,
}: {
  isScanning?: boolean;
  poseDir?: string;
}) {
  const guideColor = isScanning ? '#FFFFFF' : 'rgba(255,255,255,0.75)';
  return (
    <svg
      className="absolute inset-0 w-full h-full"
      viewBox="0 0 640 480"
      preserveAspectRatio="xMidYMid slice"
      style={{ pointerEvents: 'none', zIndex: 15 }}
    >
      <defs>
        {/* Mask: white = visible, black = cutout (face area stays clear) */}
        <mask id="vmask">
          <rect width="640" height="480" fill="white" />
          <ellipse cx="320" cy="210" rx="105" ry="130" fill="black" />
        </mask>
        <filter id="glow">
          <feGaussianBlur stdDeviation="3" result="blur" />
          <feMerge><feMergeNode in="blur" /><feMergeNode in="SourceGraphic" /></feMerge>
        </filter>
      </defs>

      {/* Edge vignette — only outside the oval */}
      <rect width="640" height="480"
        fill="rgba(0,8,30,0.38)"
        mask="url(#vmask)" />

      {/* Face guide oval — dashed when idle, solid when scanning */}
      <ellipse cx="320" cy="210" rx="105" ry="130"
        fill="none"
        stroke={guideColor}
        strokeWidth={isScanning ? 2.5 : 1.8}
        strokeDasharray={isScanning ? 'none' : '10 5'}
        filter="url(#glow)"
        style={{ transition: 'stroke 0.4s' }}
      />

      {/* Corner brackets (4 corners around oval bbox) */}
      {[
        { x: 205, y: 70, h: [0, 18], v: [0, 18] }, // TL
        { x: 435, y: 70, h: [-18, 0], v: [0, 18] }, // TR
        { x: 205, y: 350, h: [0, 18], v: [-18, 0] }, // BL
        { x: 435, y: 350, h: [-18, 0], v: [-18, 0] }, // BR
      ].map((c, i) => (
        <g key={i} stroke={guideColor} strokeWidth="2.5" strokeLinecap="round">
          <line x1={c.x} y1={c.y} x2={c.x + c.h[0]} y2={c.y} />
          <line x1={c.x} y1={c.y} x2={c.x} y2={c.y + c.v[0]} />
        </g>
      ))}

      {/* Direction arrow during guided pose */}
      {poseDir && (
        <text x="320" y="46" textAnchor="middle"
          fill="#38BDF8" fontSize="26" fontWeight="900"
          fontFamily="'Outfit', sans-serif"
          filter="url(#glow)">
          {poseDir}
        </text>
      )}

      {/* Top hint text */}
      {!isScanning && (
        <text x="320" y="28" textAnchor="middle"
          fill="rgba(255,255,255,0.75)" fontSize="12"
          fontFamily="'Outfit', sans-serif" letterSpacing="0.04em"
          fontWeight="600">
          Posisikan wajah dalam panduan
        </text>
      )}

      {/* Premium Geometric Scan Effects */}
      {isScanning && (
        <>
          <g style={{ transformOrigin: '320px 210px', animation: 'spinGeo 12s linear infinite' }}>
            {/* Hexagon 1 */}
            <polygon points="320,70 430,140 430,280 320,350 210,280 210,140"
              fill="none" stroke="rgba(255,255,255,0.4)" strokeWidth="1" strokeDasharray="10 5" filter="url(#glow)" />
          </g>
          <g style={{ transformOrigin: '320px 210px', animation: 'spinGeoReverse 16s linear infinite' }}>
            {/* Outer dotted ring */}
            <circle cx="320" cy="210" r="138" fill="none" stroke="rgba(255, 255, 255, 0.3)" strokeWidth="1.5" strokeDasharray="1 12" strokeLinecap="round" />
          </g>
        </>
      )}
    </svg>
  );
}

/* ══════════════════════════════════════════════════════════
   GUIDED POSE OVERLAY — Modern Executive Glass
══════════════════════════════════════════════════════════ */
function GuidedPosePanel({
  poseStep, countdown, captured,
}: {
  poseStep: number;
  countdown: number;
  captured: number;
}) {
  const pose = POSES[poseStep];
  const isErr = countdown === 99;
  const isOk = countdown === 0;

  const themeColor = isErr ? '#F59E0B' : isOk ? '#10B981' : '#38BDF8';
  const statusLabel = isErr ? `Posisi Perlu Disesuaikan: ${pose.label}` : isOk ? 'Sampel Terrekam!' : pose.label;
  const hintText = isErr ? `Mohon perbaiki posisi. ${pose.hint}` : isOk ? 'Menyimpan data biometrik...' : pose.hint;

  return (
    <div
      style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, display: 'flex', flexDirection: 'column', justifyContent: 'flex-end', zIndex: 20, pointerEvents: 'none' }}
    >
      {/* Bottom Strip: Instruction + Progress */}
      <div style={{
        background: 'linear-gradient(to top, rgba(4, 11, 28, 0.96) 0%, rgba(4, 11, 28, 0.85) 70%, transparent 100%)',
        backdropFilter: 'blur(16px)', WebkitBackdropFilter: 'blur(16px)',
        padding: '14px 18px 12px',
        display: 'flex', flexDirection: 'column', gap: 10,
        borderTop: '1px solid rgba(255, 255, 255, 0.12)'
      }}>

        {/* Row 1: Clear Instruction Text */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <div style={{
            width: 36, height: 36, borderRadius: '10px', flexShrink: 0,
            background: isErr ? 'rgba(245, 158, 11, 0.15)' : isOk ? 'rgba(16, 185, 129, 0.15)' : 'rgba(56, 189, 248, 0.15)',
            border: `1px solid ${themeColor}`,
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            boxShadow: `0 0 16px ${themeColor}40`
          }}>
            <span style={{ color: themeColor, fontSize: 16, fontWeight: 800 }}>
              {isErr ? '⚠️' : isOk ? '✓' : '👤'}
            </span>
          </div>

          <div style={{ flex: 1 }}>
            <h2 style={{
              fontSize: 13, fontWeight: 800, textTransform: 'uppercase', margin: 0, letterSpacing: '0.04em',
              color: '#FFFFFF',
              fontFamily: "'Outfit', sans-serif"
            }}>
              {statusLabel}
            </h2>
            <p style={{
              fontSize: 11, color: 'rgba(255, 255, 255, 0.8)', margin: 0, marginTop: 2, fontWeight: 500, letterSpacing: '0.01em',
              fontFamily: "'Outfit', sans-serif"
            }}>
              {hintText}
            </p>
          </div>

          {/* Action Ring Countdown */}
          <div style={{ position: 'relative', width: 38, height: 38, flexShrink: 0 }}>
            <svg width="38" height="38" viewBox="0 0 40 40" style={{ transform: 'rotate(-90deg)' }}>
              <circle cx="20" cy="20" r="16" fill="none" stroke="rgba(255,255,255,0.12)" strokeWidth="3" />
              <circle cx="20" cy="20" r="16" fill="none"
                stroke={themeColor}
                strokeWidth="3" strokeLinecap="round"
                strokeDasharray={`${2 * Math.PI * 16}`}
                strokeDashoffset={isErr || isOk ? 0 : `${2 * Math.PI * 16 * (1 - countdown / CD)}`}
                style={{ transition: 'stroke-dashoffset 0.2s linear, stroke 0.3s' }}
              />
            </svg>
            <span style={{
              position: 'absolute', inset: 0,
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              fontFamily: "'JetBrains Mono', monospace", fontWeight: 800, fontSize: 13,
              color: themeColor,
            }}>
              {isErr ? '!' : isOk ? '✓' : countdown}
            </span>
          </div>
        </div>

        {/* Row 2: Progress Steps Bar */}
        <div>
          <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}>
            <span style={{ fontSize: 9, color: 'rgba(255, 255, 255, 0.65)', fontWeight: 700, letterSpacing: '0.05em' }}>
              PROSES REGISTRASI BIOMETRIK
            </span>
            <span style={{ fontSize: 9, color: themeColor, fontWeight: 800 }}>
              {captured} / {POSES.length} SAMPEL TERREKAM
            </span>
          </div>
          <div style={{ display: 'flex', gap: 6 }}>
            {POSES.map((_, i) => (
              <div key={i} style={{
                height: 4, flex: 1, borderRadius: 99,
                background: i < captured ? '#10B981' : i === poseStep ? '#38BDF8' : 'rgba(255,255,255,0.15)',
                boxShadow: i === poseStep ? '0 0 12px rgba(56, 189, 248, 0.6)' : 'none',
                transition: 'all 0.3s cubic-bezier(0.16, 1, 0.3, 1)'
              }} />
            ))}
          </div>
        </div>

      </div>
    </div>
  );
}

/* ══════════════════════════════════════════════════════════
   CAMERA CARD
══════════════════════════════════════════════════════════ */
function CameraCard({
  webcamRef, isProcessing, isScanning,
  guidedActive, poseStep, countdown, capturedCount, poseDir, scanWarning
}: {
  webcamRef: React.RefObject<Webcam>;
  isProcessing: boolean;
  isScanning: boolean;
  guidedActive?: boolean;
  poseStep?: number;
  countdown?: number;
  capturedCount?: number;
  poseDir?: string;
  scanWarning?: string;
}) {
  return (
    <div className={`camera-wrapper ${isScanning ? 'scanning' : ''}`}
      style={{ height: '100%', minHeight: 460, display: 'flex', flexDirection: 'column' }}>

      <Webcam
        audio={false}
        mirrored={true}
        ref={webcamRef}
        screenshotFormat="image/jpeg"
        videoConstraints={{ width: 640, height: 480, facingMode: 'user' }}
        style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
      />

      {/* Face guide SVG — always shown, never covers face */}
      <FaceGuide
        isScanning={isScanning}
        poseDir={guidedActive ? poseDir : undefined}
      />

      {/* Sci-Fi Scan Grid Animation */}
      {isScanning && <div className="absolute inset-0 scan-grid" style={{ zIndex: 20 }} />}

      {/* Scan line animation */}
      {isScanning && <div className="absolute inset-0 scan-line" style={{ zIndex: 25 }} />}

      {/* Real-time Scanning Progress Bar */}
      {isScanning && !guidedActive && (
        <div style={{
          position: 'absolute', bottom: 12, left: '50%', transform: 'translateX(-50%)',
          width: '85%', zIndex: 30, display: 'flex', flexDirection: 'column', gap: 8,
          background: 'rgba(4, 15, 36, 0.85)', padding: '12px 20px', borderRadius: 12,
          border: '1px solid rgba(56, 189, 248, 0.5)', backdropFilter: 'blur(10px)',
          boxShadow: '0 8px 32px rgba(0, 0, 0, 0.7), inset 0 0 20px rgba(56,189,248,0.15)'
        }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ fontSize: 11, fontWeight: 700, color: '#38BDF8', letterSpacing: '0.15em', fontFamily: 'monospace', display: 'flex', alignItems: 'center', gap: '8px' }}>
              <span className="anim-blink">█</span> MENGANALISIS GEOMETRI WAJAH...
            </span>
            <span style={{ fontSize: 14, fontWeight: 800, color: '#fff', fontFamily: 'monospace' }}>
              {Math.round(((capturedCount || 0) / 5) * 100)}%
            </span>
          </div>
          <div style={{ width: '100%', height: 4, background: 'rgba(255,255,255,0.1)', borderRadius: 2, overflow: 'hidden' }}>
            <div style={{
              width: `${((capturedCount || 0) / 5) * 100}%`,
              height: '100%',
              background: 'linear-gradient(90deg, #0EA5E9, #38BDF8, #E0F2FE)',
              transition: 'width 0.4s cubic-bezier(0.4, 0, 0.2, 1)',
              boxShadow: '0 0 10px rgba(56,189,248,1)'
            }} />
          </div>
        </div>
      )}

      {/* Live Warning / Error Message Overlay — Compact Top Floating Pill */}
      {scanWarning && (
        <div style={{ position: 'absolute', top: 10, left: 0, right: 0, zIndex: 35, display: 'flex', justifyContent: 'center', pointerEvents: 'none' }}>
          <div style={{
            background: 'linear-gradient(135deg, rgba(239, 68, 68, 0.95) 0%, rgba(185, 28, 28, 0.98) 100%)',
            border: '1px solid rgba(254, 202, 202, 0.9)',
            padding: '6px 18px',
            borderRadius: '999px',
            boxShadow: '0 6px 20px rgba(239, 68, 68, 0.5), inset 0 1px 0 rgba(255, 255, 255, 0.4)',
            backdropFilter: 'blur(12px)',
            display: 'flex',
            alignItems: 'center',
            gap: '6px'
          }}>
            <span style={{ fontSize: 13 }}>⚠️</span>
            <span style={{ color: '#ffffff', fontWeight: 800, fontSize: 12, letterSpacing: '0.02em', fontFamily: "'Outfit', sans-serif" }}>{scanWarning}</span>
          </div>
        </div>
      )}

      {/* Sending to server spinner — replaces face area only if NOT guided */}
      {isProcessing && !guidedActive && !isScanning && (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-3"
          style={{ background: 'rgba(0,8,25,0.75)', backdropFilter: 'blur(6px)', zIndex: 40 }}>
          <div style={{
            width: 52, height: 52, borderRadius: '50%',
            border: '3px solid var(--gov-200)',
            borderTopColor: 'transparent',
            animation: 'spin 0.8s linear infinite',
          }} />
          <span style={{ fontFamily: 'monospace', fontSize: 13, color: 'var(--gov-200)' }}>
            Memproses gambar...
          </span>
        </div>
      )}

      {/* Guided pose panel — bottom strip, BELOW the face */}
      {guidedActive && poseStep !== undefined && countdown !== undefined && capturedCount !== undefined && (
        <GuidedPosePanel
          poseStep={poseStep}
          countdown={countdown}
          captured={capturedCount}
        />
      )}


    </div>
  );
}

function CameraOff({ reason }: { reason: 'manual' | 'idle' }) {
  return (
    <div className="panel-strong" style={{
      flex: 1, height: '100%', minHeight: 460,
      display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center',
      position: 'relative', overflow: 'hidden',
      padding: '24px 22px', gap: 24,
      background: 'linear-gradient(180deg, rgba(12, 24, 52, 0.96) 0%, rgba(6, 14, 30, 0.98) 100%)',
      backdropFilter: 'blur(36px) saturate(180%)',
      WebkitBackdropFilter: 'blur(36px) saturate(180%)',
      borderRadius: 24,
      border: '1px solid rgba(255, 255, 255, 0.12)',
      borderTop: '1px solid rgba(255, 255, 255, 0.25)',
      boxShadow: '0 24px 64px rgba(0, 0, 0, 0.75), inset 0 1px 1px rgba(255, 255, 255, 0.15)'
    }}>
      {/* Top Header Icon & Section Title */}
      <div style={{ position: 'relative', zIndex: 1, width: '100%', display: 'flex', flexDirection: 'column', alignItems: 'center', marginBottom: 12 }}>
        {/* Animated Executive Glass Emblem Orb */}
        <div style={{ position: 'relative', width: 68, height: 68, display: 'flex', alignItems: 'center', justifyContent: 'center', marginBottom: 14 }}>
          {/* Soft Glow Laser Stream Ring */}
          <div style={{
            position: 'absolute', inset: 0, borderRadius: '50%',
            background: 'conic-gradient(from 0deg, transparent 0%, transparent 40%, rgba(56,189,248,0.15) 70%, rgba(56,189,248,0.85) 92%, #FFFFFF 98%, transparent 100%)',
            animation: 'spinSlow 5s linear infinite',
            padding: 2,
            filter: 'drop-shadow(0 0 8px rgba(56,189,248,0.7))',
            WebkitMask: 'linear-gradient(#fff 0 0) content-box, linear-gradient(#fff 0 0)',
            WebkitMaskComposite: 'xor',
            maskComposite: 'exclude'
          }} />
          {/* Inner Emblem Glass Orb with 3D Specular Highlight */}
          <motion.div
            animate={{ scale: [1, 1.04, 1] }}
            transition={{ duration: 4, repeat: Infinity, ease: "easeInOut" }}
            style={{
              position: 'relative', zIndex: 1,
              width: 60, height: 60, borderRadius: '50%',
              background: 'linear-gradient(135deg, rgba(255,255,255,0.2) 0%, rgba(10,20,40,0.6) 100%)',
              backdropFilter: 'blur(20px)', WebkitBackdropFilter: 'blur(20px)',
              border: '1.5px solid rgba(255,255,255,0.5)',
              boxShadow: '0 10px 28px rgba(0,0,0,0.6), inset 0 1.5px 3px rgba(255,255,255,0.6)',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              overflow: 'hidden'
            }}
          >
            {/* Top Glass Specular Arc Reflection */}
            <div style={{
              position: 'absolute', top: 0, left: 0, right: 0, height: '48%',
              background: 'linear-gradient(180deg, rgba(255,255,255,0.4) 0%, rgba(255,255,255,0) 100%)',
              borderRadius: '50% 50% 0 0', pointerEvents: 'none'
            }} />
            <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="#38BDF8" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" style={{ filter: 'drop-shadow(0 2px 10px rgba(56,189,248,0.8))', position: 'relative', zIndex: 2 }}>
              <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
              <circle cx="9" cy="7" r="4" />
              <path d="M23 21v-2a4 4 0 0 0-3-3.87" />
              <path d="M16 3.13a4 4 0 0 1 0 7.75" />
            </svg>
          </motion.div>
        </div>

        <div style={{ textAlign: 'center' }}>
          <span style={{
            fontSize: 10.5, fontWeight: 800, color: '#38BDF8', letterSpacing: '0.15em', textTransform: 'uppercase',
            display: 'inline-block', padding: '3px 10px', borderRadius: 999,
            background: 'rgba(56, 189, 248, 0.12)', border: '1px solid rgba(56, 189, 248, 0.3)',
            marginBottom: 8, filter: 'drop-shadow(0 0 8px rgba(56,189,248,0.3))'
          }}>
            PETUNJUK LAYANAN MANDIRI
          </span>
          <h2 style={{
            fontSize: 22, fontWeight: 900,
            background: 'linear-gradient(135deg, #FFFFFF 30%, #BAE6FD 100%)',
            WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent',
            marginBottom: 4, letterSpacing: '-0.01em', filter: 'drop-shadow(0 2px 8px rgba(0,0,0,0.6))'
          }}>
            Panduan Registrasi Tamu
          </h2>
          <p style={{ fontSize: 12, color: 'rgba(255,255,255,0.7)', maxWidth: 360, margin: '0 auto', lineHeight: 1.4 }}>
            Alur 3 langkah praktis registrasi kunjungan di BBPMP Jawa Tengah.
          </p>
        </div>
      </div>

      {/* 3 Step Cards with Timeline Connector */}
      <div style={{ position: 'relative', zIndex: 1, width: '100%', display: 'flex', flexDirection: 'column', gap: 14 }}>
        {/* Timeline Connector Line with Animation */}
        <div style={{
          position: 'absolute', top: 28, bottom: 28, left: 35, width: 2,
          background: 'rgba(255,255,255,0.12)', zIndex: 0, overflow: 'hidden',
          borderRadius: 2
        }}>
          <motion.div
            animate={{ top: ['-50%', '150%'] }}
            transition={{ duration: 2.5, repeat: Infinity, ease: "linear" }}
            style={{
              position: 'absolute',
              left: 0, right: 0, height: '30%',
              background: 'linear-gradient(to bottom, transparent, rgba(56, 189, 248, 0.4), #38BDF8, #fff, #38BDF8, rgba(56, 189, 248, 0.4), transparent)',
              boxShadow: '0 0 12px rgba(56, 189, 248, 1)'
            }}
          />
        </div>

        <AnimatePresence mode="wait">
          {reason === 'manual' ? (
            <motion.div
              key="manual"
              initial={{ opacity: 0, y: -20 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 15 }} transition={{ duration: 0.3 }}
              style={{ display: 'flex', flexDirection: 'column', gap: 14, width: '100%' }}
            >
              {/* Step 1: Cyan */}
              <motion.div
                initial={{ opacity: 0, x: -15 }} animate={{ opacity: 1, x: 0 }} transition={{ duration: 0.4, delay: 0.1, ease: "easeOut" }}
                whileHover={{ y: -2, scale: 1.015, boxShadow: '0 12px 28px rgba(0,0,0,0.5), 0 0 20px rgba(56,189,248,0.3)' }}
                style={{
                  display: 'flex', alignItems: 'center', gap: 16, padding: '14px 18px',
                  background: 'linear-gradient(135deg, rgba(255, 255, 255, 0.08) 0%, rgba(56, 189, 248, 0.08) 50%, rgba(10, 20, 42, 0.45) 100%)',
                  backdropFilter: 'blur(20px) saturate(160%)', WebkitBackdropFilter: 'blur(20px) saturate(160%)',
                  border: '1px solid rgba(56, 189, 248, 0.3)',
                  borderTop: '1.5px solid rgba(255, 255, 255, 0.4)',
                  borderRadius: 18, position: 'relative', zIndex: 1,
                  boxShadow: 'inset 0 1px 1px rgba(255,255,255,0.25), 0 8px 24px rgba(0,0,0,0.4)',
                  transition: 'all 0.25s cubic-bezier(0.16, 1, 0.3, 1)'
                }}
              >
                <div style={{ width: 38, height: 38, borderRadius: '50%', border: '1.5px solid #38BDF8', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#38BDF8', fontWeight: 800, fontSize: 13, background: 'linear-gradient(135deg, rgba(56,189,248,0.25) 0%, rgba(6,12,24,0.85) 100%)', flexShrink: 0, boxShadow: '0 0 14px rgba(56,189,248,0.35), inset 0 1px 0 rgba(255,255,255,0.4)' }}>
                  01
                </div>
                <div style={{ flex: 1 }}>
                  <h4 style={{ fontSize: 14.5, fontWeight: 800, color: '#FFFFFF', marginBottom: 4, letterSpacing: '0.01em', textShadow: '0 2px 4px rgba(0,0,0,0.5)' }}>Isi Data Diri</h4>
                  <p style={{ fontSize: 12, color: 'rgba(255,255,255,0.72)', lineHeight: 1.4, margin: 0 }}>Lengkapi nama, instansi, dan keperluan pada formulir.</p>
                </div>
                <div style={{ color: '#38BDF8', opacity: 0.95, marginLeft: 10, filter: 'drop-shadow(0 0 8px rgba(56,189,248,0.5))' }}>
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" /><polyline points="14 2 14 8 20 8" /><line x1="16" y1="13" x2="8" y2="13" /><line x1="16" y1="17" x2="8" y2="17" /><polyline points="10 9 9 9 8 9" /></svg>
                </div>
              </motion.div>

              {/* Step 2: Amber */}
              <motion.div
                initial={{ opacity: 0, x: -15 }} animate={{ opacity: 1, x: 0 }} transition={{ duration: 0.4, delay: 0.2, ease: "easeOut" }}
                whileHover={{ y: -2, scale: 1.015, boxShadow: '0 12px 28px rgba(0,0,0,0.5), 0 0 20px rgba(245,158,11,0.3)' }}
                style={{
                  display: 'flex', alignItems: 'center', gap: 16, padding: '14px 18px',
                  background: 'linear-gradient(135deg, rgba(255, 255, 255, 0.08) 0%, rgba(245, 158, 11, 0.08) 50%, rgba(10, 20, 42, 0.45) 100%)',
                  backdropFilter: 'blur(20px) saturate(160%)', WebkitBackdropFilter: 'blur(20px) saturate(160%)',
                  border: '1px solid rgba(245, 158, 11, 0.3)',
                  borderTop: '1.5px solid rgba(255, 255, 255, 0.4)',
                  borderRadius: 18, position: 'relative', zIndex: 1,
                  boxShadow: 'inset 0 1px 1px rgba(255,255,255,0.25), 0 8px 24px rgba(0,0,0,0.4)',
                  transition: 'all 0.25s cubic-bezier(0.16, 1, 0.3, 1)'
                }}
              >
                <div style={{ width: 38, height: 38, borderRadius: '50%', border: '1.5px solid #F59E0B', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#F59E0B', fontWeight: 800, fontSize: 13, background: 'linear-gradient(135deg, rgba(245,158,11,0.25) 0%, rgba(6,12,24,0.85) 100%)', flexShrink: 0, boxShadow: '0 0 14px rgba(245,158,11,0.35), inset 0 1px 0 rgba(255,255,255,0.4)' }}>
                  02
                </div>
                <div style={{ flex: 1 }}>
                  <h4 style={{ fontSize: 14.5, fontWeight: 800, color: '#FFFFFF', marginBottom: 4, letterSpacing: '0.01em', textShadow: '0 2px 4px rgba(0,0,0,0.5)' }}>Proses Verifikasi</h4>
                  <p style={{ fontSize: 12, color: 'rgba(255,255,255,0.72)', lineHeight: 1.4, margin: 0 }}>Sistem memverifikasi dan menyimpan data Anda secara aman.</p>
                </div>
                <div style={{ color: '#F59E0B', opacity: 0.95, marginLeft: 10, filter: 'drop-shadow(0 0 8px rgba(245,158,11,0.5))' }}>
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" /></svg>
                </div>
              </motion.div>

              {/* Step 3: Green */}
              <motion.div
                initial={{ opacity: 0, x: -15 }} animate={{ opacity: 1, x: 0 }} transition={{ duration: 0.4, delay: 0.3, ease: "easeOut" }}
                whileHover={{ y: -2, scale: 1.015, boxShadow: '0 12px 28px rgba(0,0,0,0.5), 0 0 20px rgba(16,185,129,0.3)' }}
                style={{
                  display: 'flex', alignItems: 'center', gap: 16, padding: '14px 18px',
                  background: 'linear-gradient(135deg, rgba(255, 255, 255, 0.08) 0%, rgba(16, 185, 129, 0.08) 50%, rgba(10, 20, 42, 0.45) 100%)',
                  backdropFilter: 'blur(20px) saturate(160%)', WebkitBackdropFilter: 'blur(20px) saturate(160%)',
                  border: '1px solid rgba(16, 185, 129, 0.3)',
                  borderTop: '1.5px solid rgba(255, 255, 255, 0.4)',
                  borderRadius: 18, position: 'relative', zIndex: 1,
                  boxShadow: 'inset 0 1px 1px rgba(255,255,255,0.25), 0 8px 24px rgba(0,0,0,0.4)',
                  transition: 'all 0.25s cubic-bezier(0.16, 1, 0.3, 1)'
                }}
              >
                <div style={{ width: 38, height: 38, borderRadius: '50%', border: '1.5px solid #10B981', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#10B981', fontWeight: 800, fontSize: 13, background: 'linear-gradient(135deg, rgba(16,185,129,0.25) 0%, rgba(6,12,24,0.85) 100%)', flexShrink: 0, boxShadow: '0 0 14px rgba(16,185,129,0.35), inset 0 1px 0 rgba(255,255,255,0.4)' }}>
                  03
                </div>
                <div style={{ flex: 1 }}>
                  <h4 style={{ fontSize: 14.5, fontWeight: 800, color: '#FFFFFF', marginBottom: 4, letterSpacing: '0.01em', textShadow: '0 2px 4px rgba(0,0,0,0.5)' }}>Konfirmasi Masuk</h4>
                  <p style={{ fontSize: 12, color: 'rgba(255,255,255,0.72)', lineHeight: 1.4, margin: 0 }}>Setelah berhasil, sistem mengonfirmasi pendaftaran kunjungan Anda.</p>
                </div>
                <div style={{ color: '#10B981', opacity: 0.95, marginLeft: 10, filter: 'drop-shadow(0 0 8px rgba(16,185,129,0.5))' }}>
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" /><polyline points="22 4 12 14.01 9 11.01" /></svg>
                </div>
              </motion.div>
            </motion.div>
          ) : (
            <motion.div
              key="idle"
              initial={{ opacity: 0, y: -20 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 15 }} transition={{ duration: 0.3 }}
              style={{ display: 'flex', flexDirection: 'column', gap: 14, width: '100%' }}
            >
              {/* Step 1: Cyan */}
              <motion.div
                initial={{ opacity: 0, x: -15 }} animate={{ opacity: 1, x: 0 }} transition={{ duration: 0.4, delay: 0.1, ease: "easeOut" }}
                whileHover={{ y: -2, scale: 1.015, boxShadow: '0 12px 28px rgba(0,0,0,0.5), 0 0 20px rgba(56,189,248,0.3)' }}
                style={{
                  display: 'flex', alignItems: 'center', gap: 16, padding: '14px 18px',
                  background: 'linear-gradient(135deg, rgba(255, 255, 255, 0.08) 0%, rgba(56, 189, 248, 0.08) 50%, rgba(10, 20, 42, 0.45) 100%)',
                  backdropFilter: 'blur(20px) saturate(160%)', WebkitBackdropFilter: 'blur(20px) saturate(160%)',
                  border: '1px solid rgba(56, 189, 248, 0.3)',
                  borderTop: '1.5px solid rgba(255, 255, 255, 0.4)',
                  borderRadius: 18, position: 'relative', zIndex: 1,
                  boxShadow: 'inset 0 1px 1px rgba(255,255,255,0.25), 0 8px 24px rgba(0,0,0,0.4)',
                  transition: 'all 0.25s cubic-bezier(0.16, 1, 0.3, 1)'
                }}
              >
                <div style={{ width: 38, height: 38, borderRadius: '50%', border: '1.5px solid #38BDF8', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#38BDF8', fontWeight: 800, fontSize: 13, background: 'linear-gradient(135deg, rgba(56,189,248,0.25) 0%, rgba(6,12,24,0.85) 100%)', flexShrink: 0, boxShadow: '0 0 14px rgba(56,189,248,0.35), inset 0 1px 0 rgba(255,255,255,0.4)' }}>
                  01
                </div>
                <div style={{ flex: 1 }}>
                  <h4 style={{ fontSize: 14.5, fontWeight: 800, color: '#FFFFFF', marginBottom: 4, letterSpacing: '0.01em', textShadow: '0 2px 4px rgba(0,0,0,0.5)' }}>Pilih Metode Layanan</h4>
                  <p style={{ fontSize: 12, color: 'rgba(255,255,255,0.72)', lineHeight: 1.4, margin: 0 }}>Gunakan "Buku Tamu" untuk pendaftaran baru, atau "Scan Wajah" jika pernah mendaftar.</p>
                </div>
                <div style={{ color: '#38BDF8', opacity: 0.95, marginLeft: 10, filter: 'drop-shadow(0 0 8px rgba(56,189,248,0.5))' }}>
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="3" width="18" height="18" rx="2" ry="2" /><line x1="9" y1="3" x2="9" y2="21" /></svg>
                </div>
              </motion.div>

              {/* Step 2: Amber */}
              <motion.div
                initial={{ opacity: 0, x: -15 }} animate={{ opacity: 1, x: 0 }} transition={{ duration: 0.4, delay: 0.2, ease: "easeOut" }}
                whileHover={{ y: -2, scale: 1.015, boxShadow: '0 12px 28px rgba(0,0,0,0.5), 0 0 20px rgba(245,158,11,0.3)' }}
                style={{
                  display: 'flex', alignItems: 'center', gap: 16, padding: '14px 18px',
                  background: 'linear-gradient(135deg, rgba(255, 255, 255, 0.08) 0%, rgba(245, 158, 11, 0.08) 50%, rgba(10, 20, 42, 0.45) 100%)',
                  backdropFilter: 'blur(20px) saturate(160%)', WebkitBackdropFilter: 'blur(20px) saturate(160%)',
                  border: '1px solid rgba(245, 158, 11, 0.3)',
                  borderTop: '1.5px solid rgba(255, 255, 255, 0.4)',
                  borderRadius: 18, position: 'relative', zIndex: 1,
                  boxShadow: 'inset 0 1px 1px rgba(255,255,255,0.25), 0 8px 24px rgba(0,0,0,0.4)',
                  transition: 'all 0.25s cubic-bezier(0.16, 1, 0.3, 1)'
                }}
              >
                <div style={{ width: 38, height: 38, borderRadius: '50%', border: '1.5px solid #F59E0B', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#F59E0B', fontWeight: 800, fontSize: 13, background: 'linear-gradient(135deg, rgba(245,158,11,0.25) 0%, rgba(6,12,24,0.85) 100%)', flexShrink: 0, boxShadow: '0 0 14px rgba(245,158,11,0.35), inset 0 1px 0 rgba(255,255,255,0.4)' }}>
                  02
                </div>
                <div style={{ flex: 1 }}>
                  <h4 style={{ fontSize: 14.5, fontWeight: 800, color: '#FFFFFF', marginBottom: 4, letterSpacing: '0.01em', textShadow: '0 2px 4px rgba(0,0,0,0.5)' }}>Isi Form atau Pindai Wajah</h4>
                  <p style={{ fontSize: 12, color: 'rgba(255,255,255,0.72)', lineHeight: 1.4, margin: 0 }}>Lengkapi form identitas secara cermat atau ikuti instruksi pemindaian biometrik.</p>
                </div>
                <div style={{ color: '#F59E0B', opacity: 0.95, marginLeft: 10, filter: 'drop-shadow(0 0 8px rgba(245,158,11,0.5))' }}>
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7" /><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z" /></svg>
                </div>
              </motion.div>

              {/* Step 3: Green */}
              <motion.div
                initial={{ opacity: 0, x: -15 }} animate={{ opacity: 1, x: 0 }} transition={{ duration: 0.4, delay: 0.3, ease: "easeOut" }}
                whileHover={{ y: -2, scale: 1.015, boxShadow: '0 12px 28px rgba(0,0,0,0.5), 0 0 20px rgba(16,185,129,0.3)' }}
                style={{
                  display: 'flex', alignItems: 'center', gap: 16, padding: '14px 18px',
                  background: 'linear-gradient(135deg, rgba(255, 255, 255, 0.08) 0%, rgba(16, 185, 129, 0.08) 50%, rgba(10, 20, 42, 0.45) 100%)',
                  backdropFilter: 'blur(20px) saturate(160%)', WebkitBackdropFilter: 'blur(20px) saturate(160%)',
                  border: '1px solid rgba(16, 185, 129, 0.3)',
                  borderTop: '1.5px solid rgba(255, 255, 255, 0.4)',
                  borderRadius: 18, position: 'relative', zIndex: 1,
                  boxShadow: 'inset 0 1px 1px rgba(255,255,255,0.25), 0 8px 24px rgba(0,0,0,0.4)',
                  transition: 'all 0.25s cubic-bezier(0.16, 1, 0.3, 1)'
                }}
              >
                <div style={{ width: 38, height: 38, borderRadius: '50%', border: '1.5px solid #10B981', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#10B981', fontWeight: 800, fontSize: 13, background: 'linear-gradient(135deg, rgba(16,185,129,0.25) 0%, rgba(6,12,24,0.85) 100%)', flexShrink: 0, boxShadow: '0 0 14px rgba(16,185,129,0.35), inset 0 1px 0 rgba(255,255,255,0.4)' }}>
                  03
                </div>
                <div style={{ flex: 1 }}>
                  <h4 style={{ fontSize: 14.5, fontWeight: 800, color: '#FFFFFF', marginBottom: 4, letterSpacing: '0.01em', textShadow: '0 2px 4px rgba(0,0,0,0.5)' }}>Konfirmasi Masuk</h4>
                  <p style={{ fontSize: 12, color: 'rgba(255,255,255,0.72)', lineHeight: 1.4, margin: 0 }}>Setelah berhasil, sistem mengonfirmasi pendaftaran kunjungan Anda.</p>
                </div>
                <div style={{ color: '#10B981', opacity: 0.95, marginLeft: 10, filter: 'drop-shadow(0 0 8px rgba(16,185,129,0.5))' }}>
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" /><polyline points="22 4 12 14.01 9 11.01" /></svg>
                </div>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}



/* ══════════════════════════════════════════════════════════
   HEADER
══════════════════════════════════════════════════════════ */
function GovHeader() {
  const [time, setTime] = useState('');
  const [date, setDate] = useState('');
  const [day, setDay] = useState('');
  useEffect(() => {
    const tick = () => {
      const n = new Date();
      setTime(n.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit', second: '2-digit' }).replace(/\./g, ':'));
      setDate(n.toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' }));
      setDay(n.toLocaleDateString('id-ID', { weekday: 'long' }));
    };
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, []);

  return (
    <header className="anim-fade-up" style={{ width: '100%', padding: '4px 20px 0', maxWidth: 1200, margin: '0 auto', zIndex: 50, position: 'relative' }}>
      {/* Outer Executive Glass Card with Glowing Border */}
      <div style={{
        borderRadius: 24,
        padding: '12px 24px',
        position: 'relative',
        overflow: 'hidden',
        background: 'linear-gradient(180deg, rgba(15, 25, 50, 0.88) 0%, rgba(10, 18, 36, 0.95) 100%)',
        backdropFilter: 'blur(24px)',
        WebkitBackdropFilter: 'blur(24px)',
        border: '1.5px solid rgba(56, 189, 248, 0.5)',
        boxShadow: '0 20px 60px rgba(0, 0, 0, 0.7), 0 0 32px rgba(56, 189, 248, 0.3), inset 0 1px 0 rgba(255, 255, 255, 0.35)'
      }}>
        {/* Top Edge Glowing Accent Strip */}
        <div style={{
          position: 'absolute', top: 0, left: 0, right: 0, height: 3,
          background: 'linear-gradient(90deg, #003087 0%, #0EA5E9 35%, #38BDF8 65%, #F59E0B 100%)',
          boxShadow: '0 0 16px rgba(56, 189, 248, 0.8)'
        }} />
        <div style={{ maxWidth: 1180, margin: '0 auto', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>

          {/* Logo + Identity */}
          <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
            {/* Emblem */}
            <div style={{
              width: 72, height: 72, borderRadius: 18, flexShrink: 0,
              background: 'linear-gradient(135deg, rgba(255,255,255,1), rgba(240,249,255,0.95))',
              border: '1.5px solid rgba(255,255,255,0.8)',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              boxShadow: '0 4px 12px rgba(0,0,0,0.4), inset 0 0 10px rgba(56,189,248,0.2)',
              padding: '6px'
            }}>
              <img
                src="https://upload.wikimedia.org/wikipedia/commons/9/9c/Logo_of_Ministry_of_Education_and_Culture_of_Republic_of_Indonesia.svg"
                alt="Logo LPMP"
                style={{ width: '100%', height: '100%', objectFit: 'contain', filter: 'drop-shadow(0 2px 4px rgba(0,0,0,0.15))' }}
              />
            </div>

            {/* Divider */}
            <div style={{ width: 1, height: 40, background: 'linear-gradient(180deg, rgba(255,255,255,0.05), rgba(255,255,255,0.2), rgba(255,255,255,0.05))' }} />

            {/* Text */}
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 2 }}>
                <span style={{
                  fontSize: 11, fontWeight: 800, letterSpacing: '0.15em',
                  color: '#FBBF24',
                  background: 'rgba(245, 158, 11, 0.15)',
                  border: '1px solid rgba(245, 158, 11, 0.4)',
                  padding: '3px 8px', borderRadius: 6,
                  boxShadow: '0 0 10px rgba(245, 158, 11, 0.2)'
                }}>
                  BBPMP JATENG
                </span>
              </div>
              <h1 style={{ fontSize: 24, fontWeight: 900, lineHeight: 1.2, letterSpacing: '-0.01em' }}>
                <span style={{ color: '#3B82F6' }}>Kemen</span>
                <span style={{ color: '#F59E0B' }}>dikdasmen</span>
              </h1>
              <p style={{ fontSize: 14, color: '#FFFFFF', fontWeight: 600, marginTop: 2 }}>
                BBPMP Jawa Tengah
              </p>
              <p style={{ fontSize: 12, color: 'rgba(255, 255, 255, 0.6)', marginTop: 2 }}>
                Buku Tamu Digital
              </p>
            </div>
          </div>

          {/* Middle: Marquee (Luminous Glass Capsule - Standout Background) */}
          <div style={{
            flex: 1, minWidth: 0, margin: '0 16px', height: 56,
            display: 'flex', alignItems: 'center', alignSelf: 'center',
            background: 'linear-gradient(135deg, rgba(30, 58, 138, 0.65) 0%, rgba(15, 30, 65, 0.85) 50%, rgba(14, 116, 144, 0.45) 100%)',
            backdropFilter: 'blur(20px)',
            WebkitBackdropFilter: 'blur(20px)',
            borderRadius: 999,
            border: '1.5px solid rgba(56, 189, 248, 0.45)',
            boxShadow: '0 8px 32px rgba(0, 0, 0, 0.5), inset 0 1px 0 rgba(255, 255, 255, 0.35), 0 0 20px rgba(56, 189, 248, 0.25)',
            padding: '0 24px', overflow: 'hidden'
          }}>
            {/* Marquee Scroller Modern & Bold */}
            <div className="marquee-container" style={{
              width: '100%',
              display: 'flex',
              alignItems: 'center',
              maskImage: 'linear-gradient(90deg, transparent 0%, black 5%, black 95%, transparent 100%)',
              WebkitMaskImage: 'linear-gradient(90deg, transparent 0%, black 5%, black 95%, transparent 100%)'
            }}>
              <span className="marquee-content" style={{
                fontWeight: 700,
                color: '#FFFFFF',
                fontSize: '18px',
                letterSpacing: '0.03em',
                textShadow: '0 2px 10px rgba(0, 0, 0, 0.8), 0 0 16px rgba(255, 255, 255, 0.25)'
              }}>
                Selamat datang di Balai Besar Penjaminan Mutu Pendidikan (BBPMP) Provinsi Jawa Tengah — Silakan melakukan registrasi kunjungan buku tamu.
              </span>
            </div>
          </div>

          {/* Right: Live Clock (Like Official Dashboard with Glow) */}
          <div style={{ textAlign: 'right', flexShrink: 0, minWidth: 140 }} suppressHydrationWarning>
            <p style={{ fontSize: 12, color: '#F59E0B', fontWeight: 800, letterSpacing: '0.15em', textTransform: 'uppercase', marginBottom: 2, textShadow: '0 0 10px rgba(245,158,11,0.4)', minHeight: 18 }}>
              {day}
            </p>
            <p style={{
              fontFamily: "'JetBrains Mono', monospace",
              fontWeight: 800, fontSize: 36,
              color: '#FFFFFF',
              letterSpacing: '0.04em',
              lineHeight: 1,
              textShadow: '0 0 16px rgba(56, 189, 248, 0.6), 0 2px 4px rgba(0,0,0,0.8)'
            }}>
              {time}
            </p>
            <p style={{ fontSize: 13, color: '#F59E0B', marginTop: 6, fontWeight: 700, letterSpacing: '0.05em', textShadow: '0 0 10px rgba(245,158,11,0.3)' }}>{date}</p>
          </div>
        </div>
      </div>
    </header>
  );
}

/* ══════════════════════════════════════════════════════════
   KIOSK GRID SELECT (TOUCH FRIENDLY)
══════════════════════════════════════════════════════════ */
function getIconForOption(opt: string) {
  if (opt.includes('Umum')) return <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M16 20V4a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16" /><rect width="20" height="14" x="2" y="6" rx="2" /></svg>;
  if (opt.includes('Pemetaan')) return <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z" /><circle cx="12" cy="10" r="3" /></svg>;
  if (opt.includes('Supervisi')) return <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" /></svg>;
  if (opt.includes('Fasilitasi')) return <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 9.76l-8.4 8.4a2 2 0 0 1-2.83-2.83l8.4-8.4a6 6 0 0 1 9.76-7.94l-3.77 3.77a1 1 0 0 0 0 1.4z" /></svg>;
  return <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="1" /><circle cx="19" cy="12" r="1" /><circle cx="5" cy="12" r="1" /></svg>;
}

function KioskGlassDropdown({ value, onChange, options, disabled }: { value: string, onChange: (val: string) => void, options: string[], disabled: boolean }) {
  const [isOpen, setIsOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  return (
    <div ref={dropdownRef} style={{ position: 'relative', width: '100%', zIndex: isOpen ? 999 : 10 }}>
      {/* Trigger Button */}
      <button
        type="button"
        disabled={disabled}
        onClick={(e) => {
          e.preventDefault();
          if (!disabled) setIsOpen(!isOpen);
        }}
        style={{
          width: '100%',
          display: 'flex',
          alignItems: 'center',
          justify: 'space-between',
          padding: '10px 14px',
          borderRadius: '14px',
          border: isOpen ? '1.5px solid rgba(255, 255, 255, 0.55)' : '1px solid rgba(255, 255, 255, 0.18)',
          borderTop: isOpen ? '1.5px solid rgba(255, 255, 255, 0.7)' : '1px solid rgba(255, 255, 255, 0.3)',
          background: isOpen
            ? 'rgba(14, 28, 58, 0.85)'
            : 'rgba(8, 16, 36, 0.55)',
          backdropFilter: 'blur(14px)',
          WebkitBackdropFilter: 'blur(14px)',
          boxShadow: isOpen
            ? '0 0 12px rgba(255, 255, 255, 0.15), inset 0 1px 0 rgba(255, 255, 255, 0.3)'
            : 'inset 0 2px 6px rgba(0, 0, 0, 0.4), 0 2px 10px rgba(0, 0, 0, 0.2)',
          cursor: disabled ? 'not-allowed' : 'pointer',
          transition: 'all 0.3s cubic-bezier(0.16, 1, 0.3, 1)',
          gap: '12px'
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px', minWidth: 0, flex: 1 }}>
          {value ? (
            <div style={{
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              width: '32px', height: '32px', borderRadius: '8px', flexShrink: 0,
              background: 'rgba(255, 255, 255, 0.1)',
              color: '#FFFFFF',
              border: '1px solid rgba(255, 255, 255, 0.2)',
            }}>
              {getIconForOption(value)}
            </div>
          ) : (
            <div style={{
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              width: '32px', height: '32px', borderRadius: '8px', flexShrink: 0,
              background: 'rgba(255, 255, 255, 0.04)',
              color: 'rgba(255, 255, 255, 0.4)',
              border: '1px solid rgba(255, 255, 255, 0.08)'
            }}>
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"></path>
              </svg>
            </div>
          )}

          <span style={{
            fontSize: '13px',
            color: value ? '#FFFFFF' : 'rgba(255, 255, 255, 0.45)',
            fontWeight: value ? 600 : 400,
            whiteSpace: 'nowrap',
            overflow: 'hidden',
            textOverflow: 'ellipsis'
          }}>
            {value || '-- Pilih Tujuan Bidang / Divisi --'}
          </span>
        </div>

        <div style={{
          width: '28px', height: '28px', borderRadius: '8px', flexShrink: 0,
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          background: 'rgba(255, 255, 255, 0.06)',
          color: 'rgba(255, 255, 255, 0.7)',
          transition: 'all 0.2s ease'
        }}>
          <svg
            width="16"
            height="16"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeLinejoin="round"
            style={{
              transform: isOpen ? 'rotate(180deg)' : 'rotate(0deg)',
              transition: 'transform 0.2s cubic-bezier(0.16, 1, 0.3, 1)',
            }}
          >
            <polyline points="6 9 12 15 18 9"></polyline>
          </svg>
        </div>
      </button>

      {/* Floating Glass Dropdown Menu */}
      {isOpen && (
        <div style={{
          position: 'absolute',
          top: 'calc(100% + 6px)',
          left: 0,
          right: 0,
          background: 'linear-gradient(180deg, rgba(18, 33, 64, 0.88) 0%, rgba(10, 18, 36, 0.92) 100%)',
          backdropFilter: 'blur(20px)',
          WebkitBackdropFilter: 'blur(20px)',
          border: '1px solid rgba(255, 255, 255, 0.22)',
          borderRadius: '16px',
          boxShadow: '0 16px 40px rgba(0, 0, 0, 0.6), inset 0 1px 0 rgba(255, 255, 255, 0.15)',
          overflow: 'hidden',
          zIndex: 99999,
          padding: '6px'
        }}>
          <div
            className="custom-glass-scroll"
            style={{
              maxHeight: '250px',
              overflowY: 'auto',
              display: 'flex',
              flexDirection: 'column',
              gap: '4px',
              paddingRight: '4px'
            }}
          >
            {options.map((opt, i) => {
              const isSelected = value === opt;
              return (
                <div
                  key={i}
                  onClick={() => {
                    onChange(opt);
                    setIsOpen(false);
                  }}
                  style={{
                    padding: '10px 12px',
                    borderRadius: '10px',
                    cursor: 'pointer',
                    transition: 'all 0.15s ease',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '12px',
                    background: isSelected
                      ? 'rgba(255, 255, 255, 0.16)'
                      : 'transparent',
                    border: isSelected ? '1px solid rgba(255, 255, 255, 0.4)' : '1px solid transparent',
                    boxShadow: isSelected ? '0 4px 14px rgba(255, 255, 255, 0.15)' : 'none'
                  }}
                  onMouseEnter={(e) => {
                    if (!isSelected) {
                      e.currentTarget.style.background = 'rgba(255, 255, 255, 0.08)';
                      e.currentTarget.style.borderColor = 'rgba(255, 255, 255, 0.2)';
                    }
                  }}
                  onMouseLeave={(e) => {
                    if (!isSelected) {
                      e.currentTarget.style.background = 'transparent';
                      e.currentTarget.style.borderColor = 'transparent';
                    }
                  }}
                >
                  {/* Icon Box */}
                  <div style={{
                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                    width: '32px', height: '32px', borderRadius: '8px', flexShrink: 0,
                    background: isSelected ? 'rgba(255, 255, 255, 0.25)' : 'rgba(255, 255, 255, 0.05)',
                    color: isSelected ? '#FFFFFF' : '#94A3B8',
                    border: isSelected ? '1px solid rgba(255, 255, 255, 0.5)' : '1px solid rgba(255, 255, 255, 0.08)',
                    boxShadow: isSelected ? '0 0 10px rgba(255, 255, 255, 0.3)' : 'none'
                  }}>
                    {getIconForOption(opt)}
                  </div>

                  {/* Option Text */}
                  <span style={{
                    flex: 1,
                    fontSize: '13px',
                    fontWeight: isSelected ? 700 : 500,
                    color: isSelected ? '#FFFFFF' : '#E2E8F0',
                    lineHeight: 1.3
                  }}>
                    {opt}
                  </span>

                  {/* Selected Check Indicator */}
                  {isSelected && (
                    <div style={{
                      width: '20px', height: '20px', borderRadius: '50%', flexShrink: 0,
                      background: '#FFFFFF',
                      display: 'flex', alignItems: 'center', justifyContent: 'center',
                      boxShadow: '0 0 10px rgba(255, 255, 255, 0.6)',
                      color: '#0F172A'
                    }}>
                      <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round">
                        <polyline points="20 6 9 17 4 12"></polyline>
                      </svg>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}


/* ══════════════════════════════════════════════════════════
   STATUS BADGE
══════════════════════════════════════════════════════════ */
function StatusBadge({ status, message, onClose }: { status: AppStatus; message: string; onClose?: () => void }) {
  if (status === 'idle' || !message || message.includes('Sistem siap')) return null;

  const isError = status === 'error';
  const isProcessing = status === 'processing';

  return (
    <AnimatePresence>
      <div style={{
        position: 'fixed',
        top: 24,
        left: 0,
        right: 0,
        zIndex: 999999,
        display: 'flex',
        justifyContent: 'center',
        pointerEvents: 'none',
        padding: '0 16px'
      }}>
        <motion.div
          initial={{ opacity: 0, y: -30, scale: 0.95 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: -20, scale: 0.95 }}
          transition={{ type: 'spring', stiffness: 450, damping: 28 }}
          style={{
            pointerEvents: 'auto',
            maxWidth: 460,
            width: '100%',
            padding: '14px 20px',
            borderRadius: 16,
            background: isError
              ? 'linear-gradient(135deg, rgba(88, 28, 28, 0.88) 0%, rgba(12, 18, 36, 0.94) 100%)'
              : isProcessing
                ? 'linear-gradient(135deg, rgba(14, 116, 144, 0.88) 0%, rgba(12, 18, 36, 0.94) 100%)'
                : 'linear-gradient(135deg, rgba(20, 83, 45, 0.88) 0%, rgba(12, 18, 36, 0.94) 100%)',
            backdropFilter: 'blur(40px) saturate(200%)',
            WebkitBackdropFilter: 'blur(40px) saturate(200%)',
            border: isError
              ? '1px solid rgba(248, 113, 113, 0.4)'
              : isProcessing
                ? '1px solid rgba(56, 189, 248, 0.4)'
                : '1px solid rgba(74, 222, 128, 0.4)',
            borderTop: isError
              ? '1px solid rgba(248, 113, 113, 0.65)'
              : isProcessing
                ? '1px solid rgba(56, 189, 248, 0.65)'
                : '1px solid rgba(74, 222, 128, 0.65)',
            boxShadow: isError
              ? '0 12px 36px rgba(0, 0, 0, 0.6), inset 0 1px 1px rgba(255, 255, 255, 0.3), 0 0 16px rgba(239, 68, 68, 0.2)'
              : isProcessing
                ? '0 12px 36px rgba(0, 0, 0, 0.6), inset 0 1px 1px rgba(255, 255, 255, 0.3), 0 0 16px rgba(56, 189, 248, 0.2)'
                : '0 12px 36px rgba(0, 0, 0, 0.6), inset 0 1px 1px rgba(255, 255, 255, 0.3), 0 0 16px rgba(74, 222, 128, 0.2)',
            display: 'flex',
            alignItems: 'center',
            gap: 14
          }}
        >
          <div style={{
            width: 36, height: 36, borderRadius: 10, flexShrink: 0,
            background: isError
              ? 'linear-gradient(135deg, rgba(239, 68, 68, 0.3) 0%, rgba(185, 28, 28, 0.15) 100%)'
              : isProcessing
                ? 'linear-gradient(135deg, rgba(56, 189, 248, 0.3) 0%, rgba(3, 105, 161, 0.15) 100%)'
                : 'linear-gradient(135deg, rgba(74, 222, 128, 0.3) 0%, rgba(21, 128, 61, 0.15) 100%)',
            border: isError ? '1px solid rgba(248, 113, 113, 0.45)' : isProcessing ? '1px solid rgba(56, 189, 248, 0.45)' : '1px solid rgba(74, 222, 128, 0.45)',
            boxShadow: 'inset 0 1px 0 rgba(255, 255, 255, 0.25)',
            display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 18
          }}>
            {isError ? '⚠️' : isProcessing ? '⚡' : '✅'}
          </div>

          <div style={{ flex: 1, color: '#FFFFFF', fontSize: '0.88rem', fontWeight: 600, lineHeight: 1.4, textShadow: '0 1px 2px rgba(0,0,0,0.5)' }}>
            {message}
          </div>

          {onClose && (
            <button
              onClick={onClose}
              style={{
                background: 'rgba(255, 255, 255, 0.1)', border: '1px solid rgba(255, 255, 255, 0.25)',
                borderRadius: '50%', width: 26, height: 26, color: '#FFFFFF',
                cursor: 'pointer', fontSize: 12, fontWeight: 700, display: 'flex', alignItems: 'center', justifyContent: 'center',
                boxShadow: 'inset 0 1px 0 rgba(255, 255, 255, 0.2)'
              }}
            >
              ✕
            </button>
          )}
        </motion.div>
      </div>
    </AnimatePresence>
  );
}

/* ══════════════════════════════════════════════════════════
   CAMERA PERMISSION MODAL
══════════════════════════════════════════════════════════ */
function PermissionModal({ onAllow, onDeny }: { onAllow: () => void; onDeny: () => void }) {
  return (
    <div style={{
      position: 'fixed', inset: 0, zIndex: 999,
      background: 'rgba(0,4,18,0.9)',
      backdropFilter: 'blur(16px)',
      display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16,
    }}>
      <div style={{
        width: '100%', maxWidth: 420,
        background: 'linear-gradient(150deg, rgba(0,24,70,0.98), rgba(0,14,45,0.99))',
        border: '1px solid var(--border-accent)',
        borderRadius: 20,
        padding: 32,
        boxShadow: '0 32px 80px rgba(0,0,0,0.8), 0 0 60px rgba(0,48,135,0.2)',
        animation: 'modalIn 0.35s cubic-bezier(0.34,1.56,0.64,1) both',
        display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 20,
      }}>
        {/* Icon */}
        <div style={{
          width: 80, height: 80, borderRadius: 18, fontSize: 36,
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          background: 'linear-gradient(135deg, rgba(0,48,135,0.4), rgba(56,189,248,0.2))',
          border: '1.5px solid var(--border-accent)',
          boxShadow: '0 8px 24px rgba(0,48,135,0.4)',
          animation: 'float 3s ease-in-out infinite',
        }}>📷</div>

        {/* Text */}
        <div style={{ textAlign: 'center' }}>
          <h2 style={{ fontSize: 20, fontWeight: 900, color: 'var(--text-0)', marginBottom: 8 }}>
            Izin Akses Kamera
          </h2>
          <p style={{ fontSize: 13, color: 'var(--text-1)', lineHeight: 1.6 }}>
            Buku Tamu LPMP Provinsi Jawa Tengah memerlukan akses kamera untuk keperluan registrasi dan pengenalan wajah tamu secara otomatis.
          </p>
        </div>

        {/* Privacy note */}
        <div style={{
          width: '100%', padding: '12px 14px', borderRadius: 10,
          background: 'rgba(0,48,135,0.15)',
          border: '1px solid var(--border-1)',
          fontSize: 12, color: 'var(--gov-300)', lineHeight: 1.5,
        }}>
          <span style={{ display: 'block', marginBottom: 4 }}>🔒 <strong>Kepatuhan UU PDP No. 27/2022:</strong></span>
          Data wajah merupakan Data Pribadi Spesifik. Gambar hanya diproses di server lokal (tanpa pihak ketiga) dan <strong>tidak disimpan permanen</strong>. Menyetujui berarti Anda memberikan persetujuan eksplisit.
        </div>

        {/* Buttons */}
        <div style={{ width: '100%', display: 'flex', flexDirection: 'column', gap: 10 }}>
          <button onClick={onAllow} className="btn btn-gov" style={{ width: '100%', padding: '14px' }}>
            ✅ Izinkan Akses Kamera
          </button>
          <button onClick={onDeny} className="btn btn-ghost" style={{ width: '100%' }}>
            ✋ Tidak, Isi Manual Saja
          </button>
        </div>

        <p style={{ fontSize: 11, color: 'var(--text-3)', textAlign: 'center' }}>
          Tamu yang menolak tetap dapat check-in secara manual
        </p>
      </div>
    </div>
  );
}

{/* ══════════════════════════════════════════════════════════
           GUEST CONSENT MODAL
        ══════════════════════════════════════════════════════════ */}
function ConsentModal({ onAllow, onDeny }: { onAllow: () => void; onDeny: () => void }) {
  return (
    <div style={{
      position: 'fixed', inset: 0, zIndex: 999,
      background: 'rgba(0,4,18,0.9)',
      backdropFilter: 'blur(16px)',
      display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16,
    }}>
      <div style={{
        width: '100%', maxWidth: 420,
        background: 'linear-gradient(150deg, rgba(0,24,70,0.98), rgba(0,14,45,0.99))',
        border: '1px solid var(--border-accent)',
        borderRadius: 20,
        padding: 32,
        boxShadow: '0 32px 80px rgba(0,0,0,0.8), 0 0 60px rgba(0,48,135,0.2)',
        animation: 'modalIn 0.35s cubic-bezier(0.34,1.56,0.64,1) both',
        display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 20,
      }}>
        <div style={{
          width: 80, height: 80, borderRadius: 18, fontSize: 36,
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          background: 'linear-gradient(135deg, rgba(0,48,135,0.4), rgba(56,189,248,0.2))',
          border: '1.5px solid var(--border-accent)',
          boxShadow: '0 8px 24px rgba(0,48,135,0.4)',
          animation: 'float 3s ease-in-out infinite',
        }}>🧑‍💻</div>

        <div style={{ textAlign: 'center' }}>
          <h2 style={{ fontSize: 20, fontWeight: 900, color: 'var(--text-0)', marginBottom: 8 }}>
            Persetujuan Verifikasi Wajah
          </h2>
          <p style={{ fontSize: 13, color: 'var(--text-1)', lineHeight: 1.6 }}>
            Apakah Anda berkenan untuk mendaftarkan wajah? Ini akan sangat mempermudah proses <i>check-in</i> pada kunjungan Anda berikutnya melalui fitur Fast-Track.
          </p>
        </div>

        <div style={{ width: '100%', display: 'flex', flexDirection: 'column', gap: 10 }}>
          <button onClick={onAllow} className="btn btn-gov" style={{ width: '100%', padding: '14px' }}>
            ✅ Ya, Lanjut Verifikasi Wajah
          </button>
          <button onClick={onDeny} className="btn btn-ghost" style={{ width: '100%' }}>
            ✋ Tidak, Langsung Cetak Kunjungan
          </button>
        </div>
      </div>
    </div>
  );
}

/* ══════════════════════════════════════════════════════════
   VISIT LOG
══════════════════════════════════════════════════════════ */
function VisitLog() {
  const [entries, setEntries] = useState<VisitEntry[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(false);

  const fetchLog = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    try {
      const res = await axios.get(`${API_BASE}/log?limit=10`);
      setEntries(res.data.data || []);
      setTotal(res.data.total || 0);
    } catch { setEntries([]); setTotal(0); }
    finally { if (!silent) setLoading(false); }
  }, []);

  useEffect(() => {
    fetchLog();
    const intervalId = setInterval(() => fetchLog(true), 3000); // Real-time polling
    return () => clearInterval(intervalId);
  }, [fetchLog]);

  return (
    <div className="panel-glass anim-a5" style={{
      padding: '24px 28px', marginTop: 0, borderRadius: 24,
      background: 'linear-gradient(145deg, rgba(13, 22, 42, 0.75) 0%, rgba(6, 12, 26, 0.88) 100%)',
      backdropFilter: 'blur(32px)', WebkitBackdropFilter: 'blur(32px)',
      border: '1.5px solid rgba(255, 255, 255, 0.16)',
      boxShadow: '0 20px 50px rgba(0, 0, 0, 0.7), inset 0 1px 0 rgba(255, 255, 255, 0.2)'
    }}>
      {/* Header */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 18 }}>
        <div className="section-label" style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <div style={{
            width: 5, height: 20,
            background: 'linear-gradient(180deg, #F59E0B 0%, #D97706 100%)',
            borderRadius: 3, boxShadow: '0 0 12px rgba(245, 158, 11, 0.8)'
          }} />
          <span style={{ color: '#F1F5F9', fontWeight: 800, fontSize: '0.95rem', letterSpacing: '0.08em', textTransform: 'uppercase' }}>LOG KUNJUNGAN HARI INI</span>
          <span style={{
            fontSize: '0.75rem', background: 'rgba(245, 158, 11, 0.15)', color: '#F59E0B',
            padding: '3px 12px', borderRadius: 99, fontWeight: 700, letterSpacing: 0.5,
            border: '1px solid rgba(245, 158, 11, 0.4)', boxShadow: '0 0 10px rgba(245, 158, 11, 0.15)',
            marginLeft: 8
          }}>
            TOTAL: {total} PENGUNJUNG
          </span>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, background: 'rgba(34, 197, 94, 0.1)', padding: '4px 10px', borderRadius: 99, border: '1px solid rgba(34, 197, 94, 0.3)' }}>
          <span style={{ width: 7, height: 7, borderRadius: '50%', background: '#22C55E', animation: 'pulse 2s infinite', display: 'inline-block', boxShadow: '0 0 8px #22C55E' }} />
          <span style={{ fontSize: '0.7rem', color: '#4ADE80', fontWeight: 700, fontFamily: 'monospace', letterSpacing: 0.8 }}>LIVE SYNC</span>
        </div>
      </div>

      {entries.length === 0 ? (
        <div style={{ textAlign: 'center', padding: '40px 0', color: 'rgba(255,255,255,0.4)', fontSize: '0.9rem' }}>
          Belum ada kunjungan tercatat hari ini.
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12, maxHeight: 380, overflowY: 'auto', padding: '8px 10px' }} className="custom-scroll">
          {entries.map((e, idx) => {
            const isBio = e.metode !== 'manual' && e.akurasi !== 'Manual';

            return (
              <motion.div
                key={e.id ? `${e.id}-${e.waktu_masuk || idx}` : idx}
                whileHover={{ backgroundColor: 'rgba(255, 255, 255, 0.08)', borderColor: 'rgba(255, 255, 255, 0.3)' }}
                transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
                style={{
                  position: 'relative',
                  display: 'flex',
                  alignItems: 'center',
                  gap: 14,
                  padding: '12px 18px',
                  borderRadius: 14,
                  background: 'linear-gradient(135deg, rgba(255, 255, 255, 0.05) 0%, rgba(255, 255, 255, 0.02) 100%)',
                  backdropFilter: 'blur(32px)',
                  WebkitBackdropFilter: 'blur(32px)',
                  border: '1px solid rgba(255, 255, 255, 0.14)',
                  boxShadow: '0 8px 32px rgba(0, 0, 0, 0.45), inset 0 1px 0 rgba(255, 255, 255, 0.22)',
                  flexShrink: 0
                }}
              >
                {/* Crystal Hologram Icon Box */}
                <div style={{
                  width: 40, height: 40, borderRadius: 12, flexShrink: 0,
                  background: isBio
                    ? 'linear-gradient(135deg, rgba(14, 165, 233, 0.2) 0%, rgba(2, 132, 199, 0.08) 100%)'
                    : 'linear-gradient(135deg, rgba(245, 158, 11, 0.2) 0%, rgba(217, 119, 6, 0.08) 100%)',
                  border: isBio ? '1px solid rgba(56, 189, 248, 0.4)' : '1px solid rgba(245, 158, 11, 0.4)',
                  boxShadow: isBio
                    ? '0 0 12px rgba(56, 189, 248, 0.2)'
                    : '0 0 12px rgba(245, 158, 11, 0.2)',
                  display: 'flex', alignItems: 'center', justifyContent: 'center'
                }}>
                  {isBio ? (
                    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#38BDF8" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"></path>
                      <path d="m9 12 2 2 4-4"></path>
                    </svg>
                  ) : (
                    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#F59E0B" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M12 20h9"></path>
                      <path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z"></path>
                    </svg>
                  )}
                </div>

                {/* Area Data & Metadata */}
                <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 3 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                    <span style={{ fontWeight: 800, fontSize: '0.95rem', color: '#F8FAFC', letterSpacing: '0.01em' }}>
                      {e.nama}
                    </span>
                    {(e.instansi_asal || e.jabatan) && (
                      <span style={{
                        fontSize: '0.72rem', color: '#38BDF8', fontWeight: 600,
                        background: 'rgba(56, 189, 248, 0.1)', padding: '2px 8px', borderRadius: 6,
                        border: '1px solid rgba(56, 189, 248, 0.2)'
                      }}>
                        🏢 {e.instansi_asal || e.jabatan}
                      </span>
                    )}
                  </div>

                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: '0.8rem', flexWrap: 'wrap' }}>
                    <span style={{ color: '#F59E0B', fontWeight: 500 }}>
                      Keperluan: {e.keperluan || 'Kunjungan LPMP'}
                    </span>
                    {e.tujuan_divisi && (
                      <span style={{ color: 'rgba(255, 255, 255, 0.45)', fontWeight: 400 }}>
                        • {e.tujuan_divisi}
                      </span>
                    )}
                  </div>
                </div>

                {/* Status Badge & Timestamp Align Right */}
                <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 4, flexShrink: 0 }}>
                  <span style={{
                    fontSize: '0.68rem', padding: '3px 10px', borderRadius: 20,
                    fontWeight: 700, letterSpacing: 0.5,
                    background: isBio ? 'rgba(56, 189, 248, 0.15)' : 'rgba(245, 158, 11, 0.15)',
                    color: isBio ? '#38BDF8' : '#F59E0B',
                    border: isBio ? '1px solid rgba(56, 189, 248, 0.35)' : '1px solid rgba(245, 158, 11, 0.35)',
                    display: 'flex', alignItems: 'center', gap: 5
                  }}>
                    <span style={{
                      width: 5, height: 5, borderRadius: '50%',
                      background: isBio ? '#38BDF8' : '#F59E0B',
                      boxShadow: isBio ? '0 0 6px #38BDF8' : '0 0 6px #F59E0B'
                    }} />
                    {isBio ? 'BIOMETRIC' : 'MANUAL'}
                  </span>

                  <span style={{ fontFamily: 'monospace', fontSize: '0.72rem', color: '#94A3B8', fontWeight: 600, display: 'flex', alignItems: 'center', gap: 4 }}>
                    <span>🕒</span> {fmt(e.waktu_masuk)}
                  </span>
                </div>
              </motion.div>
            );
          })}
        </div>
      )}
    </div>
  );
}

/* ══════════════════════════════════════════════════════════
   BOARDING PASS CARD
══════════════════════════════════════════════════════════ */
function BoardingPassCard({ result }: { result: any }) {
  const isBio = result.metode === 'biometrik';
  return (
    <>
      <div id="printable-pass" className="hologram-card anim-a2" style={{ marginBottom: 16 }}>
        {/* Holographic Shimmer Effect */}
        <div className="shimmer-overlay" />

        {/* Top Strip */}
        <div style={{ background: 'linear-gradient(90deg, var(--gov-700), var(--gold-600))', padding: '12px 20px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', position: 'relative', zIndex: 2 }}>
          <span style={{ color: '#fff', fontWeight: 900, fontSize: 11, letterSpacing: 2, textShadow: '0 2px 4px rgba(0,0,0,0.4)' }}>VISITOR PASS</span>
          <span style={{ color: 'rgba(255,255,255,0.9)', fontSize: 10, fontFamily: 'monospace', letterSpacing: 1, fontWeight: 700 }}>LPMP JATENG</span>
        </div>

        {/* Content Area */}
        <div style={{ padding: '24px 20px', display: 'flex', gap: 20, alignItems: 'center', position: 'relative', zIndex: 2 }}>
          {result.foto_url ? (
            <img
              src={result.foto_url}
              alt={result.nama}
              style={{
                width: 76, height: 76, borderRadius: '50%', objectFit: 'cover',
                border: '2.5px solid var(--gold-400)', flexShrink: 0,
                boxShadow: '0 0 20px rgba(245,158,11,0.35)'
              }}
            />
          ) : (
            <div style={{
              width: 76, height: 76, borderRadius: '50%',
              background: 'linear-gradient(135deg, rgba(37,99,235,0.2), rgba(245,158,11,0.2))',
              border: '2px dashed var(--gold-400)',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              fontSize: 32, fontWeight: 900, color: 'var(--gold-300)', flexShrink: 0,
              boxShadow: 'inset 0 0 20px rgba(245,158,11,0.2)'
            }}>
              {result.nama ? result.nama.charAt(0).toUpperCase() : '👤'}
            </div>
          )}
          <div style={{ flex: 1 }}>
            <p style={{ fontSize: 10, color: 'var(--gold-300)', textTransform: 'uppercase', fontWeight: 800, marginBottom: 4, letterSpacing: 1.5 }}>Nama Pengunjung</p>
            <p style={{ fontSize: 22, fontWeight: 900, color: 'var(--text-0)', lineHeight: 1.1, textShadow: '0 2px 8px rgba(0,0,0,0.5)' }}>{result.nama}</p>

            <p style={{ fontSize: 10, color: 'var(--gold-300)', textTransform: 'uppercase', fontWeight: 800, marginTop: 14, marginBottom: 4, letterSpacing: 1.5 }}>Instansi Asal</p>
            <p style={{ fontSize: 14, fontWeight: 600, color: 'var(--text-1)' }}>{result.instansi_asal || result.jabatan || 'Tamu Umum'}</p>
          </div>
        </div>

        {/* Info Tambahan Area */}
        <div style={{ padding: '0 20px 20px', display: 'flex', gap: 16, position: 'relative', zIndex: 2 }}>
          <div style={{ flex: 1, background: 'rgba(0,0,0,0.25)', padding: '12px 16px', borderRadius: 12, border: '1px solid rgba(255,255,255,0.08)' }}>
            <p style={{ fontSize: 9, color: 'var(--text-2)', textTransform: 'uppercase', fontWeight: 700, letterSpacing: 1, marginBottom: 4 }}>Tujuan / Divisi</p>
            <p style={{ fontSize: 13, fontWeight: 700, color: 'var(--accent-200)', lineHeight: 1.3 }}>{result.tujuan_divisi || '-'}</p>
          </div>
          <div style={{ flex: 1, background: 'rgba(0,0,0,0.25)', padding: '12px 16px', borderRadius: 12, border: '1px solid rgba(255,255,255,0.08)' }}>
            <p style={{ fontSize: 9, color: 'var(--text-2)', textTransform: 'uppercase', fontWeight: 700, letterSpacing: 1, marginBottom: 4 }}>Keperluan Kunjungan</p>
            <p style={{ fontSize: 13, fontWeight: 700, color: 'var(--text-0)', lineHeight: 1.3 }}>{result.keperluan || '-'}</p>
          </div>
        </div>

        {/* Validation Info Area */}
        <div style={{
          borderTop: '1px solid rgba(255,255,255,0.08)', padding: '16px 20px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', background: 'rgba(0,0,0,0.25)', position: 'relative', zIndex: 2
        }}>
          <div>
            <p style={{ fontSize: 9, color: 'var(--text-2)', textTransform: 'uppercase', fontWeight: 700, letterSpacing: 1 }}>Waktu Check-in</p>
            <p style={{ fontSize: 13, fontWeight: 800, fontFamily: 'monospace', color: 'var(--text-0)' }}>{result.waktu}</p>
          </div>
          <div style={{ textAlign: 'right' }}>
            <p style={{ fontSize: 9, color: 'var(--text-2)', textTransform: 'uppercase', fontWeight: 700, letterSpacing: 1 }}>Validasi</p>
            <p style={{ fontSize: 12, fontWeight: 800, color: isBio ? 'var(--gold-300)' : 'var(--accent-400)', display: 'flex', alignItems: 'center', gap: 6, justifyContent: 'flex-end', textShadow: '0 0 10px rgba(245,158,11,0.3)' }}>
              {isBio ? '🛡️ BIOMETRIK AI' : '📝 MANUAL ENTRY'}
            </p>
          </div>
        </div>

        {/* Futuristic Barcode / Decorative Strip */}
        <div style={{ height: 32, background: 'repeating-linear-gradient(90deg, var(--gold-600), var(--gold-600) 2px, transparent 2px, transparent 6px, var(--gold-500) 6px, var(--gold-500) 7px, transparent 7px, transparent 12px)', margin: '0 20px 20px', opacity: 0.25, borderRadius: 4, position: 'relative', zIndex: 2 }} />
      </div>
    </>
  );
}

/* ══════════════════════════════════════════════════════════
   MAIN COMPONENT
══════════════════════════════════════════════════════════ */
export default function GuestBookApp() {
  const webcamRef = useRef<Webcam>(null!);
  const cancelProcessRef = useRef(false);

  const [statusMsg, setStatusMsg] = useState('Sistem siap. Pilih tab untuk memulai.');
  const [appStatus, setAppStatus] = useState<AppStatus>('idle');
  const [activeTab, setActiveTab] = useState<ActiveTab>('checkin');
  const [isScanning, setIsScanning] = useState(false);
  const [scanWarning, setScanWarning] = useState<string | undefined>(undefined);
  const [checkinMode, setCheckinMode] = useState<CheckinMode>(null);
  const [lastResult, setLastResult] = useState<{ nama: string; jabatan: string; instansi_asal?: string; akurasi: string; metode?: string; waktu?: string; keperluan?: string; tujuan_divisi?: string } | null>(null);

  // Register
  const [namaReg, setNamaReg] = useState('');
  const [jabatanReg, setJabatanReg] = useState('');

  // Guided registration
  const [guidedActive, setGuidedActive] = useState(false);
  const [poseStep, setPoseStep] = useState(0);
  const [countdown, setCountdown] = useState(CD);
  const [capturedCount, setCapturedCount] = useState(0);

  // Checkin
  const [keperluanInput, setKeperluanInput] = useState('');
  const [instansiInput, setInstansiInput] = useState('');
  const [divisiInput, setDivisiInput] = useState('');
  const [namaManual, setNamaManual] = useState('');
  const [jabatanManual, setJabatanManual] = useState('');

  // Consent Modal state
  const [showConsentPrompt, setShowConsentPrompt] = useState(false);
  const [pendingAction, setPendingAction] = useState<'register' | 'checkin_biometric' | null>(null);

  // Auto-clear notifications
  useEffect(() => {
    if (appStatus === 'error' || statusMsg.includes('wajib') || statusMsg.includes('Gagal')) {
      const timer = setTimeout(() => {
        setStatusMsg('Sistem siap. Pilih tab untuk memulai.');
        setAppStatus('idle');
      }, 3500);
      return () => clearTimeout(timer);
    }
  }, [statusMsg, appStatus]);

  const isProcessing = appStatus === 'processing';

  /* ── Capture frame ────────────────────────────────────── */
  const captureFrame = useCallback((): Blob | null => {
    const src = webcamRef.current?.getScreenshot();
    if (!src) return null;
    const [meta, data] = src.split(',');
    const mime = meta.match(/:(.*?);/)![1];
    const bstr = atob(data);
    let n = bstr.length;
    const u8 = new Uint8Array(n);
    while (n--) u8[n] = bstr.charCodeAt(n);
    return new Blob([u8], { type: mime });
  }, []);

  /* ── Reset checkin ────────────────────────────────────── */
  const resetCheckin = useCallback(() => {
    cancelProcessRef.current = true;
    setCheckinMode(null);
    setKeperluanInput('');
    setInstansiInput('');
    setDivisiInput('');
    setNamaManual('');
    setJabatanManual('');
    setNamaReg('');
    setJabatanReg('');
    setLastResult(null);
    setGuidedActive(false);
    setIsScanning(false);
    setScanWarning(undefined);
    setPoseStep(0);
    setCapturedCount(0);
    setAppStatus('idle');
    setStatusMsg('Sistem siap. Pilih tab untuk memulai.');
  }, []);

  /* ── Guided Register ─────────────────────────────────── */
  const handleGuidedRegister = async (
    overrideNama?: string | any,
    overrideJabatan?: string | any,
    onSuccessCallback?: () => void
  ) => {
    const finalNama = typeof overrideNama === 'string' ? overrideNama : (namaReg || '');
    const finalJabatan = typeof overrideJabatan === 'string' ? overrideJabatan : (jabatanReg || '');

    if (!finalNama.trim()) {
      setStatusMsg('Nama wajib diisi sebelum registrasi biometrik.');
      setAppStatus('error');
      return;
    }
    cancelProcessRef.current = false;
    setAppStatus('processing');
    setGuidedActive(true);
    setPoseStep(0);
    setCapturedCount(0);
    setCountdown(CD);
    setScanWarning(undefined);

    const fd = new FormData();
    fd.append('nama', finalNama.trim());
    fd.append('jabatan', finalJabatan.trim());

    let total = 0;
    try {
      for (let p = 0; p < POSES.length; p++) {
        if (cancelProcessRef.current) break;
        setPoseStep(p);

        // Jeda waktu profesional khusus untuk instruksi Liveness Kedipan
        if (p === POSES.length - 1) {
          await new Promise(r => setTimeout(r, 1500));
        }

        let poseSuccess = false;
        let goodFrames = 0;
        // 12 frames * 150ms = 1.8 detik hold (3 frame khusus kedip = ~450ms, sedikit dipercepat)
        const targetFrames = (p === POSES.length - 1) ? 3 : 12;
        let eyeClosedFrames = 0;

        while (!poseSuccess) {
          if (cancelProcessRef.current) {
            setGuidedActive(false);
            setScanWarning(undefined);
            setAppStatus('idle');
            return;
          }

          let currentC = CD - Math.floor((goodFrames / targetFrames) * CD);
          if (currentC < 1) currentC = 1;
          if (goodFrames === 0) currentC = CD;

          const blob = captureFrame();
          if (!blob) {
            await new Promise(r => setTimeout(r, 200));
            continue;
          }

          const checkFd = new FormData();
          checkFd.append('image', blob);
          checkFd.append('pose_step', p.toString());

          try {
            const checkRes = await axios.post(`${API_BASE}/live-check`, checkFd, { timeout: 1500 });
            if (cancelProcessRef.current) {
              setGuidedActive(false);
              setScanWarning(undefined);
              setAppStatus('idle');
              return;
            }
            if (checkRes.data.face_detected) {
              eyeClosedFrames = 0;
              setScanWarning(undefined);
              goodFrames++;

              if (goodFrames >= targetFrames) {
                setCountdown(0);
                fd.append('images', blob, `pose_${p}.jpg`);
                total++;
                poseSuccess = true;
              } else {
                setCountdown(currentC);
              }
            } else {
              if (checkRes.data.error_msg === 'Mata tertutup. Harap buka mata Anda.') {
                eyeClosedFrames++;
                if (eyeClosedFrames < 5) {
                  // Toleransi kedipan (ignore frame ini, jangan kurangi c)
                  await new Promise(r => setTimeout(r, 150));
                  continue;
                }
              } else {
                eyeClosedFrames = 0;
              }

              // Reset progress jika pengguna gagal mempertahankan pose
              goodFrames = 0;
              setScanWarning(checkRes.data.error_msg || 'Arah wajah belum sesuai.');
              setCountdown(99);
            }
          } catch (err) {
            goodFrames = 0;
          }

          if (!poseSuccess) {
            await new Promise(r => setTimeout(r, 150)); // Fast real-time loop feedback
          }
        }

        setCapturedCount(total);
        setCountdown(0); // Flag success
        await new Promise(r => setTimeout(r, 2000)); // Tahan UI sukses 2.0 detik agar sangat jelas
      }

      if (cancelProcessRef.current) {
        setGuidedActive(false);
        setScanWarning(undefined);
        setAppStatus('idle');
        return;
      }

      setGuidedActive(false);
      setScanWarning(undefined);
      if (total === 0) throw new Error('Gagal membaca kamera. Pastikan izin kamera diberikan.');

      setStatusMsg(`Mengirim ${total} frame ke server AI...`);
      const res = await axios.post(`${API_BASE}/register`, fd, { timeout: 20000 });
      setStatusMsg(res.data.message + (onSuccessCallback ? ' Memproses kunjungan Anda...' : ' Mengalihkan ke halaman Scan...'));
      setAppStatus('success');
      setNamaReg('');
      setJabatanReg('');

      if (onSuccessCallback) {
        onSuccessCallback();
      } else {
        // Auto-return ke halaman utama (scan) setelah 4 detik
        setTimeout(() => {
          setActiveTab('checkin');
          setAppStatus('idle');
        }, 4000);
      }
    } catch (e: any) {
      setGuidedActive(false);
      setStatusMsg(fmtErr(e, 'Gagal terhubung ke server.'));
      setAppStatus('error');
    }
  };

  /* ── Biometric verify ────────────────────────────────── */
  const handleBiometricVerify = async () => {
    cancelProcessRef.current = false;
    setAppStatus('processing');
    setIsScanning(true);
    setCapturedCount(0);
    setLastResult(null);
    setStatusMsg('Memulai Mesin Analisis Biometrik...');

    // Fast initial delay (600ms) untuk transisi animasi UI tanpa membuat user menunggu lama
    await new Promise(r => setTimeout(r, 600));
    setStatusMsg('Memverifikasi data wajah...');
    try {
      const fd = new FormData();
      let captured = 0;
      let attempts = 0;
      let lastCaptureTime = 0;
      let eyeClosedFrames = 0;
      const MAX_ATTEMPTS = 75; // max ~15-20 detik

      while (captured < 5 && attempts < MAX_ATTEMPTS) {
        if (cancelProcessRef.current) {
          setIsScanning(false);
          setScanWarning(undefined);
          setAppStatus('idle');
          return;
        }
        attempts++;
        const blob = captureFrame();
        if (blob) {
          try {
            const checkFd = new FormData();
            checkFd.append('image', blob, 'check.jpg');
            // Cek real-time dengan timeout cepat
            const checkRes = await axios.post(`${API_BASE}/live-check`, checkFd, { timeout: 2000 });

            if (checkRes.data.face_detected) {
              eyeClosedFrames = 0;
              setScanWarning(undefined);

              const now = Date.now();
              // Tangkap frame setiap 300ms (Total ~1.5s untuk 5 frame) agar check-in cepat dan efisien
              if (now - lastCaptureTime > 300) {
                fd.append('images', blob, `frame_${captured}.jpg`);
                captured++;
                setCapturedCount(captured);
                lastCaptureTime = now;
              }
            } else {
              if (checkRes.data.error_msg === 'Mata tertutup. Harap buka mata Anda.') {
                eyeClosedFrames++;
                if (eyeClosedFrames < 5) {
                  // Toleransi kedipan (ignore frame ini)
                  await new Promise(r => setTimeout(r, 200));
                  continue;
                }
              } else {
                eyeClosedFrames = 0;
              }
              setScanWarning(checkRes.data.error_msg || 'Wajah tidak terdeteksi dengan jelas.');
            }
          } catch (e) {
            // Abaikan error koneksi sementara saat live-check
          }
        }
        await new Promise(r => setTimeout(r, 200)); // Jeda super cepat (200ms) untuk efek real-time!
      }

      setScanWarning(undefined);

      if (captured === 0) {
        throw new Error('Gagal menangkap wajah. Pastikan pencahayaan cukup dan wajah terlihat.');
      }
      fd.append('keperluan', keperluanInput.trim());
      fd.append('instansi_asal', instansiInput.trim());
      fd.append('tujuan_divisi', divisiInput);

      const res = await axios.post(`${API_BASE}/verify`, fd, {
        headers: { 'Content-Type': 'multipart/form-data' },
        timeout: 12000,
      });
      const d = res.data.data;
      const t = new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
      setLastResult({
        nama: d.nama,
        jabatan: d.jabatan || '-',
        akurasi: d.akurasi,
        metode: 'biometrik',
        waktu: t,
        keperluan: d.keperluan,
        tujuan_divisi: d.tujuan_divisi,
        instansi_asal: d.instansi_asal
      });
      setStatusMsg(res.data.message);
      setAppStatus('success');
      setKeperluanInput('');
      setInstansiInput('');
      setDivisiInput('');
    } catch (e: any) {
      setStatusMsg(fmtErr(e, 'Waktu habis. Coba lagi.'));
      setAppStatus('error');
    } finally {
      setIsScanning(false);
    }
  };

  /* ── Manual checkin ──────────────────────────────────── */
  const handleManualCheckin = () => {
    if (!namaManual.trim()) {
      setStatusMsg('Nama lengkap wajib diisi.');
      setAppStatus('error');
      return;
    }
    if (!divisiInput || !keperluanInput.trim()) {
      setStatusMsg('Tujuan divisi dan keperluan wajib diisi.');
      setAppStatus('error');
      return;
    }
    // Show consent prompt instead of saving directly
    setShowConsentPrompt(true);
  };

  const handleConsentYes = () => {
    setShowConsentPrompt(false);
    const finalJabatanInstansi = instansiInput.trim() || jabatanManual.trim();
    setNamaReg(namaManual);
    setJabatanReg(finalJabatanInstansi);
    setActiveTab('register');

    // Langsung mulai rekam wajah dengan data nama & instansi/jabatan
    handleGuidedRegister(namaManual, finalJabatanInstansi, () => {
      setActiveTab('manual');
      executeManualSave();
    });
  };

  const executeManualSave = async () => {
    setShowConsentPrompt(false);
    setAppStatus('processing');
    setStatusMsg('Menyimpan data kunjungan...');
    try {
      const fd = new FormData();
      fd.append('nama', namaManual.trim());
      fd.append('jabatan', jabatanManual.trim());
      fd.append('keperluan', keperluanInput.trim());
      fd.append('instansi_asal', instansiInput.trim());
      fd.append('tujuan_divisi', divisiInput);
      const res = await axios.post(`${API_BASE}/checkin-manual`, fd, { timeout: 8000 });
      const d = res.data.data;
      const t = new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
      setLastResult({
        nama: d.nama,
        jabatan: d.jabatan || '-',
        akurasi: 'Manual',
        metode: 'manual',
        waktu: t,
        keperluan: d.keperluan,
        tujuan_divisi: d.tujuan_divisi,
        instansi_asal: d.instansi_asal
      });
      setStatusMsg(res.data.message);
      setAppStatus('success');
      setKeperluanInput('');
      setInstansiInput('');
      setDivisiInput('');
      setNamaManual('');
      setJabatanManual('');
    } catch (e: any) {
      setStatusMsg(fmtErr(e, 'Gagal menyimpan.'));
      setAppStatus('error');
    }
  };

  /* ── Render ──────────────────────────────────────────── */
  const showCamera = activeTab === 'register' || activeTab === 'checkin';
  const currentPoseDir = guidedActive ? POSES[poseStep]?.dir : undefined;

  return (
    <main style={{ minHeight: '100vh', position: 'relative', overflowX: 'hidden' }}>
      {/* Permission modal */}
      {checkinMode === 'asking' && (
        <PermissionModal
          onAllow={() => { setCheckinMode('biometric'); setAppStatus('idle'); setStatusMsg('Kamera aktif. Arahkan wajah ke panduan oval lalu tekan tombol scan.'); }}
          onDeny={() => { setCheckinMode('manual'); setAppStatus('idle'); setStatusMsg('Mode manual aktif. Isi data kunjungan secara manual.'); }}
        />
      )}

      {/* Consent modal */}
      {showConsentPrompt && (
        <ConsentModal
          onAllow={handleConsentYes}
          onDeny={executeManualSave}
        />
      )}

      {/* Government Header */}
      <GovHeader />

      {/* Main content */}
      <div style={{ maxWidth: 1200, margin: '0 auto', padding: '12px 20px 24px' }}>

        {/* Premium Side-by-Side Layout */}
        <div className="premium-layout" style={{ position: 'relative', zIndex: 20 }}>

          {/* ══ LEFT: Camera Panel ══ */}
          <div className="anim-a1" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            {/* Camera or placeholder */}
            {showCamera ? (
              <CameraCard
                webcamRef={webcamRef}
                isProcessing={isProcessing}
                isScanning={isScanning}
                guidedActive={guidedActive}
                poseStep={poseStep}
                countdown={countdown}
                capturedCount={capturedCount}
                poseDir={currentPoseDir}
                scanWarning={scanWarning}
              />
            ) : (
              <CameraOff reason={checkinMode === 'manual' ? 'manual' : 'idle'} />
            )}

          </div>

          {/* ══ RIGHT: Control Panel ══ */}
          <div className="anim-a2" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>

            {/* Tab bar */}
            {/* Premium Glass Segmented Control Tabs */}
            <div style={{
              display: 'flex',
              alignItems: 'center',
              gap: 6,
              padding: '6px',
              borderRadius: '16px',
              background: 'linear-gradient(135deg, rgba(255, 255, 255, 0.08) 0%, rgba(10, 18, 36, 0.65) 100%)',
              backdropFilter: 'blur(24px) saturate(160%)',
              WebkitBackdropFilter: 'blur(24px) saturate(160%)',
              border: '1.5px solid rgba(255, 255, 255, 0.45)',
              borderTop: '1.5px solid rgba(255, 255, 255, 0.75)',
              boxShadow: '0 8px 32px rgba(0, 0, 0, 0.5), inset 0 1px 1px rgba(255, 255, 255, 0.4), 0 0 16px rgba(255, 255, 255, 0.12)'
            }}>
              <motion.button
                whileHover={{ scale: activeTab === 'manual' ? 1 : 1.02, backgroundColor: activeTab === 'manual' ? undefined : 'rgba(255,255,255,0.08)' }}
                whileTap={{ scale: 0.98 }}
                onClick={() => { setActiveTab('manual'); resetCheckin(); }}
                style={{
                  flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8,
                  padding: '12px 16px', borderRadius: 12, fontSize: 13, fontWeight: 700,
                  transition: 'all 0.3s cubic-bezier(0.16, 1, 0.3, 1)', cursor: 'pointer',
                  background: activeTab === 'manual'
                    ? 'linear-gradient(135deg, rgba(245, 158, 11, 0.45) 0%, rgba(180, 83, 9, 0.65) 100%)'
                    : 'rgba(255, 255, 255, 0.04)',
                  borderWidth: '1px',
                  borderStyle: 'solid',
                  borderColor: activeTab === 'manual'
                    ? 'rgba(254, 240, 138, 0.95) rgba(245, 158, 11, 0.8) rgba(245, 158, 11, 0.8) rgba(245, 158, 11, 0.8)'
                    : 'rgba(255, 255, 255, 0.08)',
                  color: activeTab === 'manual' ? '#FFFFFF' : 'rgba(255,255,255,0.7)',
                  boxShadow: activeTab === 'manual'
                    ? '0 8px 24px rgba(245, 158, 11, 0.45), inset 0 1px 0 rgba(255,255,255,0.4)'
                    : 'none'
                }}
              >
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke={activeTab === 'manual' ? '#FBBF24' : 'currentColor'} strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"></path>
                  <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"></path>
                </svg>
                <span>Buku Tamu</span>
              </motion.button>

              {/* Garis Pembatas Vertikal Glass Subtil */}
              <div style={{
                width: '1px',
                height: '24px',
                background: 'linear-gradient(180deg, rgba(255, 255, 255, 0.03) 0%, rgba(255, 255, 255, 0.25) 50%, rgba(255, 255, 255, 0.03) 100%)',
                flexShrink: 0
              }} />

              <motion.button
                whileHover={{ scale: activeTab === 'checkin' ? 1 : 1.02, backgroundColor: activeTab === 'checkin' ? undefined : 'rgba(255,255,255,0.08)' }}
                whileTap={{ scale: 0.98 }}
                onClick={() => { setActiveTab('checkin'); resetCheckin(); }}
                style={{
                  flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8,
                  padding: '12px 16px', borderRadius: 12, fontSize: 13, fontWeight: 700,
                  transition: 'all 0.3s cubic-bezier(0.16, 1, 0.3, 1)', cursor: 'pointer',
                  background: activeTab === 'checkin'
                    ? 'linear-gradient(135deg, rgba(56, 189, 248, 0.25) 0%, rgba(20, 35, 65, 0.85) 100%)'
                    : 'rgba(255, 255, 255, 0.04)',
                  borderWidth: '1px',
                  borderStyle: 'solid',
                  borderColor: activeTab === 'checkin'
                    ? 'rgba(224, 242, 254, 0.95) rgba(56, 189, 248, 0.75) rgba(56, 189, 248, 0.75) rgba(56, 189, 248, 0.75)'
                    : 'rgba(255, 255, 255, 0.08)',
                  color: activeTab === 'checkin' ? '#FFFFFF' : 'rgba(255,255,255,0.7)',
                  boxShadow: activeTab === 'checkin'
                    ? '0 6px 20px rgba(56, 189, 248, 0.35), inset 0 1px 0 rgba(255,255,255,0.3)'
                    : 'none'
                }}
              >
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke={activeTab === 'checkin' ? '#38BDF8' : 'currentColor'} strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"></path>
                  <circle cx="12" cy="13" r="4"></circle>
                </svg>
                <span>Scan Wajah</span>
              </motion.button>
            </div>

            {/* Form card */}
            <div className="panel-strong" style={{ padding: 20, display: 'flex', flexDirection: 'column', gap: 16, position: 'relative', overflow: 'visible' }}>

              {/* ══ TAB MANUAL: BUKU TAMU UMUM (UTAMA) ══ */}
              {activeTab === 'manual' && (
                <>
                  <div className="section-label accent" style={{ marginBottom: 16 }}>
                    <span>Formulir Kunjungan Tamu</span>
                  </div>

                  <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                    <div>
                      <label style={{ display: 'block', fontSize: 12, fontWeight: 500, color: 'var(--text-1)', marginBottom: 6 }}>
                        Nama Lengkap <span style={{ color: 'var(--text-3)' }}>*</span>
                      </label>
                      <input
                        type="text"
                        value={namaManual}
                        onChange={e => setNamaManual(e.target.value)}
                        placeholder="Nama tamu..."
                        disabled={isProcessing}
                        className="gov-input"
                      />
                    </div>
                    <div>
                      <label style={{ display: 'block', fontSize: 12, fontWeight: 500, color: 'var(--text-1)', marginBottom: 6 }}>
                        Instansi Asal
                      </label>
                      <input
                        type="text"
                        value={instansiInput}
                        onChange={e => setInstansiInput(e.target.value)}
                        placeholder="Contoh: SMA Negeri 1, Dinas Pendidikan..."
                        disabled={isProcessing}
                        className="gov-input"
                      />
                    </div>
                    <div>
                      <label style={{ display: 'block', fontSize: 12, fontWeight: 500, color: 'var(--text-1)', marginBottom: 6 }}>
                        Tujuan Bidang / Divisi <span style={{ color: 'var(--text-3)' }}>*</span>
                      </label>
                      <KioskGlassDropdown
                        value={divisiInput}
                        onChange={setDivisiInput}
                        options={DIVISI_LPMP}
                        disabled={isProcessing}
                      />
                    </div>
                    <div>
                      <label style={{ display: 'block', fontSize: 12, fontWeight: 500, color: 'var(--text-1)', marginBottom: 6 }}>
                        Keperluan Kunjungan <span style={{ color: 'var(--text-3)' }}>*</span>
                      </label>
                      <input
                        type="text"
                        value={keperluanInput}
                        onChange={e => setKeperluanInput(e.target.value)}
                        placeholder="Contoh: Rapat koordinasi, Konsultasi PKB..."
                        disabled={isProcessing}
                        className="gov-input"
                      />
                    </div>
                  </div>



                  <button onClick={handleManualCheckin} disabled={isProcessing} className="btn btn-gold" style={{ width: '100%', padding: '14px', marginTop: 8, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8 }}>
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z" />
                      <polyline points="17 21 17 13 7 13 7 21" />
                      <polyline points="7 3 7 8 15 8" />
                    </svg>
                    {isProcessing ? 'Menyimpan...' : 'Simpan Kunjungan'}
                  </button>

                  <StatusBadge status={appStatus} message={statusMsg} onClose={() => setAppStatus('idle')} />
                </>
              )}

              {/* ══ TAB CHECKIN: FAST TRACK BIOMETRIK ══ */}
              {activeTab === 'checkin' && (
                <>
                  <div className="section-label blue" style={{ marginBottom: 16, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span>Verifikasi Wajah (Anggota Terdaftar)</span>
                    {!isProcessing && !lastResult && (
                      <button
                        onClick={() => { setActiveTab('register'); resetCheckin(); }}
                        className="btn-mini-gold"
                        style={{ display: 'flex', alignItems: 'center', gap: 6, padding: '6px 14px', fontSize: 11, letterSpacing: '0.05em', textTransform: 'uppercase', cursor: 'pointer' }}
                      >
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                          <path d="M8 3H5a2 2 0 0 0-2 2v3m18 0V5a2 2 0 0 0-2-2h-3m0 18h3a2 2 0 0 0 2-2v-3M3 16v3a2 2 0 0 0 2 2h3" />
                          <circle cx="12" cy="12" r="3" />
                        </svg>
                        Registrasi Wajah
                      </button>
                    )}
                  </div>

                  <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                    <div style={{
                      padding: '10px 14px', borderRadius: 10, fontSize: 12, lineHeight: 1.5,
                      background: 'rgba(56,189,248,0.05)', border: '1px solid rgba(56,189,248,0.15)',
                      color: 'var(--text-1)', marginBottom: 4, display: 'flex', gap: 10, alignItems: 'flex-start'
                    }}>
                      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="var(--accent-400)" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" style={{ marginTop: 1, flexShrink: 0 }}>
                        <circle cx="12" cy="12" r="10" /><line x1="12" y1="16" x2="12" y2="12" /><line x1="12" y1="8" x2="12.01" y2="8" />
                      </svg>
                      <span>Mode ini khusus bagi Anda yang sudah pernah mendaftarkan wajah. Cukup isi tujuan lalu hadapkan wajah ke kamera.</span>
                    </div>

                    <div>
                      <label style={{ display: 'block', fontSize: 12, fontWeight: 500, color: 'var(--text-1)', marginBottom: 6 }}>
                        Tujuan Bidang / Divisi <span style={{ color: 'var(--text-3)' }}>*</span>
                      </label>
                      <KioskGlassDropdown
                        value={divisiInput}
                        onChange={setDivisiInput}
                        options={DIVISI_LPMP}
                        disabled={isProcessing}
                      />
                    </div>
                    <div>
                      <label style={{ display: 'block', fontSize: 12, fontWeight: 500, color: 'var(--text-1)', marginBottom: 6 }}>
                        Keperluan Kunjungan <span style={{ color: 'var(--text-3)' }}>*</span>
                      </label>
                      <input
                        type="text"
                        value={keperluanInput}
                        onChange={e => setKeperluanInput(e.target.value)}
                        placeholder="Contoh: Rapat koordinasi, Konsultasi PKB..."
                        disabled={isProcessing}
                        className="gov-input"
                      />
                    </div>
                  </div>



                  {!lastResult && (
                    <button
                      onClick={() => {
                        if (!keperluanInput.trim() || !divisiInput) {
                          setStatusMsg('Keperluan dan Bidang Tujuan wajib diisi.');
                          setAppStatus('error');
                          return;
                        }
                        handleBiometricVerify();
                      }}
                      disabled={isProcessing}
                      className="btn btn-accent"
                      style={{ width: '100%', padding: '14px', marginTop: 8 }}
                    >
                      🔬 {isProcessing ? 'Memindai Wajah...' : 'Scan Wajah & Check-in'}
                    </button>
                  )}

                  {appStatus === 'success' && (
                    <button onClick={resetCheckin} className="btn btn-ghost" style={{ width: '100%' }}>
                      ↩ Check-in Tamu Berikutnya
                    </button>
                  )}

                  <StatusBadge status={appStatus} message={statusMsg} onClose={() => setAppStatus('idle')} />
                </>
              )}

              {/* ══ TAB REGISTER: DISEMBUNYIKAN SEBAGAI OPSI ══ */}
              {activeTab === 'register' && (
                <>
                  <div className="section-label accent" style={{ marginBottom: 16, justifyContent: 'space-between' }}>
                    <span>Pendaftaran Wajah Baru</span>
                    <button
                      onClick={() => { setActiveTab('checkin'); resetCheckin(); }}
                      className="btn-mini-red"
                    >
                      <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M18 6L6 18"></path><path d="M6 6l12 12"></path>
                      </svg>
                      BATAL
                    </button>
                  </div>

                  {!isProcessing && (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                      <div>
                        <label style={{ display: 'block', fontSize: 12, fontWeight: 500, color: 'var(--text-1)', marginBottom: 6 }}>
                          Nama Lengkap <span style={{ color: 'var(--text-3)' }}>*</span>
                        </label>
                        <input
                          type="text"
                          value={namaReg}
                          onChange={e => setNamaReg(e.target.value)}
                          placeholder="Masukkan nama tamu..."
                          className="gov-input"
                        />
                      </div>
                      <div>
                        <label style={{ display: 'block', fontSize: 12, fontWeight: 500, color: 'var(--text-1)', marginBottom: 6 }}>
                          Jabatan / Instansi
                        </label>
                        <input
                          type="text"
                          value={jabatanReg}
                          onChange={e => setJabatanReg(e.target.value)}
                          placeholder="Jabatan atau instansi asal..."
                          className="gov-input"
                        />
                      </div>
                    </div>
                  )}

                  {!isProcessing && (
                    <div style={{
                      padding: '12px 16px', borderRadius: 10, fontSize: 11, lineHeight: 1.5,
                      background: 'rgba(56,189,248,0.05)', border: '1px solid rgba(56,189,248,0.15)',
                      color: 'var(--text-1)', display: 'flex', gap: 12, alignItems: 'center', marginTop: 8
                    }}>
                      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="var(--gov-300)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ flexShrink: 0 }}>
                        <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
                      </svg>
                      <div>Pendaftaran wajah memerlukan 4 kali pengambilan gambar dari posisi berbeda untuk akurasi data sistem LPMP.</div>
                    </div>
                  )}

                  <button onClick={() => handleGuidedRegister()} disabled={isProcessing} className="btn btn-accent" style={{ width: '100%', padding: '14px', marginTop: 8, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8 }}>
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                      <rect x="3" y="3" width="18" height="18" rx="2" ry="2" />
                      <circle cx="12" cy="12" r="3" />
                      <path d="M12 2v2M12 20v2M2 12h2M20 12h2" />
                    </svg>
                    {isProcessing ? `Memandu pose ${poseStep + 1}/${POSES.length}...` : 'Mulai Rekam Wajah'}
                  </button>

                  <StatusBadge status={appStatus} message={statusMsg} onClose={() => setAppStatus('idle')} />
                </>
              )}
            </div>
          </div>
        </div>

        {/* Visit Log — full width */}
        <div style={{ marginTop: 12, position: 'relative', zIndex: 1 }}>
          <VisitLog />
        </div>

        {/* Footer */}
        <div style={{ marginTop: 16, textAlign: 'center', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4 }}>
          <div className="gov-divider" style={{ marginBottom: 10, width: '100%' }} />
          <p style={{ fontSize: 11, color: 'var(--text-3)', margin: 0 }}>
            © {new Date().getFullYear()} LPMP Provinsi Jawa Tengah — Sistem Buku Tamu Digital Biometrik v2.1
          </p>
          <p style={{ fontSize: 11, color: 'var(--text-3)', margin: 0 }}>
            Kementerian Pendidikan, Kebudayaan, Riset &amp; Teknologi Republik Indonesia
          </p>
          <div style={{ marginTop: 6 }}>
            <Link
              href="/admin"
              style={{
                fontSize: 11,
                color: 'rgba(255, 255, 255, 0.35)',
                textDecoration: 'none',
                transition: 'all 0.2s ease',
                display: 'inline-flex',
                alignItems: 'center',
                gap: 5
              }}
              onMouseEnter={(e) => (e.currentTarget.style.color = 'rgba(245, 158, 11, 0.85)')}
              onMouseLeave={(e) => (e.currentTarget.style.color = 'rgba(255, 255, 255, 0.35)')}
            >
              <span>🔐</span>
              <span>Akses Dashboard Admin</span>
            </Link>
          </div>
        </div>
      </div>

      {/* ══ GLOBAL EXECUTIVE GLASS SUCCESS MODAL ══ */}
      <AnimatePresence>
        {appStatus === 'success' && lastResult && (
          <div style={{
            position: 'fixed', inset: 0, zIndex: 99999,
            background: 'rgba(2, 6, 23, 0.85)',
            backdropFilter: 'blur(32px) saturate(180%)',
            WebkitBackdropFilter: 'blur(32px) saturate(180%)',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            padding: '16px'
          }}>
            <motion.div
              initial={{ opacity: 0, scale: 0.88, y: 24 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.92, y: 12 }}
              transition={{ type: 'spring', stiffness: 350, damping: 25 }}
              style={{
                maxWidth: 520, width: '100%', maxHeight: '92vh', overflowY: 'auto',
                background: 'linear-gradient(145deg, rgba(15, 25, 55, 0.82) 0%, rgba(10, 18, 38, 0.92) 100%)',
                backdropFilter: 'blur(36px) saturate(200%)',
                WebkitBackdropFilter: 'blur(36px) saturate(200%)',
                borderRadius: 28,
                border: '1.5px solid rgba(255, 255, 255, 0.25)',
                boxShadow: '0 30px 90px rgba(0, 0, 0, 0.9), 0 0 50px rgba(56, 189, 248, 0.35), inset 0 1.5px 2px rgba(255, 255, 255, 0.4)',
                padding: '28px 24px',
                position: 'relative',
                display: 'flex',
                flexDirection: 'column',
                gap: 16
              }}
            >
              {/* Specular Highlight Arc Effect */}
              <div style={{
                position: 'absolute', top: 0, left: 0, right: 0, height: 120,
                background: 'radial-gradient(ellipse at 50% 0%, rgba(255, 255, 255, 0.15) 0%, rgba(255, 255, 255, 0) 70%)',
                pointerEvents: 'none'
              }} />

              {/* Top Accent Strip */}
              <div style={{
                position: 'absolute', top: 0, left: 0, right: 0, height: 4,
                background: 'linear-gradient(90deg, #10B981, #38BDF8, #F59E0B)',
                boxShadow: '0 0 16px rgba(56, 189, 248, 0.8)'
              }} />

              {/* Top Close Icon Button */}
              <button
                onClick={resetCheckin}
                style={{
                  position: 'absolute', top: 18, right: 18,
                  width: 34, height: 34, borderRadius: '50%',
                  background: 'rgba(255, 255, 255, 0.12)',
                  border: '1px solid rgba(255, 255, 255, 0.25)',
                  color: '#FFFFFF', cursor: 'pointer',
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                  fontSize: 14, fontWeight: 700, zIndex: 10,
                  boxShadow: '0 4px 12px rgba(0,0,0,0.3)',
                  transition: 'all 0.2s ease'
                }}
              >
                ✕
              </button>

              <div style={{ textAlign: 'center', position: 'relative', zIndex: 2 }}>
                <motion.div
                  initial={{ scale: 0 }}
                  animate={{ scale: 1 }}
                  transition={{ type: 'spring', stiffness: 300, damping: 18 }}
                  style={{
                    width: 58, height: 58, borderRadius: '50%',
                    background: 'linear-gradient(135deg, rgba(16, 185, 129, 0.3), rgba(16, 185, 129, 0.1))',
                    border: '2.5px solid #10B981', color: '#10B981',
                    display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
                    fontSize: 28, fontWeight: 800, marginBottom: 10,
                    boxShadow: '0 0 32px rgba(16, 185, 129, 0.5), inset 0 0 12px rgba(16, 185, 129, 0.3)'
                  }}
                >
                  ✓
                </motion.div>
                <h2 style={{ fontSize: 23, fontWeight: 900, color: '#FFFFFF', margin: 0, letterSpacing: '0.02em', textShadow: '0 2px 10px rgba(0,0,0,0.6)' }}>
                  Check-in Berhasil!
                </h2>
                <p style={{ fontSize: 13, color: 'rgba(255, 255, 255, 0.8)', marginTop: 4, margin: 0, lineHeight: 1.4 }}>
                  Selamat datang di BBPMP Jawa Tengah. Silakan simpan / cetak pass ini.
                </p>
              </div>

              {/* Visitor Pass Component */}
              <div style={{ position: 'relative', zIndex: 2 }}>
                <BoardingPassCard result={lastResult} />
              </div>

              {/* Action Buttons */}
              <div style={{ display: 'flex', gap: 12, position: 'relative', zIndex: 2, marginTop: 4 }}>
                <button
                  onClick={() => window.print()}
                  className="btn btn-gold"
                  style={{ flex: 1, padding: '14px', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8, fontSize: 13, fontWeight: 800, boxShadow: '0 8px 24px rgba(245, 158, 11, 0.4)' }}
                >
                  🖨️ Cetak VIP Pass
                </button>
                <button
                  onClick={resetCheckin}
                  className="btn btn-accent"
                  style={{
                    flex: 1, padding: '14px', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8,
                    fontSize: 13, fontWeight: 800
                  }}
                >
                  ↩ Tamu Berikutnya
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Utility Styles */}
      <style dangerouslySetInnerHTML={{
        __html: `
        .sm\\:block { display: block !important; }
        @media (max-width: 768px) { .sm\\:block { display: none !important; } }
      `
      }} />
    </main>
  );
}
