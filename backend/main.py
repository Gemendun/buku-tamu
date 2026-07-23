from fastapi import FastAPI, File, UploadFile, Form, HTTPException, Response
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel
import io
import csv
from typing import List, Optional
import numpy as np
import cv2
import pickle
import os
import sys
import math
import gc
from datetime import datetime
import base64
import mediapipe as mp
from mediapipe.tasks import python
from mediapipe.tasks.python import vision

base_options = python.BaseOptions(model_asset_path='face_landmarker.task')
options = vision.FaceLandmarkerOptions(
    base_options=base_options,
    output_face_blendshapes=False,
    output_facial_transformation_matrixes=False,
    num_faces=1)
mp_face_mesh = vision.FaceLandmarker.create_from_options(options)

def _calculate_ear(landmarks, indices):
    """Menghitung Eye Aspect Ratio menggunakan indeks landmark spesifik (rasio piksel 640x480)"""
    p1, p2, p3, p4, p5, p6 = [landmarks[i] for i in indices]
    
    # Hitung jarak Euclidean dengan kompensasi aspect ratio (640x480)
    v1 = math.hypot((p2.x - p6.x) * 640.0, (p2.y - p6.y) * 480.0)
    v2 = math.hypot((p3.x - p5.x) * 640.0, (p3.y - p5.y) * 480.0)
    h = math.hypot((p1.x - p4.x) * 640.0, (p1.y - p4.y) * 480.0)
    
    if h == 0:
        return 0.0
    return (v1 + v2) / (2.0 * h)

def _is_eye_closed(landmarks) -> bool:
    # Indeks mata berdasar Face Mesh mediapipe
    LEFT_EYE = [33, 160, 158, 133, 153, 144]
    RIGHT_EYE = [362, 385, 387, 263, 373, 380]
    
    left_ear = _calculate_ear(landmarks, LEFT_EYE)
    right_ear = _calculate_ear(landmarks, RIGHT_EYE)
    
    # Ambang batas tertutup standar (setelah koreksi rasio, EAR mata tertutup biasanya < 0.18)
    # Diturunkan ke 0.16 agar orang dengan mata sipit atau saat berkedip sekilas tidak mudah terdeteksi tertutup penuh.
    return left_ear < 0.16 or right_ear < 0.16

def _is_face_occluded(landmarks) -> bool:
    # Cek visibilitas landmark kunci jika memungkinkan,
    # namun mediapipe face mesh terkadang terus menebak titik meskipun tertutup.
    # Sebagai pendekatan sederhana, kita pastikan proporsi jarak wajar.
    # Namun karena kesulitan deteksi oklusi sempurna via Face Mesh statis,
    # kita biarkan ini false untuk sekarang (atau implementasi heuristik sederhana)
    # Haar Cascade sudah bagus memfilter oklusi masker.
    return False

app = FastAPI(title="API Buku Tamu LPMP Jawa Tengah")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

UPLOAD_DIR = os.path.join(os.path.dirname(__file__), "uploads")
os.makedirs(UPLOAD_DIR, exist_ok=True)
app.mount("/uploads", StaticFiles(directory=UPLOAD_DIR), name="uploads")

def _save_b64_to_jpeg(b64_str: str, prefix: str = "scan") -> str:
    """Menyimpan data Base64 image sebagai file .jpg fisik agar bisa didownload pihak instansi."""
    if not b64_str or not b64_str.startswith("data:image"):
        return b64_str
    try:
        header, encoded = b64_str.split(",", 1)
        data = base64.b64decode(encoded)
        filename = f"{prefix}_{datetime.now().strftime('%Y%m%d_%H%M%S_%f')}.jpg"
        filepath = os.path.join(UPLOAD_DIR, filename)
        with open(filepath, "wb") as f:
            f.write(data)
        return f"/uploads/{filename}"
    except Exception as e:
        print(f"[SAVE_JPEG] Error saving file: {e}")
        return b64_str

# ══════════════════════════════════════════════════════════════════════
#  PREPROCESSING ENGINE  (harus didefinisikan SEBELUM DB load)
# ══════════════════════════════════════════════════════════════════════
_clahe    = cv2.createCLAHE(clipLimit=2.0, tileGridSize=(8, 8))
FACE_SIZE = (128, 128)

def _preprocess_face(gray_crop: np.ndarray) -> np.ndarray:
    """
    Normalize face crop → float32 [0,1].
    Pipeline: uint8 cast → resize 128×128 → CLAHE → Gaussian blur 3×3 → normalize.
    CLAHE membuat proses robust terhadap perubahan pencahayaan.
    """
    arr = gray_crop
    if arr.dtype != np.uint8:
        arr = np.clip(arr * 255, 0, 255).astype(np.uint8)
    resized   = cv2.resize(arr, FACE_SIZE, interpolation=cv2.INTER_CUBIC)
    equalized = _clahe.apply(resized)
    blurred   = cv2.GaussianBlur(equalized, (3, 3), 0)
    return blurred.astype(np.float32) / 255.0


