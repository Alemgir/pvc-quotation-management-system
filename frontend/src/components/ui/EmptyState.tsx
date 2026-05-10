interface EmptyStateProps {
  title: string;
  text?: string;
  icon?: string;
}

export function EmptyState({ title, text, icon = "🤷‍♂️" }: EmptyStateProps) {
  return (
    <div className="border border-dashed border-gray-300 rounded-xl p-4 bg-gray-50 text-center">
      <div className="text-3xl mb-2">{icon}</div>
      <div className="font-bold text-lg text-gray-800">{title}</div>
      {text && <p className="text-sm text-gray-600 mt-1">{text}</p>}
    </div>
  );
}
