import type { Metadata } from "next";

import PaymentDesk from "./PaymentDesk";

export const metadata: Metadata = {
  title: "Payment and refund desk",
  description: "Create payment requests, follow their status, and handle cancellation and refund requests.",
};

export default function PaymentsPage() {
  return <PaymentDesk />;
}