# ══════════════════════════════════════════════════════════════════════
#  HAAR CASCADE
# ══════════════════════════════════════════════════════════════════════
def _load_cascade():
    xml_name = "haarcascade_frontalface_default.xml"
    try:
        path = os.path.join(cv2.data.haarcascades, xml_name)
        clf  = cv2.CascadeClassifier(path)
        if not clf.empty():
            print(f"[CASCADE] OK via cv2.data: {path}")
            return clf
    except AttributeError:
        pass
    for p in sys.path:
        candidate = os.path.join(p, "cv2", "data", xml_name)
        if os.path.isfile(candidate):
            clf = cv2.CascadeClassifier(candidate)
            if not clf.empty():
                print(f"[CASCADE] OK via sys.path: {candidate}")
                return clf
    if os.path.isfile(xml_name):
        clf = cv2.CascadeClassifier(xml_name)
        if not clf.empty():
            print("[CASCADE] OK via file lokal")
            return clf
    print("[CASCADE] ERROR: Model tidak ditemukan!")
    return None

face_cascade = _load_cascade()


def _detect_and_preprocess(img_bgr: np.ndarray) -> Optional[np.ndarray]:
    """
    Deteksi wajah terbesar di frame → normalize.
    scaleFactor 1.05 lebih sensitif; minNeighbors=6 kurangi false positive.
    """
    if face_cascade is None or face_cascade.empty():
        raise ValueError("Model Haar Cascade tidak tersedia.")
    gray  = cv2.cvtColor(img_bgr, cv2.COLOR_BGR2GRAY)
    faces = face_cascade.detectMultiScale(
        gray,
        scaleFactor=1.05,
        minNeighbors=6,
        minSize=(60, 60),
    )
    if len(faces) == 0:
        return None
    # Ambil wajah dengan area terbesar (hindari false-positive kecil di background)
    x, y, w, h = max(faces, key=lambda r: r[2] * r[3])
    return _preprocess_face(gray[y:y+h, x:x+w])

def _crop_color_face(img_bgr: np.ndarray) -> Optional[str]:
    """Mengambil crop foto profil biometrik HD 100% jernih (800x800, JPEG 100%) tanpa kompresi & burik."""
    if face_cascade is None or face_cascade.empty():
        return None
    gray = cv2.cvtColor(img_bgr, cv2.COLOR_BGR2GRAY)
    faces = face_cascade.detectMultiScale(gray, scaleFactor=1.05, minNeighbors=6, minSize=(60, 60))
    if len(faces) == 0:
        resized_full = cv2.resize(img_bgr, (800, 800), interpolation=cv2.INTER_LANCZOS4)
        _, buf = cv2.imencode('.jpg', resized_full, [int(cv2.IMWRITE_JPEG_QUALITY), 100])
        return f"data:image/jpeg;base64,{base64.b64encode(buf).decode('utf-8')}"
    
    x, y, w, h = max(faces, key=lambda r: r[2] * r[3])
    pad_w = int(w * 0.40)
    pad_h = int(h * 0.40)
    y1 = max(0, y - pad_h)
    y2 = min(img_bgr.shape[0], y + h + pad_h)
    x1 = max(0, x - pad_w)
    x2 = min(img_bgr.shape[1], x + w + pad_w)
    
    crop_color = img_bgr[y1:y2, x1:x2]
    # Upscale resolusi tinggi 800x800 dengan Lanczos4 tanpa filter blur yang merusak detail
    hd_crop = cv2.resize(crop_color, (800, 800), interpolation=cv2.INTER_LANCZOS4)
    
    _, buf = cv2.imencode('.jpg', hd_crop, [int(cv2.IMWRITE_JPEG_QUALITY), 100])
    return f"data:image/jpeg;base64,{base64.b64encode(buf).decode('utf-8')}"

