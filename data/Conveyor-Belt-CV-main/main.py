"""
CONVEYOR BELT SHAPE SORTER — main.py
Fix:
- conf turun ke 0.10 (bisa diubah setelah debug)
- flush kamera buffer sebelum scan
- IR3 tidak loop karena flag cooldown
- scan pakai frame terbaik bukan semua frame
"""

import cv2
import serial
import time
import sys
from ultralytics import YOLO

# ══════════════════════════════════════════════
# KONFIGURASI — UBAH DI SINI
# ══════════════════════════════════════════════
MODEL_PATH   = 'best.pt'
PORT_ESP32   = 'COM13'
BAUD_RATE    = 115200

# Ubah ini setelah jalankan debug_model.py
# Pakai nilai conf tertinggi dari debug - 0.05
CONF_THRESH  = 0.25  # mulai rendah, naikkan bertahap

SCAN_FRAMES  = 8      # jumlah frame untuk voting
FLUSH_FRAMES = 5      # flush buffer kamera sebelum scan
MAPPING = {'square':'K', 'star':'B', 'circle':'L'}
# ══════════════════════════════════════════════

print("[INFO] Loading model...")
model = YOLO(MODEL_PATH)
print(f"[INFO] Classes: {model.names}")

# ── SERIAL ──
try:
    esp = serial.Serial(PORT_ESP32, BAUD_RATE, timeout=1)
    time.sleep(2)
    print("[OK] ESP32 tersambung!")
except Exception as e:
    print(f"[WARN] Serial gagal: {e}")
    esp = None

# ── KAMERA ──
cap = cv2.VideoCapture(0)
cap.set(cv2.CAP_PROP_FRAME_WIDTH, 640)
cap.set(cv2.CAP_PROP_FRAME_HEIGHT, 480)
# Kurangi buffer agar frame selalu fresh
cap.set(cv2.CAP_PROP_BUFFERSIZE, 1)

ret, frame0 = cap.read()
print("Pilih ROI, tekan ENTER.")
x, y, w, h = cv2.selectROI("ROI Setup", frame0, fromCenter=False)
cv2.destroyWindow("ROI Setup")
print(f"[INFO] ROI: {x},{y},{w},{h}")

# ── HELPER ──
def kirim(c):
    if esp:
        esp.write(c.encode())
        print(f"[TX] '{c}'")

def baca_esp(timeout=0):
    if not esp: return ""
    deadline = time.time() + timeout
    while True:
        try:
            if esp.in_waiting > 0:
                line = esp.readline().decode('utf-8',errors='ignore').strip()
                if line: print(f"  [ESP] {line}")
                return line
        except: pass
        if time.time() > deadline: break
        time.sleep(0.02)
    return ""

def tunggu_ack(kw, timeout=4.0):
    t = time.time()
    while time.time()-t < timeout:
        if kw in baca_esp(0.1): return True
    return False

def flush_kamera(n=5):
    """Buang n frame lama dari buffer kamera."""
    for _ in range(n):
        cap.grab()  # grab tanpa decode = lebih cepat

def scan_terbaik():
    """
    Flush buffer dulu, lalu scan SCAN_FRAMES frame.
    Kembalikan label dengan votes terbanyak.
    """
    # Flush buffer kamera supaya dapat frame terkini
    flush_kamera(FLUSH_FRAMES)

    votes = {}
    best_conf = {}

    for i in range(SCAN_FRAMES):
        ret, frm = cap.read()
        if not ret: continue

        roi = frm[y:y+h, x:x+w].copy()
        results = model.predict(
            roi,
            conf=CONF_THRESH,
            imgsz=640,
            augment=False,
            verbose=False
        )
        boxes = results[0].boxes

        # Tampilkan progress
        lbl_frame = "kosong"
        if len(boxes) > 0:
            best = int(boxes.conf.argmax())
            lbl  = model.names[int(boxes[best].cls[0])].lower()
            conf = float(boxes[best].conf[0])
            lbl_frame = f"{lbl}({conf:.0%})"
            votes[lbl]     = votes.get(lbl, 0) + 1
            best_conf[lbl] = max(best_conf.get(lbl, 0), conf)

            # Gambar box
            for box in boxes:
                bx1,by1,bx2,by2 = map(int, box.xyxy[0])
                cv2.rectangle(roi,(bx1,by1),(bx2,by2),(42,200,100),2)
                nm = model.names[int(box.cls[0])].lower()
                cf = float(box.conf[0])
                cv2.putText(roi,f"{nm} {cf:.0%}",(bx1,by1-6),
                           cv2.FONT_HERSHEY_SIMPLEX,0.55,(42,200,100),2)

        print(f"  Scan {i+1}/{SCAN_FRAMES}: {lbl_frame}")

        # Tampilkan UI
        cv2.putText(frm,f"SCANNING {i+1}/{SCAN_FRAMES}",
                    (10,35),cv2.FONT_HERSHEY_SIMPLEX,0.8,(0,255,255),2)
        cv2.rectangle(frm,(x,y),(x+w,y+h),(255,255,255),2)
        cv2.imshow("Master Feed", frm)
        cv2.imshow("ROI", roi)
        cv2.waitKey(1)
        time.sleep(0.06)

    if not votes:
        return None, 0, 0

    # Label dengan votes terbanyak
    label   = max(votes, key=votes.get)
    n_votes = votes[label]
    rasio   = n_votes / SCAN_FRAMES
    conf    = best_conf[label]

    print(f"\n[RESULT] {label} | votes={n_votes}/{SCAN_FRAMES}"
          f"({rasio:.0%}) | best_conf={conf:.2f}")
    return label, rasio, conf

