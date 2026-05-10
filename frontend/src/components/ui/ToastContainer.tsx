import type { Toast } from "../../hooks/useToast";

interface ToastContainerProps {
  toasts: Toast[];
}

export function ToastContainer({ toasts }: ToastContainerProps) {
  if (toasts.length === 0) return null;

  return (
    <div className="fixed inset-x-0 bottom-24 md:bottom-8 md:right-8 md:left-auto z-[60] flex flex-col items-center md:items-end gap-2 pointer-events-none md:w-auto md:max-w-md px-4">
      {toasts.map((toast) => {
        const styles = {
          success: "bg-green-100 text-green-800 border-green-300",
          error: "bg-red-100 text-red-800 border-red-300",
          info: "bg-blue-100 text-blue-800 border-blue-300",
          warning: "bg-amber-100 text-amber-800 border-amber-300",
        };

        return (
          <div
            key={toast.id}
            className={`pointer-events-auto rounded-xl px-4 py-3 text-sm shadow-lg border backdrop-blur-sm animate-[slideIn_.3s_ease] ${styles[toast.type]}`}
          >
            {toast.message}
          </div>
        );
      })}
      <style>{`@keyframes slideIn{from{transform:translateY(100%);opacity:0}to{transform:translateY(0);opacity:1}}`}</style>
    </div>
  );
}