def _crop_half_body_photo(img_bgr: np.ndarray) -> Optional[str]:
    """Mengambil potret setengah badan proporsional berbasis deteksi wajah HD 100% jernih (JPEG 100%)."""
    if img_bgr is None or img_bgr.size == 0:
        return None
    
    img_h, img_w = img_bgr.shape[:2]
    
    if face_cascade is not None and not face_cascade.empty():
        gray = cv2.cvtColor(img_bgr, cv2.COLOR_BGR2GRAY)
        faces = face_cascade.detectMultiScale(gray, scaleFactor=1.05, minNeighbors=5, minSize=(60, 60))
        if len(faces) > 0:
            x, y, w, h = max(faces, key=lambda r: r[2] * r[3])
            
            # Hitung bounding box setengah badan proporsional (kepala, bahu, dada)
            pad_top = int(h * 0.6)
            pad_bottom = int(h * 2.8)
            pad_side = int(w * 1.2)
            
            y1 = max(0, y - pad_top)
            y2 = min(img_h, y + h + pad_bottom)
            x1 = max(0, x - pad_side)
            x2 = min(img_w, x + w + pad_side)
            
            crop_img = img_bgr[y1:y2, x1:x2]
            if crop_img.size > 0:
                ch, cw = crop_img.shape[:2]
                # Menjaga rasio asli (Preserve Aspect Ratio) tanpa membuat wajah terdistorsi/gepeng
                target_height = 1080
                scale = target_height / float(ch)
                target_width = int(cw * scale)
                
                hd_frame = cv2.resize(crop_img, (target_width, target_height), interpolation=cv2.INTER_LANCZOS4)
                _, buf = cv2.imencode('.jpg', hd_frame, [int(cv2.IMWRITE_JPEG_QUALITY), 100])
                return f"data:image/jpeg;base64,{base64.b64encode(buf).decode('utf-8')}"

    # Fallback full frame jika wajah tidak terdeteksi
    if img_w < 1280 or img_h < 960:
        hd_frame = cv2.resize(img_bgr, (1280, 960), interpolation=cv2.INTER_LANCZOS4)
    else:
        hd_frame = img_bgr

    _, buf = cv2.imencode('.jpg', hd_frame, [int(cv2.IMWRITE_JPEG_QUALITY), 100])
    return f"data:image/jpeg;base64,{base64.b64encode(buf).decode('utf-8')}"

def _validate_3d_pose(img_bgr: np.ndarray, target_pose: int) -> bool:
    img_rgb = cv2.cvtColor(img_bgr, cv2.COLOR_BGR2RGB)
    mp_image = mp.Image(image_format=mp.ImageFormat.SRGB, data=img_rgb)
    results = mp_face_mesh.detect(mp_image)
    if not results.face_landmarks:
        return False
    
    landmarks = results.face_landmarks[0]
    nose = landmarks[1]
    left_eye = landmarks[33]
    right_eye = landmarks[263]
    chin = landmarks[152]
    top = landmarks[10]

    e1 = min(left_eye.x, right_eye.x)
    e2 = max(left_eye.x, right_eye.x)
    dist_nose_e1 = max(nose.x - e1, 0.001)
    dist_nose_e2 = max(e2 - nose.x, 0.001)
    ratio_yaw = dist_nose_e1 / dist_nose_e2

    t1 = min(top.y, chin.y)
    t2 = max(top.y, chin.y)
    dist_nose_t1 = max(nose.y - t1, 0.001)
    dist_nose_t2 = max(t2 - nose.y, 0.001)
    ratio_pitch = dist_nose_t1 / dist_nose_t2

    # Log rasio untuk debugging di backend terminal
    print(f"[3D-POSE] Target: {target_pose} | Yaw: {ratio_yaw:.2f} | Pitch: {ratio_pitch:.2f}")

    if target_pose == 0:
        # Pendaftaran tahap pertama (Lurus): 
        # Cukup pastikan ada wajah (sudah dipastikan oleh if not results.multi_face_landmarks: return False di atas)
        # Rasio sangat longgar agar tidak pernah stuck di step 1.
        return True 
    elif target_pose == 1: 
        # Kiri (Yaw ratio mengecil) - Semakin ketat, harus putar kepala lumayan jauh
        return ratio_yaw < 0.70
    elif target_pose == 2:
        # Kanan (Yaw ratio membesar)
        return ratio_yaw > 1.40
    elif target_pose == 3:
        # Atas (Tengadah, dagu menjauh dari hidung, dahi mendekat ke hidung)
        return ratio_pitch < 1.25
    elif target_pose == 4:
        # Bawah (Tunduk, dagu mendekat, dahi menjauh)
        return ratio_pitch > 1.65
    
    return False

# ══════════════════════════════════════════════════════════════════════
#  PERSISTENT DATABASE
# ══════════════════════════════════════════════════════════════════════
FACE_DB_FILE = "biometric_database.pkl"
LOG_DB_FILE  = "visit_log.pkl"


def _migrate_entry(nama: str, data) -> dict:
    """Konversi format DB lama ke format baru {frames, jabatan, registered_at}."""
    if isinstance(data, np.ndarray):
        return {"frames": [_preprocess_face(data)], "jabatan": "", "registered_at": ""}
    if isinstance(data, dict) and "matrix" in data and "frames" not in data:
        return {
            "frames": [_preprocess_face(data["matrix"])],
            "jabatan": data.get("jabatan", ""),
            "registered_at": data.get("registered_at", ""),
        }
    return data  # sudah format baru


try:
    with open(FACE_DB_FILE, "rb") as f:
        face_db: dict = pickle.load(f)
    migrated = 0
    for nama, data in list(face_db.items()):
        new_data = _migrate_entry(nama, data)
        if new_data is not data:
            face_db[nama] = new_data
            migrated += 1
    if migrated:
        with open(FACE_DB_FILE, "wb") as _f:
            pickle.dump(face_db, _f)
        print(f"[DB] Migrasi {migrated} entri ke format baru (multi-frame) selesai.")
    print(f"[DB] {len(face_db)} wajah terdaftar dimuat.")
