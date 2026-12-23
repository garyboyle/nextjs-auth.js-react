import { getSession } from "../../../src/lib/auth";
import { getUsers } from "../../../src/lib/db";
import { parseProfile } from "../../../src/lib/validation";

// Saves the signed-in user's own profile from the /editUser form. Only the
// session's email decides whose record is updated; any email in the body is ignored.
export default async function handler(req, res) {
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).json({ error: "Method not allowed" });
  }

  const session = await getSession(req, res);
  if (!session) return res.status(401).json({ error: "Not signed in" });

  const result = parseProfile(req.body);
  if (result.error) {
    return res.redirect(303, `/editUser?error=${result.error}`);
  }

  const users = await getUsers();
  await users.updateOne({ email: session.user.email }, { $set: result.value });

  res.redirect(303, "/");
}
