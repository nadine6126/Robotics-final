import { Star, Square, Circle, AlertTriangle } from 'lucide-react';
import { Progress } from '@/components/ui/progress';
import type { InventoryCount } from '@/hooks/useFactorySimulation';
import { motion, AnimatePresence } from 'framer-motion';

interface InventoryPanelProps {
  inventory: InventoryCount;
  boxCapacity: number;
}

const shapeConfig = [
  { key: 'Star' as const, icon: Star, color: 'text-warning' },
  { key: 'Square' as const, icon: Square, color: 'text-primary' },
  { key: 'Circle' as const, icon: Circle, color: 'text-success' },
];

export function InventoryPanel({ inventory, boxCapacity }: InventoryPanelProps) {
  const totalItems = inventory.Star + inventory.Square + inventory.Circle;
  const fillPercent = Math.min((totalItems / boxCapacity) * 100, 100);
  const isFull = totalItems >= boxCapacity;
  const isWarning = fillPercent >= 80;

  return (
    <div className="flex h-full flex-col rounded-xl border-white/30 bg-black/20 backdrop-blur-xl p-6 space-y-3">
      <AnimatePresence>
        {isFull && (


          <motion.div
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            className="flex items-center gap-2 rounded-lg border border-destructive bg-destructive/10 px-4 py-2 glow-destructive"
          >
            <AlertTriangle className="h-4 w-4 text-destructive" />
            <span className="text-sm font-medium text-destructive">BOX FULL — Remove items to continue sorting</span>
          </motion.div>
        )}
      </AnimatePresence>

      <div className="grid grid-cols-3 gap-3">
        {shapeConfig.map(({ key, icon: Icon }) => (
          <div key={key} className="rounded-lg border border-border bg-card p-4">
            <div className="flex items-center justify-between">
              <Icon className={`h-5 w-5 ${shapeConfig.find(s => s.key === key)!.color}`} />
              <span className="text-2xl font-semibold font-mono">{inventory[key]}</span>
            </div>
            <span className="mt-1 block text-xs text-muted-foreground">{key} Origami</span>
          </div>
        ))}
      </div>

      <div className="rounded-lg border border-border bg-card p-4">
        <div className="flex items-center justify-between mb-2">
          <span className="text-xs font-medium text-muted-foreground uppercase tracking-wider">Box Capacity</span>
          <span className={`text-xs font-mono ${isWarning ? 'text-warning' : 'text-muted-foreground'}`}>
            {totalItems}/{boxCapacity}
          </span>
        </div>
        <Progress
          value={fillPercent}
          className={`h-2 ${isWarning ? '[&>div]:bg-warning' : '[&>div]:bg-primary'}`}
        />
      </div>
    </div>
  );
}
