import { Star, Square, Circle, AlertTriangle } from 'lucide-react';
import { Progress } from '@/components/ui/progress';
import type { InventoryCount } from '@/hooks/useFactorySimulation';
import { motion, AnimatePresence } from 'framer-motion';

interface InventoryPanelProps {
  inventory: InventoryCount;
  boxCapacity: number;
}

const shapeConfig = [
  { key: 'Star'   as const, icon: Star,   color: 'text-warning'  },
  { key: 'Square' as const, icon: Square, color: 'text-primary'  },
  { key: 'Circle' as const, icon: Circle, color: 'text-success'  },
];

export function InventoryPanel({ inventory, boxCapacity }: InventoryPanelProps) {
  const totalItems  = inventory.Star + inventory.Square + inventory.Circle;
  const fillPercent = Math.min((totalItems / boxCapacity) * 100, 100);
  const isFull      = totalItems >= boxCapacity;
  const isWarning   = fillPercent >= 80;

  return (
    <div className="rounded-xl border border-white/10 bg-black/20 backdrop-blur-xl p-4 space-y-3">

      {/* Full warning */}
      <AnimatePresence>
        {isFull && (
          <motion.div
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            className="flex items-center gap-2 rounded-lg border border-destructive bg-destructive/10 px-3 py-2"
          >
            <AlertTriangle className="h-4 w-4 text-destructive shrink-0" />
            <span className="text-xs font-medium text-destructive">
              BOX FULL — Remove items to continue sorting
            </span>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Shape cards */}
      <div className="grid grid-cols-3 gap-2">
        {shapeConfig.map(({ key, icon: Icon, color }) => (
          <div key={key} className="rounded-lg border border-border bg-card px-3 py-3">
            <div className="flex items-center justify-between mb-1">
              <Icon className={`h-4 w-4 ${color}`} />
              <span className="text-xl font-semibold font-mono">{inventory[key]}</span>
            </div>
            <span className="text-[10px] text-muted-foreground">{key} Origami</span>
          </div>
        ))}
      </div>

      {/* Capacity bar */}
      <div className="rounded-lg border border-border bg-card px-3 py-3">
        <div className="flex items-center justify-between mb-2">
          <span className="text-[10px] font-medium text-muted-foreground uppercase tracking-wider">
            Box Capacity
          </span>
          <span className={`text-[10px] font-mono ${isWarning ? 'text-warning' : 'text-muted-foreground'}`}>
            {totalItems}/{boxCapacity}
          </span>
        </div>
        <Progress
          value={fillPercent}
          className={`h-1.5 ${isWarning ? '[&>div]:bg-warning' : '[&>div]:bg-primary'}`}
        />
      </div>
    </div>
  );
}