import type { SwitchProps } from "@mui/material/Switch";

/** A switch drawn like the app's outlined buttons: thin border, 12px corners. */
export function SymbolSwitch({ checked = false, onChange, disabled, id, inputProps }: SwitchProps) {
  return (
    <span className={checked ? "symbol-switch is-on" : "symbol-switch"}>
      <input
        {...inputProps}
        id={id}
        type="checkbox"
        role="switch"
        checked={checked}
        disabled={disabled}
        onChange={(event) => onChange?.(event, event.target.checked)}
      />
      <span className="symbol-switch-thumb" />
    </span>
  );
}
