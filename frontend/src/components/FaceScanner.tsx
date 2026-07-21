"use client";

import React, { useRef, useState, useCallback } from 'react';
import Webcam from 'react-webcam';

interface FaceScannerProps {
  onCapture: (imageSrc: string) => void;
  onCancel?: () => void;
}

export default function FaceScanner({ onCapture, onCancel }: FaceScannerProps) {
  const webcamRef = useRef<Webcam>(null);
  const [isScanning, setIsScanning] = useState(true);

  const capture = useCallback(() => {
    const imageSrc = webcamRef.current?.getScreenshot();
    if (imageSrc) {
      setIsScanning(false);
      // Mainkan efek suara shutter jika ada
      onCapture(imageSrc);
    }
  }, [webcamRef, onCapture]);

  return (
    <div className="flex flex-col items-center justify-center w-full max-w-md mx-auto space-y-6">
      {/* Title */}
      <div className="text-center space-y-2">
        <h2 className="text-2xl font-bold text-transparent bg-clip-text bg-gradient-to-r from-blue-400 to-accent-300">
          Pemindai Wajah Eksklusif
        </h2>
        <p className="text-sm text-slate-400">Posisikan wajah Anda dalam bingkai</p>
      </div>

      {/* Camera Frame (Glassmorphism & Neon effect) */}
      <div className={`camera-wrapper w-full aspect-[4/5] relative rounded-3xl overflow-hidden ${isScanning ? 'scanning scan-line' : ''}`}>
        <Webcam
          audio={false}
          ref={webcamRef}
          screenshotFormat="image/jpeg"
          videoConstraints={{ facingMode: "user" }}
          className="absolute inset-0 w-full h-full object-cover"
        />

        {/* Scanner Overlay UI */}
        <div className="absolute inset-0 pointer-events-none z-20">
          {/* 4 Corners brackets */}
          <div className="absolute top-6 left-6 w-10 h-10 border-t-4 border-l-4 border-accent-400 rounded-tl-xl opacity-80" />
          <div className="absolute top-6 right-6 w-10 h-10 border-t-4 border-r-4 border-accent-400 rounded-tr-xl opacity-80" />
          <div className="absolute bottom-6 left-6 w-10 h-10 border-b-4 border-l-4 border-accent-400 rounded-bl-xl opacity-80" />
          <div className="absolute bottom-6 right-6 w-10 h-10 border-b-4 border-r-4 border-accent-400 rounded-br-xl opacity-80" />
        </div>
      </div>

      {/* Actions */}
      <div className="flex gap-4 w-full">
        {onCancel && (
          <button 
            type="button"
            onClick={onCancel}
            className="btn btn-ghost flex-1 py-3"
          >
            Batal
          </button>
        )}
        <button 
          type="button"
          onClick={capture}
          className="btn btn-accent flex-1 py-3"
        >
          <svg className="w-5 h-5 mr-2 inline" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 9a2 2 0 012-2h.93a2 2 0 001.664-.89l.812-1.22A2 2 0 0110.07 4h3.86a2 2 0 011.664.89l.812 1.22A2 2 0 0018.07 7H19a2 2 0 012 2v9a2 2 0 01-2 2H5a2 2 0 01-2-2V9z" />
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 13a3 3 0 11-6 0 3 3 0 016 0z" />
          </svg>
          Ambil Foto
        </button>
      </div>
    </div>
  );
}
