import { toast } from "sonner";
import { trpc } from "@/lib/trpc";
import { Card, money, muted, ReasonAction, State, when } from "./parts";

export default function Payments() {
  const utils = trpc.useUtils();
  const query = trpc.admin.payments.useQuery();
  const refund = trpc.admin.refundPayment.useMutation({
    onSuccess: data => {
      toast.success(data.duplicate ? "Already refunded." : "Refunded. That pass was removed.");
      void utils.admin.invalidate();
    },
    onError: error => toast.error(error.message),
  });
  return (
    <State query={query} empty={query.data?.length === 0 && "No checkouts yet."}>
      <ul className="space-y-3">
        {query.data?.map(order => (
          <li key={order.id}>
            <Card>
              <p className="font-semibold">{money(order.amountPaise)} · {order.status}</p>
              <p className="break-all text-sm">{order.email ?? order.userId}</p>
              <p className={muted}>{when(order.createdAt)} · {order.days} days, {order.credits} credits</p>
              <p className="break-all text-xs text-muted-foreground">
                Order {order.razorpayOrderId}{order.razorpayPaymentId && ` · payment ${order.razorpayPaymentId}`}
              </p>
              {order.status === "verified" && (
                <div className="mt-3">
                  <ReasonAction label="Refund" destructive pending={refund.isPending} onConfirm={reason => refund.mutate({ paymentOrderId: order.id, reason })} />
                </div>
              )}
            </Card>
          </li>
        ))}
      </ul>
    </State>
  );
}
