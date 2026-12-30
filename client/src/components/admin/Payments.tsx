import { toast } from "sonner";
import { trpc } from "@/lib/trpc";
import { Badge } from "@/shared/ui/badge";
import { money, ReasonAction, State, Table, when } from "./parts";

export default function Payments() {
  const utils = trpc.useUtils();
  const query = trpc.admin.payments.useQuery();
  const refund = trpc.admin.refundPayment.useMutation({
    onSuccess: data => {
      toast.success(
        data.duplicate
          ? "Already refunded."
          : "Refunded. That pass was removed."
      );
      void utils.admin.invalidate();
    },
    onError: error => toast.error(error.message),
  });
  return (
    <State
      query={query}
      empty={query.data?.length === 0 && "No checkouts yet."}
    >
      <Table
        caption="Checkouts"
        head={["Person", "Amount", "Status", "Pass", "When", "References", ""]}
        rows={(query.data ?? []).map(order => ({
          id: order.id,
          cells: [
            order.email ?? order.userId,
            money(order.amountPaise),
            <Badge
              variant={
                order.status === "verified"
                  ? "success"
                  : order.status === "failed"
                    ? "danger"
                    : "neutral"
              }
              className="capitalize"
            >
              {order.status}
            </Badge>,
            `${order.days} days, ${order.credits} credits`,
            when(order.createdAt),
            <>
              <span className="block">{order.razorpayOrderId}</span>
              {order.razorpayPaymentId && (
                <span className="block">{order.razorpayPaymentId}</span>
              )}
            </>,
            order.status === "verified" && (
              <ReasonAction
                label="Refund"
                destructive
                pending={refund.isPending}
                onConfirm={reason =>
                  refund.mutate({ paymentOrderId: order.id, reason })
                }
              />
            ),
          ],
        }))}
      />
    </State>
  );
}
