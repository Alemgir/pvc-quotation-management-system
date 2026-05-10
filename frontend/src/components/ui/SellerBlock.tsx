interface SellerBlockProps {
  title: string;
  children: React.ReactNode;
}

export function SellerBlock({ title, children }: SellerBlockProps) {
  return (
    <div className="border border-gray-200 rounded-xl p-4 bg-gray-50">
      <div className="font-semibold text-sm mb-3 text-gray-800">{title}</div>
      {children}
    </div>
  );
}
