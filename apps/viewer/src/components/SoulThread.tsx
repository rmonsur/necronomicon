"use client";

import { useEffect, useState } from "react";

interface Props {
  /** DOM id of the LOCKED spec card the thread starts from. */
  fromId: string;
  /** 1-based source line the thread ends at. Line elements use the id `code-line-<n>`. */
  toLine: number;
}

interface Points {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
}

function measure(fromId: string, toLine: number): Points | undefined {
  const from = document.getElementById(fromId);
  const to = document.getElementById(`code-line-${toLine}`);
  if (!from || !to) return undefined;
  const a = from.getBoundingClientRect();
  const b = to.getBoundingClientRect();
  return { x1: a.right, y1: a.top + a.height / 2, x2: b.left + 48, y2: b.top + b.height / 2 };
}

/** 1.5px Bezier tether from a spec card to its anchored code line, crimson to brass. */
export function SoulThread({ fromId, toLine }: Props) {
  const [points, setPoints] = useState<Points | undefined>();

  useEffect(() => {
    const update = (): void => setPoints(measure(fromId, toLine));
    update();
    const frame = requestAnimationFrame(update);
    window.addEventListener("resize", update);
    window.addEventListener("scroll", update, true);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("resize", update);
      window.removeEventListener("scroll", update, true);
    };
  }, [fromId, toLine]);

  if (!points) return null;
  const mid = (points.x1 + points.x2) / 2;
  const d = `M ${points.x1} ${points.y1} C ${mid} ${points.y1}, ${mid} ${points.y2}, ${points.x2} ${points.y2}`;
  return (
    <svg className="soul-thread" data-testid="soul-thread" aria-hidden="true">
      <defs>
        <linearGradient
          id="thread-gradient"
          gradientUnits="userSpaceOnUse"
          x1={points.x1}
          y1="0"
          x2={points.x2}
          y2="0"
        >
          <stop offset="0" stopColor="#E11D48" />
          <stop offset="1" stopColor="#6B5B40" />
        </linearGradient>
      </defs>
      <path d={d} stroke="url(#thread-gradient)" />
      <circle cx={points.x1} cy={points.y1} r="3" fill="#E11D48" />
      <circle cx={points.x2} cy={points.y2} r="3" fill="#6B5B40" />
    </svg>
  );
}
