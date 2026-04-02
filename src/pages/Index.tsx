import { Header } from '@/components/dashboard/Header';
import { VisionPanel } from '@/components/dashboard/VisionPanel';
import { InventoryPanel } from '@/components/dashboard/InventoryPanel';
import { SystemLogs } from '@/components/dashboard/SystemLogs';
import ReflectBackground from '@/components/ui/reflect-background';
import { useFactorySimulation } from '@/hooks/useFactorySimulation';

const Index = () => {
  const { state, triggerEmergencyStop, resetSystem, toggleCamera, toggleConveyor, incrementInventory } = useFactorySimulation();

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
          <div className="grid h-full grid-cols-1 gap-4 lg:grid-cols-4 lg:grid-rows-[2fr_1fr]">
            {/* Vision Panel - Left, 50% width, medium height */}
            <div className="lg:col-span-2 lg:row-span-2">
              <VisionPanel 
                detection={state.detection} 
                emergencyStop={state.emergencyStop} 
                cameraOn={state.cameraOn}
                onToggleCamera={toggleCamera}
                onShapeDetected={incrementInventory}
              />
            </div>

            {/* Right Sidebar - Inventory + Logs stack */}
            <div className="lg:col-span-2 lg:col-start-3 space-y-4">
              <InventoryPanel
                inventory={state.inventory}
                boxCapacity={state.boxCapacity}
                onEmergencyStop={triggerEmergencyStop}
              />
              <SystemLogs logs={state.logs} />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Index;