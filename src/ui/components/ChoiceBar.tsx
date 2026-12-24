import { useLayoutEffect, useRef, useState, type ReactNode } from "react";
import ToggleButton from "@mui/material/ToggleButton";
import ToggleButtonGroup from "@mui/material/ToggleButtonGroup";
import { text } from "../../text";

/** One full-width choice. Selecting an option clears the others. */
export function ChoiceBar<T extends string>(props: {
  label: string;
  value: T;
  options: { value: T; label: string; icon?: ReactNode; count?: number }[];
  onChange: (value: T) => void;
  className?: string;
}) {
  const groupRef = useRef<HTMLDivElement>(null);
  const placed = useRef(false);
  const [moving, setMoving] = useState(false);
  const [frame, setFrame] = useState({ x: 0, y: 0, w: 0, h: 0 });
  const signature = props.options.map((option) => `${option.value}:${option.label}`).join("\0");

  useLayoutEffect(() => {
    const group = groupRef.current;
    if (!group) return;
    const place = () => {
      const selected = group.querySelector<HTMLElement>("[aria-pressed='true']");
      if (!selected) return;
      const groupBox = group.getBoundingClientRect();
      const box = selected.getBoundingClientRect();
      const inset = 0;
      setFrame({
        x: box.left - groupBox.left + inset,
        y: box.top - groupBox.top + inset,
        w: Math.max(0, box.width - inset * 2),
        h: Math.max(0, box.height - inset * 2),
      });
    };
    place();
    if (!placed.current) {
      placed.current = true;
      requestAnimationFrame(() => setMoving(true));
    }
    window.addEventListener("resize", place);
    return () => window.removeEventListener("resize", place);
  }, [props.value, signature]);

  return (
    <ToggleButtonGroup
      ref={groupRef}
      className={props.className ? `choice-bar ${props.className}` : "choice-bar"}
      exclusive
      fullWidth
      value={props.value}
      aria-label={props.label}
      onChange={(_, value: T | null) => {
        if (value) props.onChange(value);
      }}
    >
      <span
        className={moving ? "choice-fill is-moving" : "choice-fill"}
        aria-hidden="true"
        style={{ width: frame.w, height: frame.h, transform: `translate(${frame.x}px, ${frame.y}px)` }}
      />
      <span
        className={moving ? "choice-indicator is-moving" : "choice-indicator"}
        aria-hidden="true"
        style={{ width: frame.w, height: frame.h, transform: `translate(${frame.x}px, ${frame.y}px)` }}
      />
      {props.options.map((option) => (
        <ToggleButton
          key={option.value}
          value={option.value}
          aria-label={option.count === undefined ? undefined : text.actions.choiceCount(option.label, option.count)}
        >
          {option.icon}
          {option.count === undefined ? (
            <span className="choice-label">{option.label}</span>
          ) : (
            <span className="choice-copy">
              <span className="choice-count">{option.count}</span>
              <span className="choice-label">{option.label}</span>
            </span>
          )}
        </ToggleButton>
      ))}
    </ToggleButtonGroup>
  );
}
