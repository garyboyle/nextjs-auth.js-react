import { getSession } from "../../../src/lib/auth";
import { getUsers } from "../../../src/lib/db";
import { parseCounters } from "../../../src/lib/validation";

// Saves the signed-in user's two counters as absolute values (JSON body), used
// by the +/- buttons on the home page. Only the session decides whose record changes.
export default async function handler(req, res) {
  if (req.method !== "PUT") {
    res.setHeader("Allow", "PUT");
    return res.status(405).json({ error: "Method not allowed" });
  }

  const session = await getSession(req, res);
  if (!session) return res.status(401).json({ error: "Not signed in" });

  const result = parseCounters(req.body);
  if (result.error) return res.status(400).json({ error: result.error });

  const users = await getUsers();
  await users.updateOne({ email: session.user.email }, { $set: result.value });

  res.status(200).json(result.value);
}
