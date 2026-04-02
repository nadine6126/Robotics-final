"""
CONVEYOR BELT SHAPE SORTER — main.py (NO ROI VERSION)
"""

import cv2
import serial
import time
from ultralytics import YOLO

# ══════════════════════════════════════════════
# KONFIGURASI
# ══════════════════════════════════════════════
MODEL_PATH   = 'best.pt'
PORT_ESP32   = 'COM13'
BAUD_RATE    = 115200
CONF_THRESH  = 0.25 

SCAN_FRAMES  = 8  
FLUSH_FRAMES = 5  
MAPPING = {'square':'K', 'star':'B', 'circle':'L'}
# ══════════════════════════════════════════════

print("[INFO] Loading model...")
model = YOLO(MODEL_PATH)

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
cap.set(cv2.CAP_PROP_BUFFERSIZE, 1)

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
    for _ in range(n):
        cap.grab()

def scan_terbaik():
    """Scan menggunakan seluruh frame (Full Frame)"""
    flush_kamera(FLUSH_FRAMES)

    votes = {}
    best_conf = {}

    for i in range(SCAN_FRAMES):
        ret, frm = cap.read()
        if not ret: continue

        # Deteksi langsung pada frame asli (Tanpa Crop)
        results = model.predict(
            frm,
            conf=CONF_THRESH,
            imgsz=640,
            verbose=False
        )
        boxes = results[0].boxes

        lbl_frame = "kosong"
        if len(boxes) > 0:
            best = int(boxes.conf.argmax())
            lbl  = model.names[int(boxes[best].cls[0])].lower()
            conf = float(boxes[best].conf[0])
            lbl_frame = f"{lbl}({conf:.0%})"
            
            votes[lbl]     = votes.get(lbl, 0) + 1
            best_conf[lbl] = max(best_conf.get(lbl, 0), conf)

            # Gambar box pada frame untuk UI
            for box in boxes:
                bx1,by1,bx2,by2 = map(int, box.xyxy[0])
                cv2.rectangle(frm,(bx1,by1),(bx2,by2),(0,255,0),2)
                nm = model.names[int(box.cls[0])].lower()
                cf = float(box.conf[0])
                cv2.putText(frm,f"{nm} {cf:.0%}",(bx1,by1-6),
                            cv2.FONT_HERSHEY_SIMPLEX,0.5,(0,255,0),2)

        print(f"  Scan {i+1}/{SCAN_FRAMES}: {lbl_frame}")
        cv2.putText(frm,f"SCANNING {i+1}/{SCAN_FRAMES}", (10,35),
                    cv2.FONT_HERSHEY_SIMPLEX,0.8,(0,255,255),2)
        cv2.imshow("Master Feed", frm)
        cv2.waitKey(1)
        time.sleep(0.05)

    if not votes:
        return None, 0, 0

    label   = max(votes, key=votes.get)
    n_votes = votes[label]
    rasio   = n_votes / SCAN_FRAMES
    conf    = best_conf[label]

    print(f"\n[RESULT] {label} | votes={n_votes}/{SCAN_FRAMES} ({rasio:.0%})")
    return label, rasio, conf

# ── STATE ──
sedang_proses = False
frame_count   = 0

print(f"\n[RUNNING] Full Frame Mode - Tekan 'q' keluar\n")

while True:
    ret, frame = cap.read()
    if not ret: break
    frame_count += 1

    # ── BACA SERIAL ESP32 ──
    line = baca_esp(0)
    if "SCAN" in line and not sedang_proses:
        sedang_proses = True
        print(f"\n[SCAN] Trigger Diterima!")

        label, rasio, conf = scan_terbaik()

        if label and rasio >= 0.3:
            cmd = MAPPING.get(label)
            if cmd:
                print(f"[SEND] {cmd} ({label})")
                kirim(cmd)
                tunggu_ack(f"ACK_{cmd}", timeout=4.0)
                
                print("[WAIT] Tunggu proses belt...")
                t = time.time()
                while time.time()-t < 15:
                    l = baca_esp(0.1)
                    if "IDLE" in l or "BELT RUNNING" in l:
                        break
        else:
            print("[WARN] Tidak Terdeteksi / Rasio Rendah")
            kirim('X')
            tunggu_ack("[STATE] IDLE", timeout=3.0)

        sedang_proses = False

    # ── PREVIEW REALTIME ──
    if not sedang_proses and frame_count % 3 == 0:
        results = model.predict(frame, conf=CONF_THRESH, imgsz=320, verbose=False)
        for box in results[0].boxes:
            bx1,by1,bx2,by2 = map(int, box.xyxy[0])
            cv2.rectangle(frame,(bx1,by1),(bx2,by2),(42,200,100),2)
            cv2.putText(frame, f"{model.names[int(box.cls[0])]}", (bx1, by1-5),
                        cv2.FONT_HERSHEY_SIMPLEX, 0.5, (42,200,100), 2)

    cv2.imshow("Master Feed", frame)

    if cv2.waitKey(1) & 0xFF == ord('q'):
        break

cap.release()
cv2.destroyAllWindows()
if esp: esp.close()