except (FileNotFoundError, EOFError):
    face_db = {}

try:
    with open(LOG_DB_FILE, "rb") as f:
        visit_log: list = pickle.load(f)
    print(f"[DB] {len(visit_log)} riwayat kunjungan dimuat.")
except (FileNotFoundError, EOFError):
    visit_log = []


def save_face_db():
    with open(FACE_DB_FILE, "wb") as f:
        pickle.dump(face_db, f)

def save_log_db():
    with open(LOG_DB_FILE, "wb") as f:
        pickle.dump(visit_log, f)


# ══════════════════════════════════════════════════════════════════════
#  SIMILARITY ENGINE
# ══════════════════════════════════════════════════════════════════════
def _ncc(a: np.ndarray, b: np.ndarray) -> float:
    """
    Normalized Cross-Correlation antara dua face array.
    Range [-1, 1] — 1.0 = identik, tidak sensitif terhadap brightness offset.
    """
    a_f = a.flatten().astype(np.float64)
    b_f = b.flatten().astype(np.float64)
    a_n = a_f - a_f.mean()
    b_n = b_f - b_f.mean()
    denom = np.linalg.norm(a_n) * np.linalg.norm(b_n)
    if denom < 1e-8:
        return 0.0
    return float(np.dot(a_n, b_n) / denom)


def _person_score(stored_frames: List[np.ndarray], query_frames: List[np.ndarray]) -> float:
    """
    Hitung skor kemiripan antara satu orang (stored_frames) dan
    semua frame query. Return rata-rata dari top-3 kombinasi terbaik.
    """
    all_scores = []
    for sf in stored_frames:
        for qf in query_frames:
            all_scores.append(_ncc(sf, qf))
    if not all_scores:
        return 0.0
    all_scores.sort(reverse=True)
    top_k = all_scores[:min(3, len(all_scores))]
    return float(np.mean(top_k))


# ══════════════════════════════════════════════════════════════════════
#  ENDPOINTS
# ══════════════════════════════════════════════════════════════════════
@app.get("/api/v1/status")
def get_status():
    return {
        "status": "ok",
        "cascade_loaded": face_cascade is not None and not face_cascade.empty(),
        "registered_faces": len(face_db),
        "total_visits": len(visit_log),
    }

@app.post("/api/v1/live-check")
async def live_check(image: UploadFile = File(...), pose_step: Optional[int] = Form(None)):
    """
    Endpoint ringan untuk mengecek secara live apakah wajah ada dan sesuai instruksi pose,
    serta tidak tertutup atau memejamkan mata.
    """
    contents = await image.read()
    nparr = np.frombuffer(contents, np.uint8)
    img = cv2.imdecode(nparr, cv2.IMREAD_COLOR)
    
    if img is None:
        return {"face_detected": False, "error_msg": "Kamera tidak dapat membaca gambar."}

    # Periksa mata tertutup, oklusi, dan arah pose (jika ada) via MediaPipe
    img_rgb = cv2.cvtColor(img, cv2.COLOR_BGR2RGB)
    mp_image = mp.Image(image_format=mp.ImageFormat.SRGB, data=img_rgb)
    results = mp_face_mesh.detect(mp_image)
    
    if not results.face_landmarks:
        return {"face_detected": False, "error_msg": "Wajah tidak terdeteksi di kamera."}
    
    landmarks = results.face_landmarks[0]
    
    if pose_step == 3:
        if not _is_eye_closed(landmarks):
            return {"face_detected": False, "error_msg": "Mata masih terbuka. Harap kedipkan mata Anda."}
        return {"face_detected": True, "error_msg": ""}

    if _is_eye_closed(landmarks):
        return {"face_detected": False, "error_msg": "Mata tertutup. Harap buka mata Anda."}
        
    if _is_face_occluded(landmarks):
        return {"face_detected": False, "error_msg": "Wajah terhalang masker/tangan."}
        
    if pose_step is not None:
        nose = landmarks[1]
        left_eye = landmarks[33]
        right_eye = landmarks[263]
        chin = landmarks[152]
        top = landmarks[10]

        e1 = min(left_eye.x, right_eye.x)
        e2 = max(left_eye.x, right_eye.x)
        dist_nose_e1 = max(nose.x - e1, 0.001)
        dist_nose_e2 = max(e2 - nose.x, 0.001)
        ratio_yaw = dist_nose_e1 / dist_nose_e2

        t1 = min(top.y, chin.y)
        t2 = max(top.y, chin.y)
        dist_nose_t1 = max(nose.y - t1, 0.001)
        dist_nose_t2 = max(t2 - nose.y, 0.001)
        ratio_pitch = dist_nose_t1 / dist_nose_t2

        is_valid = False
        if pose_step == 0:
            is_valid = True
        elif pose_step == 1: 
            is_valid = ratio_yaw < 0.70
        elif pose_step == 2:
            is_valid = ratio_yaw > 1.40
            
        if not is_valid:
            return {"face_detected": False, "error_msg": "Arah wajah belum sesuai panduan."}
        return {"face_detected": True, "error_msg": ""}
        
    try:
        # Pengecekan Haar Cascade (kualitas potret akhir untuk biometric verify biasa)
        face = _detect_and_preprocess(img)
        if face is None:
            return {"face_detected": False, "error_msg": "Posisi wajah kurang simetris ke arah kamera."}
        return {"face_detected": True, "error_msg": ""}
    except ValueError:
        return {"face_detected": False, "error_msg": "Model tidak tersedia."}


