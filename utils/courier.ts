import type { ParcelStatus } from "./supabase/parcel-types";
import type { MapLocation } from "../models/shipping";

export function courierDestination(status: ParcelStatus, pickup: string, delivery: string) {
  return status === "REGISTERED" ? pickup : delivery;
}

export function googleDirectionsUrl(address: string) {
  if (!address.trim()) return "";
  return `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(address)}&travelmode=driving`;
}

export function canFailDelivery(status: ParcelStatus) {
  return status === "PICKED_UP" || status === "IN_TRANSIT" || status === "OUT_FOR_DELIVERY";
}

export function parcelMapLocation(latitude: number | null, longitude: number | null, address: string): MapLocation | null {
  if (latitude !== null && longitude !== null && Number.isFinite(latitude) && Number.isFinite(longitude) &&
      Math.abs(latitude) <= 90 && Math.abs(longitude) <= 180) {
    return { latitude, longitude };
  }
  const match = /^\s*(-?\d{1,2}(?:\.\d+)?)\s*,\s*(-?\d{1,3}(?:\.\d+)?)\s*$/.exec(address);
  if (!match) return null;
  const lat = Number(match[1]);
  const lng = Number(match[2]);
  return Math.abs(lat) <= 90 && Math.abs(lng) <= 180 ? { latitude: lat, longitude: lng } : null;
}
