import { WifiOff, RefreshCw } from "lucide-react";
import { useOnlineStatus, flushOfflineQueue } from "../lib/offlineQueue";

function OfflineBanner() {
  const { isOnline, pendingCount, syncing } = useOnlineStatus();

  if (isOnline && pendingCount === 0 && !syncing) return null;

  return (
    <div className="px-4 pt-2 pb-1 flex justify-center">
      {!isOnline ? (
        <div
          className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full text-[11px] font-bold border shadow-sm"
          style={{
            backgroundColor: "#FFE066",
            color: "#18181B",
            borderColor: "#18181B",
          }}
        >
          <WifiOff size={13} />
          <span>
            Offline mode
            {pendingCount > 0 ? ` · ${pendingCount} queued to sync` : " · Saved changes will sync later"}
          </span>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => flushOfflineQueue()}
          className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full text-[11px] font-bold border shadow-sm"
          style={{
            backgroundColor: "#22A06B",
            color: "#FFFFFF",
            borderColor: "#18181B",
          }}
        >
          <RefreshCw size={12} className={syncing ? "animate-spin" : ""} />
          <span>
            {syncing ? `Syncing ${pendingCount} items...` : `Tap to sync ${pendingCount} queued items`}
          </span>
        </button>
      )}
    </div>
  );
}

export default OfflineBanner;
