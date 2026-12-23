import clientPromise from "./mongodb";

// The database name comes from the path in MONGODB_URI (e.g. .../goals)
export async function getUsers() {
  const client = await clientPromise;
  return client.db().collection("users");
}

export async function findUserByEmail(email) {
  const users = await getUsers();
  return users.findOne({ email });
}
