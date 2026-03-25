import { useState, useEffect, useCallback, useRef } from 'react';

export type OrigamiShape = 'Star' | 'Square' | 'Circle';

export interface DetectionData {
  target: OrigamiShape;
  confidence: number;
}

export interface PIDData {
  time: number;
  setpoint: number;
  actual: number;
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
  aiMode: boolean;
  detection: DetectionData;
  pidHistory: PIDData[];
  pidParams: { kp: number; ki: number; kd: number };
  inventory: InventoryCount;
  logs: LogEntry[];
  emergencyStop: boolean;
  boxCapacity: number;
  cameraOn: boolean;
  conveyorOn: boolean;
}


const shapes: OrigamiShape[] = ['Star', 'Square', 'Circle'];

function getTimestamp() {
  return new Date().toLocaleTimeString('en-US', { hour12: false });
}

export function useFactorySimulation() {
  const [state, setState] = useState<FactoryState>({
    systemHealth: 'Online',
    aiMode: true,
    detection: { target: 'None' as OrigamiShape, confidence: 0 },

    pidHistory: [],
    pidParams: { kp: 1.2, ki: 0.3, kd: 0.05 },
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

  useEffect(() => {
    if (state.emergencyStop) return;

    const interval = setInterval(() => {
      tickRef.current += 1;
      const t = tickRef.current;

      setState(prev => {
        const setpoint = 90 + Math.sin(t * 0.1) * 20;
        const noise = (Math.random() - 0.5) * 8 / prev.pidParams.kp;
        const actual = setpoint + noise;

        const newPidPoint: PIDData = { time: t, setpoint, actual };
        const pidHistory = [...prev.pidHistory.slice(-49), newPidPoint];

        return {
          ...prev,
          pidHistory,
        };
      });
    }, 1000);


    return () => clearInterval(interval);
  }, [state.emergencyStop, state.aiMode, state.cameraOn]);

  const toggleAiMode = useCallback(() => {
    setState(prev => {
      const newMode = !prev.aiMode;
      return {
        ...prev,
        aiMode: newMode,
        logs: [...prev.logs, {
          timestamp: getTimestamp(),
          message: `Switched to ${newMode ? 'Automatic AI' : 'Manual Control'} Mode`,
          type: 'info',
        }],
      };
    });
  }, []);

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
      pidHistory: [],
      logs: [...prev.logs, {
        timestamp: getTimestamp(),
        message: 'System reset complete',
        type: 'info',
      }],
    }));
  }, []);

  const setPidParams = useCallback((params: Partial<{ kp: number; ki: number; kd: number }>) => {
    setState(prev => ({
      ...prev,
      pidParams: { ...prev.pidParams, ...params },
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
      const newInventory = { ...prev.inventory };
      newInventory[shape as keyof InventoryCount] += 1;
      const totalItems = Object.values(newInventory).reduce((a, b) => a + b as number, 0);
      let newLogs = [...prev.logs];
      newLogs.push({
        timestamp: getTimestamp(),
        message: `${shape} Origami Detected & Sorted (conf: ${confidence.toFixed(1)}%)`,
        type: 'success',
      });
      if (totalItems % 10 === 0) {
        newLogs.push({
          timestamp: getTimestamp(),
          message: `BOX CAPACITY WARNING - ${totalItems}/${prev.boxCapacity} items`,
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

  return { state, toggleAiMode, triggerEmergencyStop, resetSystem, setPidParams, toggleCamera, toggleConveyor, incrementInventory };
}
