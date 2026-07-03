/**
 * Real contact resolution using the device's address book. Used so that
 * "llama a mi hermano" or "mándale un mensaje a Ana" can resolve to an
 * actual phone number instead of failing.
 */

import * as Contacts from "expo-contacts";

export async function findContactNumber(name: string): Promise<string | null> {
  const trimmed = name.trim();
  if (!trimmed) return null;

  const { status } = await Contacts.requestPermissionsAsync();
  if (status !== "granted") return null;

  const { data } = await Contacts.getContactsAsync({
    fields: [Contacts.Fields.PhoneNumbers],
    name: trimmed,
  });

  const match = data.find((c) => c.phoneNumbers && c.phoneNumbers.length > 0);
  const number = match?.phoneNumbers?.[0]?.number;
  return number ? number.replace(/\s|-/g, "") : null;
}
