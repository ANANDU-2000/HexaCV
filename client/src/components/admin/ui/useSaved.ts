import { toast } from "sonner";
import { trpc } from "@/lib/trpc";

/** What every admin change does once the server answers: say so, and read the page again. */
export function useSaved() {
  const utils = trpc.useUtils();
  return <T,>(message: string | ((result: T) => string)) => ({
    onSuccess: (result: T) => {
      toast.success(typeof message === "string" ? message : message(result));
      void utils.admin.invalidate();
    },
    onError: (error: { message: string }) => void toast.error(error.message),
  });
}