@app.post("/api/v1/register")
async def register_face(
    nama: str = Form(...),
    jabatan: Optional[str] = Form(""),
    images: List[UploadFile] = File(...),
):
    """
    Registrasi wajah. Kirim 3–5 frame berbeda.
    Simpan foto muka fokus untuk profil dan foto setengah badan untuk riwayat kunjungan.
    """
    collected: List[np.ndarray] = []
    color_foto_url: str = ""
    half_body_url: str = ""
    for img_file in images:
        contents = await img_file.read()
        nparr    = np.frombuffer(contents, np.uint8)
        img      = cv2.imdecode(nparr, cv2.IMREAD_COLOR)
        if img is None:
            continue
        if not color_foto_url:
            crop_url = _crop_color_face(img)
            if crop_url:
                color_foto_url = crop_url
        if not half_body_url:
            hb_crop = _crop_half_body_photo(img)
            if hb_crop:
                half_body_url = hb_crop
        try:
            face = _detect_and_preprocess(img)
            if face is not None:
                collected.append(face)
        except ValueError:
            pass

    if not collected:
        raise HTTPException(
            status_code=400,
            detail="Wajah tidak terdeteksi. Pastikan pencahayaan cukup dan wajah menghadap langsung ke kamera."
        )

    # 1. Cek Duplikasi Nama
    if nama in face_db:
        raise HTTPException(
            status_code=400,
            detail=f"Nama '{nama}' sudah terdaftar. Harap gunakan nama lengkap yang lebih spesifik."
        )

    # 2. Cek Duplikasi Wajah
    if face_db:
        for existing_name, data in face_db.items():
            score = _person_score(data["frames"], collected)
            if score > 0.50:
                raise HTTPException(
                    status_code=400,
                    detail=f"Wajah ini sudah terdaftar atas nama '{existing_name}'. Silakan langsung menuju tab Scan Wajah."
                )

    foto_file_url = _save_b64_to_jpeg(color_foto_url, prefix=f"profile_{nama.replace(' ', '_')}")
    # Foto setengah badan disimpan langsung sebagai string Base64 (tanpa masuk ke folder /uploads/)
    foto_hb_file_url = half_body_url if half_body_url else color_foto_url

    face_db[nama] = {
        "frames": collected,
        "jabatan": jabatan or "",
        "registered_at": datetime.now().isoformat(),
        "foto_url": foto_file_url,
        "foto_half_body_url": foto_hb_file_url,
    }
    save_face_db()
    return {
        "status": "success",
        "message": f"Wajah '{nama}' terdaftar dengan {len(collected)} frame biometrik.",
    }


