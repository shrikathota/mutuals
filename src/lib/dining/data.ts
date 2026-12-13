import "server-only";
import { notFound } from "next/navigation";
import { z } from "zod";
import type { MemberClient } from "@/lib/profile/data";

export async function readRestaurants(client: MemberClient, filters: { city_filter?: string; kind_filter?: string }) {
  const { data, error } = await client.rpc("restaurant_catalog", filters);
  if (error) throw new Error("Could not load restaurants.");
  return data;
}

export async function readRestaurantCities(client: MemberClient) {
  const { data, error } = await client.rpc("restaurant_cities");
  if (error) throw new Error("Could not load restaurant cities.");
  return data.map((row) => row.city);
}

export async function readRestaurant(client: MemberClient, id: string) {
  if (!z.uuid().safeParse(id).success) notFound();
  const { data, error } = await client.rpc("restaurant_catalog", { target_id: id }).maybeSingle();
  if (error) throw new Error("Could not load this restaurant.");
  if (!data) notFound();
  return data;
}

export async function readSlots(client: MemberClient, restaurant: string, date: string) {
  const { data, error } = await client.rpc("restaurant_slots", { target_restaurant: restaurant, target_date: date });
  if (error) throw new Error("Could not load reservation times.");
  return data;
}

export async function readReservations(client: MemberClient) {
  const { data, error } = await client.rpc("my_restaurant_reservations");
  if (error) throw new Error("Could not load your reservations.");
  return data;
}
