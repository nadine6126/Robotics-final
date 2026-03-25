import { Shield, RotateCcw, Activity, Zap } from 'lucide-react';
import { Button } from '@/components/ui/button';

interface HeaderProps {
  systemHealth: string;
  emergencyStop: boolean;
  onEmergencyStop: () => void;
  onReset: () => void;
  conveyorOn: boolean;
  onToggleConveyor: () => void;
}

export function Header({ systemHealth, emergencyStop, onEmergencyStop, onReset, conveyorOn, onToggleConveyor }: HeaderProps) {
  const isOnline = systemHealth === 'Online';

  return (
    <header className="flex items-center justify-between border-b border-border/50 bg-black/20 backdrop-blur-md px-6 py-3">
      <div className="flex items-center gap-6">
        <h1 className="text-lg font-semibold tracking-tight">
          <span className="text-primary">AI</span> Origami Smart Factory
        </h1>

        <div className="flex items-center gap-4 text-sm">
          <span className="flex items-center gap-2">
            <span className={`inline-block h-2 w-2 rounded-full ${isOnline ? 'bg-success animate-pulse-glow' : 'bg-destructive'}`} />
            System Health: <span className={isOnline ? 'text-success' : 'text-destructive'}>{systemHealth}</span>
          </span>
          <span className="text-muted-foreground">|</span>
          <span className="flex items-center gap-1.5 text-muted-foreground">
            <Activity className="h-3.5 w-3.5" />
            Active Model: <span className="text-foreground">YOLO11-Origami</span>
          </span>
        </div>
      </div>
      <div className="flex items-center gap-2">
        <Button
          variant={conveyorOn ? "default" : "outline"}
          size="sm"
          onClick={onToggleConveyor}
          disabled={emergencyStop}
          className={`gap-1.5 ${conveyorOn ? 'bg-primary text-primary-foreground hover:bg-primary/90' : 'border-border text-muted-foreground hover:text-foreground'}`}
        >
          <Zap className={`h-3.5 w-3.5 ${conveyorOn ? 'animate-pulse' : ''}`} />
          {conveyorOn ? 'Conveyor On' : 'Conveyor Off'}
        </Button>
        <Button
          variant="outline"
          size="sm"
          onClick={onReset}
          className="gap-1.5 border-border text-muted-foreground hover:text-foreground"
        >
          <RotateCcw className="h-3.5 w-3.5" />
          System Reset
        </Button>
        <Button
          size="sm"
          onClick={onEmergencyStop}
          disabled={emergencyStop}
          className="gap-1.5 bg-destructive text-destructive-foreground hover:bg-destructive/90 glow-destructive"
        >
          <Shield className="h-3.5 w-3.5" />
          Emergency Stop
        </Button>
      </div>
    </header>
  );
}

