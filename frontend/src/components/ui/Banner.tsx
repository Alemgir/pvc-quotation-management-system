interface BannerProps {
  type: "info" | "warn" | "error" | "success";
  text: string;
}

export function Banner({ type, text }: BannerProps) {
  const styles = {
    info: "bg-blue-50 text-blue-800 border-blue-200",
    warn: "bg-amber-50 text-amber-800 border-amber-200",
    error: "bg-red-50 text-red-800 border-red-200",
    success: "bg-green-50 text-green-800 border-green-200",
  } as const;

  return (
    <div className={`mt-3 border rounded-xl px-4 py-3 text-sm font-medium ${styles[type]}`}>
      {text}
    </div>
  );
}
