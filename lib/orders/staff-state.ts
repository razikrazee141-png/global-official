import type {
  FulfillmentStatus,
  OrderStatus,
  OrderStaffState,
  PaymentStatus,
} from "@/types/database";

export interface StaffStateMeta {
  value: OrderStaffState;
  label: string;
  badgeVariant: "default" | "success" | "warning" | "danger" | "neutral" | "dark";
}

export const STAFF_ORDER_STATES: readonly StaffStateMeta[] = [
  { value: "order_confirmed", label: "Order Confirmed", badgeVariant: "default" },
  { value: "printed", label: "Printed", badgeVariant: "dark" },
  { value: "payment_pending", label: "Payment Pending", badgeVariant: "warning" },
  { value: "dispatched", label: "Dispatched", badgeVariant: "neutral" },
  { value: "delivered", label: "Delivered", badgeVariant: "success" },
] as const;

export const STAFF_STATE_LABEL_MAP: Record<OrderStaffState, string> = {
  order_confirmed: "Order Confirmed",
  printed: "Printed",
  payment_pending: "Payment Pending",
  dispatched: "Dispatched",
  delivered: "Delivered",
};

export interface StaffOrderView {
  id: string;
  order_number: string;
  staff_state: OrderStaffState;
  staff_state_label: string;
  updated_at: string;
}

export function deriveOrderStaffState(order: {
  order_status: OrderStatus | string;
  fulfillment_status: FulfillmentStatus | string;
  payment_status: PaymentStatus | string;
}): OrderStaffState {
  if (order.fulfillment_status === "delivered" || order.order_status === "completed") {
    return "delivered";
  }
  if (
    order.fulfillment_status === "shipped" ||
    order.fulfillment_status === "out_for_delivery"
  ) {
    return "dispatched";
  }
  if (order.order_status === "on_hold" && order.payment_status === "pending") {
    return "payment_pending";
  }
  if (order.order_status === "ready" || order.order_status === "quality_check") {
    return "printed";
  }
  if (order.order_status === "confirmed" || order.order_status === "production") {
    return "order_confirmed";
  }
  if (order.payment_status === "pending") {
    return "payment_pending";
  }
  return "order_confirmed";
}

export function getStaffStateDbPatch(state: OrderStaffState): {
  order_status?: OrderStatus;
  fulfillment_status?: FulfillmentStatus;
  payment_status?: PaymentStatus;
} {
  switch (state) {
    case "order_confirmed":
      return {
        order_status: "confirmed",
        fulfillment_status: "pending",
      };
    case "printed":
      return {
        order_status: "ready",
        fulfillment_status: "packed",
      };
    case "payment_pending":
      return {
        order_status: "on_hold",
        fulfillment_status: "pending",
        payment_status: "pending",
      };
    case "dispatched":
      return {
        fulfillment_status: "shipped",
      };
    case "delivered":
      return {
        order_status: "completed",
        fulfillment_status: "delivered",
      };
  }
}

export function toStaffOrderView(order: {
  id: string;
  order_number: string;
  order_status: OrderStatus | string;
  fulfillment_status: FulfillmentStatus | string;
  payment_status: PaymentStatus | string;
  updated_at: string;
}): StaffOrderView {
  const staffState = deriveOrderStaffState(order);
  return {
    id: order.id,
    order_number: order.order_number,
    staff_state: staffState,
    staff_state_label: STAFF_STATE_LABEL_MAP[staffState],
    updated_at: order.updated_at,
  };
}