@app.post("/api/v1/verify")
async def verify_face(
    keperluan: str = Form(...),
    instansi_asal: Optional[str] = Form(""),
    tujuan_divisi: Optional[str] = Form(""),
    images: List[UploadFile] = File(...),
):
    query_frames: List[np.ndarray] = []
    try:
        if not face_db:
            raise HTTPException(status_code=400, detail="Wajah belum terdaftar. Lakukan registrasi terlebih dahulu.")

        last_b64 = ""
        for img_file in images:
            contents = await img_file.read()
            nparr    = np.frombuffer(contents, np.uint8)
            img      = cv2.imdecode(nparr, cv2.IMREAD_COLOR)
            if img is None:
                continue
            if not last_b64:
                crop_url = _crop_half_body_photo(img)
                if crop_url:
                    last_b64 = crop_url
                else:
                    _, buf = cv2.imencode('.jpg', img, [int(cv2.IMWRITE_JPEG_QUALITY), 85])
                    last_b64 = f"data:image/jpeg;base64,{base64.b64encode(buf).decode('utf-8')}"
            try:
                face = _detect_and_preprocess(img)
                if face is not None:
                    query_frames.append(face)
            except ValueError:
                pass

        if not query_frames:
            raise HTTPException(
                status_code=400,
                detail="Wajah tidak terdeteksi dari kamera. Pastikan pencahayaan memadai dan wajah terlihat jelas."
            )

        results: List[tuple] = []
        for nama, data in face_db.items():
            data = _migrate_entry(nama, data)
            if data is not face_db[nama]:
                face_db[nama] = data
            stored_frames = data.get("frames", [])
            if not stored_frames:
                continue
            score = _person_score(stored_frames, query_frames)
            results.append((score, nama, data))
            print(f"[VERIFY] {nama}: NCC = {score:.4f}")

        if not results:
            raise HTTPException(status_code=500, detail="Tidak ada data wajah valid di database.")

        results.sort(key=lambda x: x[0], reverse=True)
        best_score, best_name, best_data = results[0]
        second_score = results[1][0] if len(results) > 1 else -1.0
        gap          = best_score - second_score

        print(f"[VERIFY] Winner: {best_name} score={best_score:.4f} | 2nd={second_score:.4f} | gap={gap:.4f}")

        NCC_THRESHOLD  = 0.40
        CONFIDENCE_GAP = 0.04

        if best_score < NCC_THRESHOLD:
            raise HTTPException(
                status_code=401,
                detail=f"Identitas tidak dikenali (skor {best_score:.2f}). Pastikan wajah terdaftar dan pencahayaan baik."
            )

        if len(results) > 1 and gap < CONFIDENCE_GAP:
            raise HTTPException(
                status_code=401,
                detail=(
                    f"Identitas tidak dapat dikonfirmasi dengan pasti (ambiguitas: "
                    f"gap={gap:.2f} < {CONFIDENCE_GAP}). Coba ulang dengan pencahayaan lebih merata."
                )
            )

        # Auto update jabatan di database profil jika sebelumnya kosong
        if not best_data.get("jabatan") and instansi_asal:
            face_db[best_name]["jabatan"] = instansi_asal.strip()
            best_data["jabatan"] = instansi_asal.strip()
            save_face_db()

        foto_tamu = last_b64 if last_b64 else (best_data.get("foto_half_body_url", "") or best_data.get("foto_url", "") if isinstance(best_data, dict) else "")

        akurasi = min(100.0, best_score * 100)
        entry = {
            "id": len(visit_log) + 1,
            "nama": best_name,
            "jabatan": best_data.get("jabatan", ""),
            "keperluan": keperluan,
            "instansi_asal": instansi_asal,
            "tujuan_divisi": tujuan_divisi,
            "waktu_masuk": datetime.now().isoformat(),
            "akurasi": f"{akurasi:.1f}%",
            "metode": "biometrik",
            "foto_url": foto_tamu,
        }
        visit_log.append(entry)
        save_log_db()
        return {
            "status": "success",
            "message": f"Selamat datang, {best_name}!",
            "data": entry,
        }
    finally:
        # [SECURITY] Explicit memory zeroing & cleanup (Strict-Stateless PDP)
        for frame in query_frames:
            frame.fill(0)
        del query_frames
        gc.collect()


@app.post("/api/v1/checkin-manual")
async def checkin_manual(
    nama: str = Form(...),
    jabatan: Optional[str] = Form(""),
    keperluan: str = Form(...),
    instansi_asal: Optional[str] = Form(""),
    tujuan_divisi: Optional[str] = Form(""),
):
    """Check-in data tamu (menggunakan foto setengah badan jika wajah terdaftar)."""
    foto_tamu = ""
    nama_clean = nama.strip()
    if nama_clean in face_db:
        db_data = face_db[nama_clean]
        if isinstance(db_data, dict):
            foto_tamu = db_data.get("foto_half_body_url") or db_data.get("foto_url", "")

    entry = {
        "id": len(visit_log) + 1,
        "nama": nama_clean,
        "jabatan": jabatan.strip() if jabatan else "",
        "keperluan": keperluan.strip(),
        "instansi_asal": instansi_asal.strip() if instansi_asal else "",
        "tujuan_divisi": tujuan_divisi.strip() if tujuan_divisi else "",
        "waktu_masuk": datetime.now().isoformat(),
        "akurasi": "Manual",
        "metode": "manual",
        "foto_url": foto_tamu,
    }
    visit_log.append(entry)
    save_log_db()
    return {
        "status": "success",
        "message": f"Kunjungan '{nama}' berhasil dicatat secara manual.",
        "data": entry,
    }


@app.get("/api/v1/log")
def get_visit_log(limit: int = 100):
    logs = list(reversed(visit_log[-limit:]))
    output_data = []
    for entry in logs:
        item = dict(entry)
        if not item.get("foto_url"):
            if item.get("nama") in face_db:
                db_data = face_db[item["nama"]]
                if isinstance(db_data, dict):
                    item["foto_url"] = db_data.get("foto_half_body_url") or db_data.get("foto_url", "")
        output_data.append(item)
    return {
        "status": "ok", 
        "data": output_data,
        "total": len(visit_log)
    }


