import { hush, useSnack } from '../lib/snack';

export function Snackbar() {
  const snack = useSnack();
  return (
    <div role="status" className="snackspot">
      {snack && <div className="snack" key={snack.text}><p>{snack.text}</p>{snack.action && <button type="button" onClick={() => { snack.action?.run(); hush(); }}>{snack.action.label}</button>}</div>}
    </div>
  );
}
