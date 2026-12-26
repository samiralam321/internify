import { X } from 'lucide-react';
import { notNow, useUpdate } from '../lib/update';

/** Offers a newer version. Refreshing keeps the page, the place on it and half-written notes (lib/place.ts). */
export function UpdateBar() {
  const ready = useUpdate();
  return (
    <div role="status" className="snackspot update">
      {ready && (
        <div className="snack">
          <p>A new version is ready</p>
          <button type="button" onClick={() => window.location.reload()}>Refresh</button>
          <button type="button" className="later" aria-label="Not now" onClick={notNow}><X size={18} aria-hidden="true" /></button>
        </div>
      )}
    </div>
  );
}
