import { useEffect, useRef } from "react";
import { text } from "../../text";
import { createWaitSvg, drawWaitFigure, type WaitKind } from "../waitFigures";

function reducedMotion() {
  return typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;
}

export function WaitFigure({ kind }: { kind: WaitKind }) {
  const host = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const node = host.current;
    if (!node) return;
    const svg = createWaitSvg(node);
    const start = performance.now();
    let frame = 0;
    const paint = (now: number) => {
      const still = reducedMotion() || kind === "empty-crate";
      drawWaitFigure(svg, kind, still ? 0 : (now - start) / 1000);
      if (!still) frame = requestAnimationFrame(paint);
    };
    paint(start);
    return () => cancelAnimationFrame(frame);
  }, [kind]);

  return (
    <div
      ref={host}
      className="wait-figure"
      role="img"
      aria-label={text.wait[kind]}
    />
  );
}
