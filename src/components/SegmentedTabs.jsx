/** แถบตัวกรองแบบปุ่มกด (ใช้ aria-pressed เพื่อบอกสถานะที่เลือก) */
export default function SegmentedTabs({ options, value, onChange, label }) {
  return (
    <div role="group" aria-label={label} className="glass flex gap-1 overflow-x-auto rounded-2xl p-1.5">
      {options.map((option) => {
        const selected = option.id === value;
        return (
          <button
            key={option.id}
            type="button"
            aria-pressed={selected}
            onClick={() => onChange(option.id)}
            className={`min-h-10 flex-1 whitespace-nowrap rounded-xl px-3 text-sm transition-all duration-300 ${
              selected ? 'btn-gradient font-medium text-white' : 'text-muted hover:bg-primary-light/60 hover:text-ink'
            }`}
          >
            {option.label}
            {typeof option.count === 'number' && (
              <span className={`ml-1 text-xs ${selected ? 'text-white/80' : 'text-muted'}`}>({option.count})</span>
            )}
          </button>
        );
      })}
    </div>
  );
}
