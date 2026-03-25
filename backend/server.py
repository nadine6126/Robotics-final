from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from ultralytics import YOLO
from PIL import Image
import base64
import cv2
import numpy as np
import uvicorn
from io import BytesIO
import os

app = FastAPI(title="YOLO11 Origami Predictor")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# ✅ FIX: Cek ../data/yolo11n.pt DULU (lokasi file kamu yang benar)
model_path = '../data/yolo11n.pt'
if not os.path.exists(model_path):
    model_path = 'yolo11n.pt'
if not os.path.exists(model_path):
    raise FileNotFoundError(f"❌ Model tidak ditemukan! Pastikan yolo11n.pt ada di folder robotics/data/")

model = YOLO(model_path)
print(f"\n✅ Model loaded: {model_path}")
print(f"📋 Kelas: {model.names}\n")

class PredictRequest(BaseModel):
    image: str

@app.post("/api/predict")
async def predict(req: PredictRequest):
    try:
        if ',' in req.image:
            _, data = req.image.split(',', 1)
            img_data = base64.b64decode(data)
        else:
            img_data = base64.b64decode(req.image)

        img = Image.open(BytesIO(img_data)).convert('RGB')
        frame = cv2.cvtColor(np.array(img), cv2.COLOR_RGB2BGR)

        results = model.predict(frame, conf=0.5, verbose=False, half=False)
        detections = []
        if results[0].boxes is not None:
            boxes = results[0].boxes.xyxy.cpu().numpy()
            confs = results[0].boxes.conf.cpu().numpy()
            clss  = results[0].boxes.cls.cpu().numpy()

            for i in range(len(boxes)):
                detections.append({
                    "class":      model.names[int(clss[i])],
                    "confidence": float(confs[i]) * 100,
                    "box":        [float(x) for x in boxes[i].tolist()]
                })


        top_det = max(
            detections,
            key=lambda d: d["confidence"],
            default={"class": "None", "confidence": 0, "box": [0,0,0,0]}
        )

        return {"top": top_det, "detections": detections}

    except Exception as e:
        print(f"[ERROR] {e}")
        return {"error": str(e), "top": {"class": "None", "confidence": 0}, "detections": []}

@app.get("/api/health")
async def health():
    return {"status": "ready", "model": model_path, "classes": model.names}

if __name__ == "__main__":
    uvicorn.run(app, host="0.0.0.0", port=8000)