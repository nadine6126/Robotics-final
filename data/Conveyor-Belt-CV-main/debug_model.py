from ultralytics import YOLO
import cv2
import sys

model = YOLO('best.pt')

print("MODEL INFO")
print(f"  Task      : {model.task}")
print(f"  Classes   : {model.names}")

ov = model.overrides
print(f"  imgsz     : {ov.get('imgsz', '?')}")
print(f"  model     : {ov.get('model', '?')}")

try:
    print(f"  stride    : {model.model.stride.tolist()}")
except:
    pass

cap = cv2.VideoCapture(0)
ret, frame = cap.read()
if not ret:
    print("Kamera gagal")
    sys.exit()

fh, fw = frame.shape[:2]
print(f"\nFrame: {fw}x{fh}")

for sz in [320, 416, 640]:
    res = model.predict(frame, conf=0.01, imgsz=sz, verbose=False)
    bx = res[0].boxes
    print(f"\nimgsz={sz}: {len(bx)} deteksi")
    for b in bx:
        c = int(b.cls[0])
        cf = float(b.conf[0])
        print(f"  {model.names[c]:>8s} conf={cf:.4f}")

cap.release()
