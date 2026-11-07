import { useEffect, useRef, useState } from 'react';

const prefersReducedMotion = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;

/** ตัวเลขวิ่งจากค่าที่แสดงอยู่ไปยังค่าใหม่ (ตกแต่งเท่านั้น ค่าจริงมาจาก state กลาง) */
export function useCountUp(target, duration = 900) {
  const [value, setValue] = useState(() => (prefersReducedMotion() ? target : 0));
  // เก็บค่าที่แสดงอยู่ล่าสุด เพื่อให้วิ่งต่อจากจุดเดิมเมื่อ target เปลี่ยน (และปลอดภัยกับ StrictMode)
  const shownRef = useRef(value);

  useEffect(() => {
    const from = shownRef.current;
    let frame;
    const start = performance.now();
    const tick = (now) => {
      const t = prefersReducedMotion() ? 1 : Math.min(1, (now - start) / duration);
      const next = Math.round(from + (target - from) * (1 - (1 - t) ** 3));
      shownRef.current = next;
      setValue(next);
      if (t < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [target, duration]);

  return value;
}
