import { getDb } from "@/db";
import { users } from "@/db/schema";

const TEST_USER = {
  id: "test-user",
  name: "Test User",
  email: "test@example.com",
};

/**
 * The signed-in user's id. There is no sign-in yet, so everyone shares one
 * test user. Replace the body with a session lookup when auth is added.
 */
export async function getCurrentUserId(): Promise<string> {
  getDb().insert(users).values(TEST_USER).onConflictDoNothing().run();
  return TEST_USER.id;
}
