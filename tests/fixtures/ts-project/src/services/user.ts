import { db } from "../db/schema.js";

// TODO: Add pagination
export async function getUsers() {
  return db.select().from("users");
}

export async function createUser(data: { email: string; name: string }) {
  return db.insert("users").values(data);
}
