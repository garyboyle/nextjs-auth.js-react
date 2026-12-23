import { getUsers } from "../../../src/lib/db";

export default async function handler(req, res) {
  const users = await getUsers();
  const user = await users.findOne({ email: "gary@shayoo.ie" });

  res.statusCode = 200;
  res.setHeader("Content-Type", "application/json");
  res.end(JSON.stringify(user));
}
