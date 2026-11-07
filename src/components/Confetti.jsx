const COLORS = ['#10b981', '#14b8a6', '#84cc16', '#f59e0b', '#06b6d4', '#f472b6', '#facc15'];
const PIECES = 42;

// คำนวณตำแหน่งกระดาษแบบกำหนดตายตัวจาก index (ไม่ใช้ Math.random เพื่อให้ render ซ้ำได้ผลเหมือนเดิม)
const pieces = Array.from({ length: PIECES }, (_, i) => {
  const angle = (i / PIECES) * Math.PI * 2 + (i % 3) * 0.35;
  const distance = 140 + ((i * 37) % 120);
  return {
    color: COLORS[i % COLORS.length],
    dx: `${Math.round(Math.cos(angle) * distance)}px`,
    dy: `${Math.round(Math.sin(angle) * distance + 160)}px`,
    rot: `${(i * 73) % 720 - 360}deg`,
    delay: `${(i % 6) * 40}ms`,
    shape: i % 3 === 0 ? 'rounded-full size-2.5' : i % 3 === 1 ? 'h-3.5 w-2 rounded-sm' : 'h-2 w-3 rounded-[2px]',
  };
});

/**
 * พลุกระดาษฉลองความสำเร็จ (ตกแต่งอย่างเดียว)
 * เปลี่ยน key เพื่อเล่นซ้ำ — ผู้ที่ตั้งค่าลดการเคลื่อนไหวจะไม่เห็นการเคลื่อนไหวนี้
 */
export default function Confetti() {
  return (
    <div className="pointer-events-none fixed inset-x-0 top-1/3 z-[55] flex justify-center" aria-hidden="true">
      {pieces.map((piece, index) => (
        <span
          key={index}
          className={`absolute opacity-0 ${piece.shape}`}
          style={{
            backgroundColor: piece.color,
            '--dx': piece.dx,
            '--dy': piece.dy,
            '--rot': piece.rot,
            animation: `confetti 1.4s cubic-bezier(0.15, 0.7, 0.3, 1) ${piece.delay} forwards`,
          }}
        />
      ))}
    </div>
  );
}