@app.delete("/api/v1/log/{entry_id}")
def delete_visit_log(entry_id: int):
    """Hapus satu entri kunjungan berdasarkan ID."""
    idx = next((i for i, e in enumerate(visit_log) if e.get("id") == entry_id), None)
    if idx is None:
        raise HTTPException(status_code=404, detail=f"Kunjungan ID {entry_id} tidak ditemukan.")
    visit_log.pop(idx)
    save_log_db()
    return {"status": "success", "message": f"Kunjungan ID {entry_id} berhasil dihapus."}


@app.patch("/api/v1/log/{entry_id}")
async def edit_visit_log(
    entry_id: int,
    nama: Optional[str] = Form(None),
    keperluan: Optional[str] = Form(None),
    instansi_asal: Optional[str] = Form(None),
    tujuan_divisi: Optional[str] = Form(None),
):
    """Edit data kunjungan: nama, keperluan, instansi, atau divisi."""
    idx = next((i for i, e in enumerate(visit_log) if e.get("id") == entry_id), None)
    if idx is None:
        raise HTTPException(status_code=404, detail=f"Kunjungan ID {entry_id} tidak ditemukan.")
    entry = visit_log[idx]
    if nama is not None:
        entry["nama"] = nama.strip()
    if keperluan is not None:
        entry["keperluan"] = keperluan.strip()
    if instansi_asal is not None:
        entry["instansi_asal"] = instansi_asal.strip()
    if tujuan_divisi is not None:
        entry["tujuan_divisi"] = tujuan_divisi.strip()
    entry["edited_at"] = datetime.now().isoformat()
    save_log_db()
    return {"status": "success", "message": "Data kunjungan diperbarui.", "data": entry}


@app.get("/api/v1/admin/export")
def export_visit_log():
    """Export log kunjungan ke CSV untuk dibuka di Excel / Spreadsheet."""
    if not visit_log:
        return Response(content="Tidak ada data untuk diekspor", media_type="text/plain")

    output = io.StringIO()
    # Tentukan urutan kolom log (termasuk kolom baru tujuan_divisi)
    fieldnames = ["id", "waktu_masuk", "nama", "instansi_asal", "tujuan_divisi", "keperluan", "jabatan", "akurasi", "metode"]
    
    writer = csv.DictWriter(output, fieldnames=fieldnames, extrasaction='ignore')
    writer.writeheader()
    for row in visit_log:
        writer.writerow(row)
        
    filename = f"Laporan_Buku_Tamu_{datetime.now().strftime('%Y%m%d_%H%M')}.csv"
    headers = {
        "Content-Disposition": f"attachment; filename={filename}"
    }
    
    return Response(content=output.getvalue(), media_type="text/csv", headers=headers)


@app.get("/api/v1/admin/faces")
def get_registered_faces():
    result = []
    for nama, data in face_db.items():
        n_frames = len(data.get("frames", [])) if isinstance(data, dict) else 1
        foto_url = ""
        if isinstance(data, dict):
            foto_url = data.get("foto_url", "")
            if not foto_url and data.get("frames"):
                first_frame = data["frames"][0]
                if isinstance(first_frame, np.ndarray):
                    img_u8 = (first_frame * 255.0).astype(np.uint8)
                    _, buf = cv2.imencode('.jpg', img_u8)
                    foto_url = f"data:image/jpeg;base64,{base64.b64encode(buf).decode('utf-8')}"
        result.append({
            "nama": nama,
            "jabatan": data.get("jabatan", "") if isinstance(data, dict) else "",
            "registered_at": data.get("registered_at", "") if isinstance(data, dict) else "",
            "edited_at": data.get("edited_at", "") if isinstance(data, dict) else "",
            "n_frames": n_frames,
            "foto_url": foto_url,
        })
    return {"status": "ok", "data": result}


@app.delete("/api/v1/admin/faces/{nama}")
def delete_face(nama: str):
    if nama not in face_db:
        raise HTTPException(status_code=404, detail=f"Wajah '{nama}' tidak ditemukan di database.")
    
    data = face_db[nama]
    if isinstance(data, dict):
        foto_url = data.get("foto_url", "")
        if foto_url and foto_url.startswith("/uploads/"):
            filepath = os.path.join(UPLOAD_DIR, os.path.basename(foto_url))
            if os.path.exists(filepath):
                try:
                    os.remove(filepath)
                    print(f"[DELETE_FACE] File foto {filepath} berhasil dihapus dari folder /uploads.")
                except Exception as e:
                    print(f"[DELETE_FACE] Gagal menghapus file {filepath}: {e}")

    del face_db[nama]
    save_face_db()
    return {"status": "success", "message": f"Data biometrik '{nama}' dan berkas foto berhasil dihapus."}

class EditFaceRequest(BaseModel):
    new_nama: str
    new_jabatan: str

