import { getUsers } from "../../../src/lib/db";

export default async function handler(req, res) {
  const users = await getUsers();

  const { name, maxDrinkingDays, drinkingDaysSoFar } = req.body;

  await users.updateOne(
    { email: "gary@shayoo.ie" },
    { $set: { name, maxDrinkingDays, drinkingDaysSoFar } }
  );

  res.redirect("/");
}