# ── STATE ──
sedang_proses = False
frame_count   = 0

print(f"\n[RUN] Tekan 'q' keluar | CONF={CONF_THRESH}\n")

while True:
    ret, frame = cap.read()
    if not ret: break
    frame_count += 1

    roi = frame[y:y+h, x:x+w].copy()
    cv2.rectangle(frame,(x,y),(x+w,y+h),(255,255,255),2)

    # ── BACA SERIAL ESP32 ──
    line = baca_esp(0)
    if "SCAN" in line and not sedang_proses:
        sedang_proses = True
        print(f"\n[SCAN] IR#3 trigger — mulai scan...")

        label, rasio, conf = scan_terbaik()

        if label and rasio >= 0.3:
            # Minimal 30% dari frame harus detect label ini
            cmd = MAPPING.get(label)
            if cmd:
                print(f"[SEND] {cmd} ({label})")
                kirim(cmd)
                tunggu_ack(f"ACK_{cmd}", timeout=4.0)

                # Tunggu ESP32 selesai
                print("[WAIT] Tunggu sorting...")
                t = time.time()
                while time.time()-t < 20:
                    l = baca_esp(0.1)
                    if "IDLE" in l or "BELT RUNNING" in l:
                        print("[OK] Siap objek berikutnya\n")
                        break
        else:
            # Tidak terdeteksi — conf terlalu rendah
            if label:
                print(f"[WARN] {label} terdeteksi tapi rasio {rasio:.0%} < 30%")
                print(f"       Coba turunkan CONF_THRESH dari {CONF_THRESH} ke {CONF_THRESH-0.05:.2f}")
            else:
                print(f"[WARN] Tidak ada deteksi")
                print(f"       Coba turunkan CONF_THRESH dari {CONF_THRESH} ke {CONF_THRESH-0.05:.2f}")
            kirim('X')
            tunggu_ack("[STATE] IDLE", timeout=3.0)

        sedang_proses = False

    # ── PREVIEW REALTIME ──
    if not sedang_proses and frame_count % 3 == 0:
        # Preview setiap 3 frame agar tidak terlalu berat
        results = model.predict(roi, conf=CONF_THRESH,
                                imgsz=320, verbose=False)
        boxes = results[0].boxes
        if len(boxes) > 0:
            best = int(boxes.conf.argmax())
            lbl  = model.names[int(boxes[best].cls[0])].lower()
            cf   = float(boxes[best].conf[0])
            cv2.putText(frame,f"{lbl} {cf:.0%}",
                        (10,35),cv2.FONT_HERSHEY_SIMPLEX,
                        0.7,(0,255,0),2)
            for box in boxes:
                bx1,by1,bx2,by2 = map(int, box.xyxy[0])
                cv2.rectangle(roi,(bx1,by1),(bx2,by2),(42,200,100),2)
        else:
            cv2.putText(frame,"No detect",
                        (10,35),cv2.FONT_HERSHEY_SIMPLEX,
                        0.7,(0,0,255),2)

    cv2.imshow("Master Feed", frame)
    cv2.imshow("ROI", roi)

    if cv2.waitKey(1) & 0xFF == ord('q'):
        if esp:
            try: kirim('X')
            except: pass
        break

cap.release()
cv2.destroyAllWindows()
if esp: esp.close()
print("[DONE]")