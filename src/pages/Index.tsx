import { Header } from '@/components/dashboard/Header';
import { VisionPanel } from '@/components/dashboard/VisionPanel';
import { PIDPanel } from '@/components/dashboard/PIDPanel';
import { InventoryPanel } from '@/components/dashboard/InventoryPanel';
import { SystemLogs } from '@/components/dashboard/SystemLogs';
import ReflectBackground from '@/components/ui/reflect-background';
import { useFactorySimulation } from '@/hooks/useFactorySimulation';

const Index = () => {
  const { state, toggleAiMode, triggerEmergencyStop, resetSystem, setPidParams, toggleCamera, toggleConveyor, incrementInventory } = useFactorySimulation();

  return (
    <div className="flex h-screen flex-col bg-transparent relative overflow-hidden">
      <ReflectBackground 
        className="absolute inset-0 z-0 w-full h-full" 
        backdropBlurAmount="none" 
      />
      <div className="relative z-10 flex flex-col h-full">
        <Header
          systemHealth={state.systemHealth}
          emergencyStop={state.emergencyStop}
          onEmergencyStop={triggerEmergencyStop}
          onReset={resetSystem}
          conveyorOn={state.conveyorOn}
          onToggleConveyor={toggleConveyor}
        />

        <div className="flex-1 overflow-hidden p-4">
          <div className="grid h-full grid-cols-1 gap-4 lg:grid-cols-5 lg:grid-rows-[1fr_auto_auto]">
            {/* Vision Panel - Left */}
            <div className="lg:col-span-3 lg:row-span-1 min-h-[300px]">
              <VisionPanel 
                detection={state.detection} 
                emergencyStop={state.emergencyStop} 
                cameraOn={state.cameraOn}
                onToggleCamera={toggleCamera}
                onShapeDetected={incrementInventory}
              />
            </div>

            {/* PID Panel - Right */}
            <div className="lg:col-span-2 lg:row-span-1 min-h-[300px]">
              <PIDPanel
                pidHistory={state.pidHistory}
                pidParams={state.pidParams}
                aiMode={state.aiMode}
                onPidChange={setPidParams}
                onToggleAi={toggleAiMode}
              />
            </div>

            {/* Inventory - Bottom */}
            <div className="lg:col-span-3">
              <InventoryPanel inventory={state.inventory} boxCapacity={state.boxCapacity} />
            </div>

            {/* Logs - Bottom Right */}
            <div className="lg:col-span-2">
              <SystemLogs logs={state.logs} />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Index;

