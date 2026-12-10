"use server";

import { actionResult } from "@/server/actions/result";
import { optionalText, parseParcelWeight, requiredText } from "@/models/validation";
import { getDashboard, getParcel, getParcelList, getRole, registerParcelRecord, assignRoleRecord, assignDeliveryRecord, updateDeliveryRecord, confirmParcelReceivedRecord, cancelCustomerParcelRecord } from "@/server/data/parcels";
import { requireSession } from "@/server/data/session";
import { createClient } from "@/utils/supabase/server";
import { parseParcelStatus, type Parcel, type RegisterParcelInput, type TrackingEvent } from "@/models/parcel";

export async function loadDashboard() {
  return actionResult(async () => {
    const { client, user } = await requireSession();
    return getDashboard(client, user.id);
  });
}

export async function loadParcelList() {
  return actionResult(async () => {
    const { client, user } = await requireSession();
    return getParcelList(client, user.id);
  });
}

// Masked, read-only lookup for signed-out visitors; never exposes confirm or contact details.
export async function loadPublicParcel(trackingNumber: string) {
  return actionResult(async () => {
    const number = requiredText(trackingNumber, "Tracking number", 30);
    const client = await createClient();
    const { data, error } = await client.rpc("get_public_parcel_tracking", { p_tracking_number: number });
    if (error) throw new Error(error.message);
    const result = data as {
      parcel: Pick<Parcel, "tracking_number" | "recipient_name" | "created_at" | "preferred_delivery_date" | "preferred_delivery_time"> & { current_status: string };
      events: (Pick<TrackingEvent, "tracking_id" | "created_at"> & { status: string })[];
    } | null;
    if (!result) return { parcel: null, events: [] };
    return {
      parcel: {
        tracking_number: result.parcel.tracking_number,
        recipient_name: result.parcel.recipient_name,
        current_status: parseParcelStatus(result.parcel.current_status),
        created_at: result.parcel.created_at,
        preferred_delivery_date: result.parcel.preferred_delivery_date,
        preferred_delivery_time: result.parcel.preferred_delivery_time,
      },
      events: result.events.map((event) => ({
        tracking_id: event.tracking_id,
        status: parseParcelStatus(event.status),
        location: null,
        remarks: null,
        created_at: event.created_at,
      })),
    };
  });
}

export async function loadParcel(trackingNumber: string) {
  return actionResult(async () => {
    const number = requiredText(trackingNumber, "Tracking number", 30);
    const { client, user } = await requireSession();
    return getParcel(client, user.id, number);
  });
}

export async function registerParcel(input: RegisterParcelInput) {
  return actionResult(async () => {
    if (!input || typeof input !== "object") throw new Error("Parcel details are required.");
    const name = requiredText(input.recipientName, "Recipient name", 100);
    const phone = requiredText(input.recipientPhone, "Recipient phone", 20);
    const pickup = requiredText(input.pickupAddress, "Pickup address");
    const delivery = requiredText(input.deliveryAddress, "Delivery address");
    const description = optionalText(input.description, "Description", 255);
    const weight = parseParcelWeight(input.weight);
    const { client, user } = await requireSession();
    if (await getRole(client, user.id) !== "CUSTOMER") throw new Error("Only customers can register parcels.");
    return registerParcelRecord(client, {
      p_recipient_name: name, p_recipient_phone: phone, p_pickup_address: pickup,
      p_delivery_address: delivery, p_weight: weight, ...(description ? { p_description: description } : {}),
    });
  });
}

export async function assignRole(userId: string, role: string, staffNumber: string) {
  return actionResult(async () => {
    const id = requiredText(userId, "Account", 100);
    if (role !== "ADMIN" && role !== "DELIVERY") throw new Error("Choose a valid account role.");
    const staff = role === "DELIVERY" ? requiredText(staffNumber, "Staff number", 30) : undefined;
    const { client, user } = await requireSession();
    if (await getRole(client, user.id) !== "ADMIN") throw new Error("Only administrators can change roles.");
    await assignRoleRecord(client, { p_user_id: id, p_role: role, ...(staff ? { p_staff_number: staff } : {}) });
  });
}

export async function assignDelivery(trackingNumber: string, courierId: string) {
  return actionResult(async () => {
    const number = requiredText(trackingNumber, "Tracking number", 30);
    const courier = requiredText(courierId, "Courier", 100);
    const { client, user } = await requireSession();
    if (await getRole(client, user.id) !== "ADMIN") throw new Error("Only administrators can assign deliveries.");
    await assignDeliveryRecord(client, { p_tracking_number: number, p_personnel_id: courier });
  });
}

export async function updateDeliveryStatus(trackingNumber: string, nextStatus: string, location: string, remarks: string) {
  return actionResult(async () => {
    const number = requiredText(trackingNumber, "Tracking number", 30);
    const status = parseParcelStatus(requiredText(nextStatus, "Status", 50));
    if (status === "RECEIVED") throw new Error("Only customers and administrators can confirm receipt.");
    const place = optionalText(location, "Location", 200);
    const note = optionalText(remarks, "Remarks", 500);
    if (status === "FAILED_DELIVERY" && !note) throw new Error("A reason is required for a failed delivery.");
    const { client, user } = await requireSession();
    if (await getRole(client, user.id) !== "DELIVERY") throw new Error("Only couriers can update deliveries.");
    await updateDeliveryRecord(client, {
      p_tracking_number: number, p_next_status: status,
      ...(place ? { p_location: place } : {}), ...(note ? { p_remarks: note } : {}),
    });
  });
}

export async function confirmParcelReceived(trackingNumber: string) {
  return actionResult(async () => {
    const number = requiredText(trackingNumber, "Tracking number", 30);
    const { client, user } = await requireSession();
    const role = await getRole(client, user.id);
    if (role !== "CUSTOMER" && role !== "ADMIN") throw new Error("Only customers and administrators can confirm receipt.");
    await confirmParcelReceivedRecord(client, number);
  });
}

export async function cancelCustomerParcel(trackingNumber: string) {
  return actionResult(async () => {
    const number = requiredText(trackingNumber, "Tracking number", 30);
    const { client, user } = await requireSession();
    if (await getRole(client, user.id) !== "CUSTOMER") throw new Error("Only customers can cancel parcels.");
    await cancelCustomerParcelRecord(client, number);
  });
}
