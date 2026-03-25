# AI Origami Smart Factory

YOLO11 origami shape detection dashboard with live camera feed, real-time bounding boxes, metric counters (Star, Square, Circle).

## Quick Start

### Backend (FastAPI + YOLO11)

```bash
cd robotics/backend
python -m venv venv
venv\Scripts\activate  # Windows
# or source venv/bin/activate  # Linux/Mac
pip install -r requirements.txt
uvicorn
py server.py                                
```
