// Runs once, the first time the mongo container starts with an empty data volume.
// The `goals` database matches the database in MONGODB_URI in .env.
db = db.getSiblingDB("goals");

db.users.updateOne(
  { email: "gary@shayoo.ie" },
  {
    $setOnInsert: {
      email: "gary@shayoo.ie",
      name: "Gary",
      maxDrinkingDays: 50,
      drinkingDaysSoFar: 0,
    },
  },
  { upsert: true }
);
