import { useState, useCallback, useRef } from 'react';

export type OrigamiShape = 'Star' | 'Square' | 'Circle';

export interface DetectionData {
  target: OrigamiShape | 'None'; // ✅ FIX: 'None' adalah state valid saat belum ada deteksi
  confidence: number;
}

export interface LogEntry {
  timestamp: string;
  message: string;
  type: 'info' | 'warning' | 'success';
}

export interface InventoryCount {
  Star: number;
  Square: number;
  Circle: number;
}

export interface FactoryState {
  systemHealth: 'Online' | 'Warning' | 'Offline';
  detection: DetectionData;
  inventory: InventoryCount;
  logs: LogEntry[];
  emergencyStop: boolean;
  boxCapacity: number;
  cameraOn: boolean;
  conveyorOn: boolean;
}

function getTimestamp() {
  return new Date().toLocaleTimeString('en-US', { hour12: false });
}

export function useFactorySimulation() {
  const [state, setState] = useState<FactoryState>({
    systemHealth: 'Online',
    detection: { target: 'None', confidence: 0 }, // ✅ FIX: tidak perlu 'as OrigamiShape' lagi
    inventory: { Star: 0, Square: 0, Circle: 0 },
    logs: [
      { timestamp: getTimestamp(), message: 'System initialized successfully', type: 'info' },
      { timestamp: getTimestamp(), message: 'YOLO11-Origami model loaded', type: 'success' },
      { timestamp: getTimestamp(), message: 'PID controller calibrated', type: 'info' },
    ],
    emergencyStop: false,
    boxCapacity: 30,
    cameraOn: false,
    conveyorOn: false,
  });

  const tickRef = useRef(0);

  const triggerEmergencyStop = useCallback(() => {
    setState(prev => ({
      ...prev,
      emergencyStop: true,
      systemHealth: 'Offline',
      logs: [...prev.logs, {
        timestamp: getTimestamp(),
        message: 'EMERGENCY STOP ACTIVATED',
        type: 'warning',
      }],
    }));
  }, []);

  const resetSystem = useCallback(() => {
    tickRef.current = 0;
    setState(prev => ({
      ...prev,
      emergencyStop: false,
      systemHealth: 'Online',
      inventory: { Star: 0, Square: 0, Circle: 0 },
      detection: { target: 'None', confidence: 0 },
      logs: [...prev.logs, {
        timestamp: getTimestamp(),
        message: 'System reset complete',
        type: 'info',
      }],
    }));
  }, []);

  const toggleCamera = useCallback(() => {
    setState(prev => {
      const newCameraState = !prev.cameraOn;
      return {
        ...prev,
        cameraOn: newCameraState,
        logs: [...prev.logs, {
          timestamp: getTimestamp(),
          message: newCameraState ? 'Camera activated' : 'Camera deactivated',
          type: 'info',
        }],
      };
    });
  }, []);

  const incrementInventory = useCallback((shape: OrigamiShape, confidence: number) => {
    setState(prev => {
      if (prev.emergencyStop) return prev; // ✅ FIX: jangan increment kalau emergency stop aktif

      const newInventory = { ...prev.inventory };
      newInventory[shape] += 1;

      const totalItems = newInventory.Star + newInventory.Square + newInventory.Circle;
      const newLogs = [...prev.logs];

      newLogs.push({
        timestamp: getTimestamp(),
        message: `${shape} Origami Detected & Sorted (conf: ${confidence.toFixed(1)}%)`,
        type: 'success',
      });

      if (totalItems % 10 === 0) {
        newLogs.push({
          timestamp: getTimestamp(),
          message: `BOX CAPACITY WARNING — ${totalItems}/${prev.boxCapacity} items`,
          type: 'warning',
        });
      }

      return {
        ...prev,
        inventory: newInventory,
        detection: { target: shape, confidence },
        logs: newLogs.slice(-50),
      };
    });
  }, []);

  const toggleConveyor = useCallback(() => {
    setState(prev => {
      const newConveyorState = !prev.conveyorOn;
      return {
        ...prev,
        conveyorOn: newConveyorState,
        logs: [...prev.logs, {
          timestamp: getTimestamp(),
          message: newConveyorState ? 'Conveyor belt started' : 'Conveyor belt stopped',
          type: 'info',
        }],
      };
    });
  }, []);

  return { state, triggerEmergencyStop, resetSystem, toggleCamera, toggleConveyor, incrementInventory };
}