import React from "react";
import NavBar from "@components/navBar";
import { getSession } from "../src/lib/auth";
import { findUserByEmail } from "../src/lib/db";

const ERROR_MESSAGES = {
  name: "Please enter a name (up to 100 characters).",
  max: "Max drinking days must be a whole number from 1 to 365.",
  soFar: "Drinking days so far must be a whole number from 0 to 365.",
  range: "Drinking days so far can't be more than the max.",
};

export default function EditUser({
  maxDrinkingDays,
  drinkingDaysSoFar,
  name,
  error,
}) {
  return (
    <>
      <NavBar></NavBar>
      <div className="container">
        <h1>Edit user</h1>
        {error && (
          <div className="alert alert-danger" role="alert">
            {error}
          </div>
        )}
        <form action="/api/user/save" method="POST">
          <div className="form-group">
            <label htmlFor="name">Name</label>
            <input
              type="text"
              placeholder="Name"
              className="form-control"
              name="name"
              id="name"
              maxLength={100}
              required
              defaultValue={name}
            />
          </div>
          <div className="form-group">
            <label htmlFor="maxDrinkingDays">Max drinking days</label>
            <input
              type="number"
              className="form-control"
              placeholder="Max drinking days"
              name="maxDrinkingDays"
              id="maxDrinkingDays"
              min={1}
              max={365}
              required
              defaultValue={maxDrinkingDays}
            />
          </div>
          <div className="form-group">
            <label htmlFor="drinkingDaysSoFar">Drinking days so far</label>
            <input
              type="number"
              className="form-control"
              placeholder="Drinking days so far"
              name="drinkingDaysSoFar"
              id="drinkingDaysSoFar"
              min={0}
              max={365}
              required
              defaultValue={drinkingDaysSoFar}
            />
          </div>
          <button className="btn btn-lg btn-primary">Save</button>
        </form>
      </div>
    </>
  );
}

export async function getServerSideProps({ req, res, query }) {
  const session = await getSession(req, res);
  if (!session) {
    return { redirect: { destination: "/", permanent: false } };
  }

  const user = await findUserByEmail(session.user.email);

  return {
    props: {
      session,
      maxDrinkingDays: user?.maxDrinkingDays ?? "",
      drinkingDaysSoFar: user?.drinkingDaysSoFar ?? 0,
      name: user?.name ?? "",
      error: ERROR_MESSAGES[query.error] ?? null,
    },
  };
}
