import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend } from 'recharts';
import { Slider } from '@/components/ui/slider';
import { Switch } from '@/components/ui/switch';
import { Label } from '@/components/ui/label';
import type { PIDData } from '@/hooks/useFactorySimulation';

interface PIDPanelProps {
  pidHistory: PIDData[];
  pidParams: { kp: number; ki: number; kd: number };
  aiMode: boolean;
  onPidChange: (params: Partial<{ kp: number; ki: number; kd: number }>) => void;
  onToggleAi: () => void;
}

export function PIDPanel({ pidHistory, pidParams, aiMode, onPidChange, onToggleAi }: PIDPanelProps) {
  return (
    <div className="flex h-full flex-col gap-4 rounded-xl border-white/30 bg-black/20 backdrop-blur-xl p-4">
      <div className="flex items-center justify-between">

        <h2 className="text-sm font-medium">PID Controller & Analytics</h2>
        <div className="flex items-center gap-2">
          <Label htmlFor="ai-mode" className="text-xs text-muted-foreground">
            {aiMode ? 'AI Auto' : 'Manual'}
          </Label>
          <Switch id="ai-mode" checked={aiMode} onCheckedChange={onToggleAi} />
        </div>
      </div>

      <div className="flex-1 min-h-0">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={pidHistory} margin={{ top: 5, right: 10, left: -20, bottom: 0 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="hsl(220, 13%, 20%)" />
            <XAxis dataKey="time" tick={{ fontSize: 10, fill: 'hsl(215, 15%, 55%)' }} />
            <YAxis tick={{ fontSize: 10, fill: 'hsl(215, 15%, 55%)' }} domain={[50, 130]} />
            <Tooltip
              contentStyle={{
                backgroundColor: 'hsl(220, 13%, 13%)',
                border: '1px solid hsl(220, 13%, 20%)',
                borderRadius: '6px',
                fontSize: '12px',
              }}
            />
            <Legend wrapperStyle={{ fontSize: '11px' }} />
            <Line type="monotone" dataKey="setpoint" stroke="hsl(160, 84%, 39%)" dot={false} strokeWidth={2} name="Setpoint" />
            <Line type="monotone" dataKey="actual" stroke="hsl(217, 71%, 53%)" dot={false} strokeWidth={1.5} name="Actual" />
          </LineChart>
        </ResponsiveContainer>
      </div>

      <div className="space-y-3 border-t border-border pt-3">
        <h3 className="text-xs font-medium text-muted-foreground uppercase tracking-wider">PID Tuning</h3>
        {([
          { key: 'kp' as const, label: 'Kp (Proportional)', max: 5, step: 0.1 },
          { key: 'ki' as const, label: 'Ki (Integral)', max: 2, step: 0.05 },
          { key: 'kd' as const, label: 'Kd (Derivative)', max: 1, step: 0.01 },
        ]).map(({ key, label, max, step }) => (
          <div key={key} className="space-y-1">
            <div className="flex items-center justify-between">
              <span className="text-xs text-muted-foreground">{label}</span>
              <span className="font-mono text-xs text-foreground">{pidParams[key].toFixed(2)}</span>
            </div>
            <Slider
              value={[pidParams[key]]}
              onValueChange={([v]) => onPidChange({ [key]: v })}
              min={0}
              max={max}
              step={step}
              className="cursor-pointer"
            />
          </div>
        ))}
      </div>
    </div>
  );
}
