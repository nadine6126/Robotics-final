import { useEffect, useRef } from 'react';
import type { LogEntry } from '@/hooks/useFactorySimulation';

interface SystemLogsProps {
  logs: LogEntry[];
}

const typeColor = {
  info: 'text-muted-foreground',
  warning: 'text-warning',
  success: 'text-success',
};

export function SystemLogs({ logs }: SystemLogsProps) {
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [logs]);

  return (
    <div className="rounded-xl border-white/30 bg-black/20 backdrop-blur-xl">
      <div className="border-b border-white/30 px-4 py-2">
        <h2 className="text-sm font-medium">System Logs</h2>
      </div>
      {/* ✅ FIX: h-32 di container dihapus, scroll hanya di div ini */}
      <div ref={scrollRef} className="h-48 overflow-y-auto p-3 font-mono text-xs scrollbar-thin">
        {logs.map((log, i) => (
          <div key={i} className="py-0.5">
            <span className="text-muted-foreground">[{log.timestamp}]</span>{' '}
            <span className={typeColor[log.type]}>{log.message}</span>
          </div>
        ))}
      </div>
    </div>
  );
}