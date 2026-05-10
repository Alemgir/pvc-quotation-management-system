interface ChipSelectProps<T extends string> {
  label: string;
  value: T;
  onChange: (v: T) => void;
  options: T[];
  renderOpt?: (v: T) => React.ReactNode;
  renderLabel?: (v: T) => string;
  activeClass?: string;
}

export function ChipSelect<T extends string>({
  label,
  value,
  onChange,
  options,
  renderOpt,
  renderLabel,
  activeClass,
}: ChipSelectProps<T>) {
  const activeCls = activeClass || "bg-gray-900 text-white border-gray-900 shadow-md";

  return (
    <div>
      <div className="text-sm font-semibold text-gray-700 mb-2">{label}</div>
      <div className="flex gap-2 overflow-x-auto pb-1 -mx-2 px-2">
        {options.map((opt) => {
          const active = String(value) === String(opt);
          const displayLabel = renderLabel ? renderLabel(opt) : String(opt);

          return (
            <button
              key={String(opt)}
              onClick={() => onChange(opt)}
              className={`min-w-fit flex-shrink-0 px-3 py-2 text-sm rounded-full border transition-all ${
                active ? activeCls : "bg-gray-100 text-gray-700 hover:bg-gray-200"
              }`}
              title={String(opt)}
            >
              {renderOpt && <span className="mr-1 align-middle">{renderOpt(opt)}</span>}
              <span className="align-middle">{displayLabel}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
