import { Star, Square, Circle, AlertTriangle, Info } from 'lucide-react';
import { Progress } from '@/components/ui/progress';
import type { InventoryCount } from '@/hooks/useFactorySimulation';
import { motion, AnimatePresence } from 'framer-motion';

interface InventoryPanelProps {
  inventory: InventoryCount;
  boxCapacity: number;
  onEmergencyStop?: () => void;
}

const BOX_MAX = 5;

const shapeConfig = [
  { key: 'Star'   as const, icon: Star,   color: 'text-warning', bg: 'bg-warning/10',  border: 'border-warning/30'  },
  { key: 'Square' as const, icon: Square, color: 'text-primary', bg: 'bg-primary/10',  border: 'border-primary/30'  },
  { key: 'Circle' as const, icon: Circle, color: 'text-success', bg: 'bg-success/10',  border: 'border-success/30'  },
];

export function InventoryPanel({ inventory, boxCapacity, onEmergencyStop }: InventoryPanelProps) {
  const totalItems  = inventory.Star + inventory.Square + inventory.Circle;
  const fillPercent = Math.min((totalItems / boxCapacity) * 100, 100);

  const fullBoxes  = shapeConfig.filter(({ key }) => inventory[key] >= BOX_MAX);
  const allFull    = fullBoxes.length === shapeConfig.length; // semua 3 box penuh = 15 item

  return (
    <div className="rounded-xl border border-white/10 bg-black/20 backdrop-blur-xl p-4 space-y-3">

      {/* ✅ Kalau SEMUA box full (15/15) → Emergency Stop alert */}
      <AnimatePresence>
        {allFull && (
          <motion.div
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            className="flex items-center justify-between rounded-lg border border-destructive bg-destructive/10 px-3 py-2"
          >
            <div className="flex items-center gap-2">
              <AlertTriangle className="h-4 w-4 text-destructive shrink-0" />
              <span className="text-xs font-bold text-destructive">ALL BOXES FULL (15/15) — System halted</span>
            </div>
            {onEmergencyStop && (
              <button
                onClick={onEmergencyStop}
                className="text-[10px] font-bold bg-destructive text-white px-2 py-0.5 rounded hover:bg-destructive/80 transition-colors shrink-0"
              >
                EMERGENCY STOP
              </button>
            )}
          </motion.div>
        )}
      </AnimatePresence>

      {/* ✅ Kalau salah satu box full tapi belum semua → info kecil saja */}
      <AnimatePresence>
        {!allFull && fullBoxes.length > 0 && (
          <motion.div
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            className="flex items-center gap-2 rounded-lg border border-blue-500/30 bg-blue-500/10 px-3 py-1.5"
          >
            <Info className="h-3.5 w-3.5 text-blue-400 shrink-0" />
            <span className="text-[11px] text-blue-300">
              Box penuh:{' '}
              {fullBoxes.map(({ key }) => (
                <span key={key} className="font-bold">{key} </span>
              ))}
              — lanjutkan sorting shape lain
            </span>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Shape cards */}
      <div className="grid grid-cols-3 gap-2">
        {shapeConfig.map(({ key, icon: Icon, color, bg, border }) => {
          const count  = inventory[key];
          const isFull = count >= BOX_MAX;
          const pct    = Math.min((count / BOX_MAX) * 100, 100);
          const isWarn = pct >= 80 && !isFull;

          return (
            <div
              key={key}
              className={`rounded-lg border px-3 py-3 transition-all ${
                isFull  ? 'border-destructive/50 bg-destructive/10' :
                isWarn  ? 'border-warning/40 bg-warning/5' :
                          `${border} ${bg}`
              }`}
            >
              <div className="flex items-center justify-between mb-1">
                <Icon className={`h-4 w-4 ${isFull ? 'text-destructive' : color}`} />
                <span className={`text-xl font-semibold font-mono ${isFull ? 'text-destructive' : ''}`}>
                  {count}
                </span>
              </div>
              <span className="text-[10px] text-muted-foreground block mb-1.5">{key} Origami</span>
              <div className="w-full bg-white/5 rounded-full h-1">
                <div
                  className={`h-1 rounded-full transition-all duration-300 ${
                    isFull ? 'bg-destructive' : isWarn ? 'bg-warning' : 'bg-current opacity-50'
                  }`}
                  style={{ width: `${pct}%` }}
                />
              </div>
              <span className={`text-[9px] font-mono mt-0.5 block ${isFull ? 'text-destructive' : 'text-muted-foreground'}`}>
                {count}/{BOX_MAX}{isFull ? ' — FULL' : ''}
              </span>
            </div>
          );
        })}
      </div>

      {/* Total bar */}
      <div className="rounded-lg border border-border bg-card px-3 py-3">
        <div className="flex items-center justify-between mb-2">
          <span className="text-[10px] font-medium text-muted-foreground uppercase tracking-wider">Total Sorted</span>
          <span className={`text-[10px] font-mono ${fillPercent >= 80 ? 'text-warning' : 'text-muted-foreground'}`}>
            {totalItems}/{boxCapacity}
          </span>
        </div>
        <Progress
          value={fillPercent}
          className={`h-1.5 ${fillPercent >= 80 ? '[&>div]:bg-warning' : '[&>div]:bg-primary'}`}
        />
      </div>
    </div>
  );
}