@app.put("/api/v1/admin/faces/{old_nama}")
def edit_face(old_nama: str, payload: EditFaceRequest):
    if old_nama not in face_db:
        raise HTTPException(status_code=404, detail=f"Wajah '{old_nama}' tidak ditemukan di database.")
    
    # Cek duplikasi nama baru
    if payload.new_nama != old_nama and payload.new_nama in face_db:
        raise HTTPException(status_code=400, detail=f"Nama '{payload.new_nama}' sudah terpakai oleh pengguna lain.")

    data = face_db[old_nama]
    if isinstance(data, dict):
        data["jabatan"] = payload.new_jabatan
        data["edited_at"] = datetime.now().isoformat()
    
    if payload.new_nama != old_nama:
        face_db[payload.new_nama] = data
        del face_db[old_nama]
        
    save_face_db()
    return {"status": "success", "message": f"Data biometrik berhasil diperbarui."}


@app.post("/api/v1/debug-verify")
async def debug_verify(images: List[UploadFile] = File(...)):
    """
    Debug endpoint — tidak mencatat log, tidak ada threshold rejection.
    Kembalikan raw NCC score ke semua orang di DB beserta detail diagnostik.
    Gunakan untuk tune NCC_THRESHOLD dan CONFIDENCE_GAP di endpoint /verify.
    """
    if not face_db:
        return {"status": "error", "message": "Database wajah kosong.", "results": []}

    # Kumpulkan query frames
    query_frames: List[np.ndarray] = []
    faces_detected_per_frame: List[bool] = []
    for img_file in images:
        contents = await img_file.read()
        nparr    = np.frombuffer(contents, np.uint8)
        img      = cv2.imdecode(nparr, cv2.IMREAD_COLOR)
        if img is None:
            faces_detected_per_frame.append(False)
            continue
        try:
            face = _detect_and_preprocess(img)
            if face is not None:
                query_frames.append(face)
                faces_detected_per_frame.append(True)
            else:
                faces_detected_per_frame.append(False)
        except ValueError:
            faces_detected_per_frame.append(False)

    # Hitung NCC per orang
    scores_table = []
    for nama, data in face_db.items():
        data = _migrate_entry(nama, data)
        stored_frames = data.get("frames", [])
        if not stored_frames:
            continue

        if query_frames:
            # Matriks NCC: stored_frame × query_frame
            ncc_matrix = []
            for sf in stored_frames:
                row = [round(float(_ncc(sf, qf)), 4) for qf in query_frames]
                ncc_matrix.append(row)

            # Flatten semua skor untuk statistik
            all_scores = [s for row in ncc_matrix for s in row]
            all_scores_sorted = sorted(all_scores, reverse=True)
            top3_mean = float(np.mean(all_scores_sorted[:3]))
        else:
            ncc_matrix  = []
            all_scores  = []
            top3_mean   = 0.0

        scores_table.append({
            "nama": nama,
            "n_stored_frames": len(stored_frames),
            "ncc_matrix": ncc_matrix,           # [stored_idx][query_idx]
            "top3_mean_score": round(top3_mean, 4),
            "max_score": round(max(all_scores), 4) if all_scores else 0.0,
            "min_score": round(min(all_scores), 4) if all_scores else 0.0,
        })

    # Sort by top3_mean descending
    scores_table.sort(key=lambda x: x["top3_mean_score"], reverse=True)

    # Analisis gap antara rank-1 dan rank-2
    gap = None
    winner = None
    recommendation = {}
    if len(scores_table) >= 2:
        gap = round(scores_table[0]["top3_mean_score"] - scores_table[1]["top3_mean_score"], 4)
        winner = scores_table[0]["nama"]
        recommendation = {
            "predicted_winner": winner,
            "top_score": scores_table[0]["top3_mean_score"],
            "gap_vs_2nd": gap,
            "current_ncc_threshold": 0.65,
            "current_gap_threshold": 0.08,
            "would_accept": (
                scores_table[0]["top3_mean_score"] >= 0.65
                and gap >= 0.08
            ),
            "suggestion": (
                "OK — threshold masuk akal"
                if scores_table[0]["top3_mean_score"] >= 0.65 and gap >= 0.08
                else (
                    f"Turunkan NCC_THRESHOLD ke ~{round(scores_table[0]['top3_mean_score'] - 0.03, 2)}"
                    if scores_table[0]["top3_mean_score"] < 0.65
                    else f"Gap terlalu kecil ({gap}). Registrasi ulang dengan lebih banyak variasi frame."
                )
            ),
        }
    elif len(scores_table) == 1:
        recommendation = {
            "predicted_winner": scores_table[0]["nama"],
            "top_score": scores_table[0]["top3_mean_score"],
            "gap_vs_2nd": None,
            "would_accept": scores_table[0]["top3_mean_score"] >= 0.65,
            "suggestion": "Hanya 1 orang di DB — gap tidak relevan.",
        }

    return {
        "status": "ok",
        "query_frames_captured": len(query_frames),
        "query_frames_attempted": len(faces_detected_per_frame),
        "face_detected_per_frame": faces_detected_per_frame,
        "scores": scores_table,
        "analysis": recommendation,
    }

