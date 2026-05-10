interface StepperRangeProps {
  label: string;
  min: number;
  max: number;
  value: number;
  setValue: (n: number) => void;
  activeColor?: "blue" | "gray";
}

export function StepperRange({
  label,
  min,
  max,
  value,
  setValue,
  activeColor = "gray",
}: StepperRangeProps) {
  const ringClass = activeColor === "blue" ? "focus:ring-blue-500" : "focus:ring-gray-500";
  const accentClass = activeColor === "blue" ? "accent-blue-800" : "accent-gray-800";

  return (
    <div>
      <div className="flex items-center justify-between mb-2">
        <div className="text-sm font-semibold text-gray-700">{label}:</div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => setValue(Math.max(min, value - 1))}
            className="w-8 h-8 border rounded-full text-lg text-gray-700 hover:bg-gray-100 transition"
            disabled={value <= min}
          >
            −
          </button>
          <input
            type="number"
            value={value}
            min={min}
            max={max}
            onChange={(e) =>
              setValue(Math.min(max, Math.max(min, Number(e.target.value || min))))
            }
            className={`w-16 text-center border rounded-lg py-1 text-sm ${ringClass}`}
          />
          <button
            onClick={() => setValue(Math.min(max, value + 1))}
            className="w-8 h-8 border rounded-full text-lg text-gray-700 hover:bg-gray-100 transition"
            disabled={value >= max}
          >
            +
          </button>
        </div>
      </div>
      <input
        type="range"
        className={`w-full h-1 bg-gray-200 rounded-lg appearance-none cursor-pointer range-sm ${accentClass}`}
        min={min}
        max={max}
        value={value}
        onChange={(e) => setValue(Number(e.target.value))}
      />
    </div>
  );
}
