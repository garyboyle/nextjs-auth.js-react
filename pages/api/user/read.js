import { getSession } from "../../../src/lib/auth";
import { findUserByEmail } from "../../../src/lib/db";

// Returns the signed-in user's own profile.
export default async function handler(req, res) {
  if (req.method !== "GET") {
    res.setHeader("Allow", "GET");
    return res.status(405).json({ error: "Method not allowed" });
  }

  const session = await getSession(req, res);
  if (!session) return res.status(401).json({ error: "Not signed in" });

  const user = await findUserByEmail(session.user.email);
  if (!user) return res.status(404).json({ error: "User not found" });

  const { email, name, maxDrinkingDays, drinkingDaysSoFar } = user;
  res.status(200).json({ email, name, maxDrinkingDays, drinkingDaysSoFar });
}
