import type { Parcel, TrackingEvent } from "@/models/parcel";

export const demoParcelsEnabled = true;

export const demoParcels: Parcel[] = [
  {
    parcel_id: 1,
    tracking_number: "DEMO-0001",
    customer_id: "demo",
    recipient_name: "Alex Example",
    recipient_phone: "000-000-0000",
    pickup_address: "Example City",
    delivery_address: "Sample Town",
    pickup_latitude: null,
    pickup_longitude: null,
    delivery_latitude: null,
    delivery_longitude: null,
    description: "Books",
    weight: 1.5,
    current_status: "IN_TRANSIT",
    created_at: "2026-11-25T09:00:00Z",
    preferred_delivery_date: null,
    preferred_delivery_time: null,
    payment_preference: null,
  },
  {
    parcel_id: 2,
    tracking_number: "DEMO-0002",
    customer_id: "demo",
    recipient_name: "Taylor Example",
    recipient_phone: "000-000-0000",
    pickup_address: "Sample Town",
    delivery_address: "Example City",
    pickup_latitude: null,
    pickup_longitude: null,
    delivery_latitude: null,
    delivery_longitude: null,
    description: "Clothing",
    weight: 0.8,
    current_status: "DELIVERED",
    created_at: "2026-10-12T10:00:00Z",
    preferred_delivery_date: null,
    preferred_delivery_time: null,
    payment_preference: null,
  },
];

export const demoTrackingHistory: Record<string, TrackingEvent[]> = {
  "DEMO-0001": [
    { tracking_id: 1, status: "REGISTERED", location: "Example City", remarks: "Example parcel registered.", created_at: "2026-11-25T09:00:00Z" },
    { tracking_id: 2, status: "PICKED_UP", location: "Example City", remarks: "Example parcel collected.", created_at: "2026-11-26T09:00:00Z" },
    { tracking_id: 3, status: "IN_TRANSIT", location: "Sample depot", remarks: "Example parcel is on its way.", created_at: "2026-11-27T09:00:00Z" },
  ],
  "DEMO-0002": [
    { tracking_id: 4, status: "REGISTERED", location: "Sample Town", remarks: "Example parcel registered.", created_at: "2026-10-12T10:00:00Z" },
    { tracking_id: 5, status: "DELIVERED", location: "Example City", remarks: "Example parcel delivered.", created_at: "2026-10-14T10:00:00Z" },
  ],
};
