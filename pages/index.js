import React from "react";
import { signIn, useSession } from "next-auth/react";
import NextDrinkingDay from "@components/nextDrinkingDay";
import NavBar from "@components/navBar";
import { getUsers } from "../src/lib/db";

export default function Page({ maxDrinkingDays, drinkingDaysSoFar, name }) {
  const { data: session } = useSession();

  return (
    <>
      {!session && (
        <>
          <h1 className="text-center">Not signed in </h1>
          <button
            className="btn btn-lg btn-primary d-block mx-auto"
            onClick={signIn}
          >
            Sign in
          </button>
        </>
      )}
      {session && (
        <>
          <NavBar />
          <div className="container">
            <NextDrinkingDay
              maxDrinkingDaysInitialValue={maxDrinkingDays}
              drinkingDaysSoFarStartInitialValue={drinkingDaysSoFar}
              name={name}
            />
          </div>
        </>
      )}
    </>
  );
}

export async function getServerSideProps({ res }) {
  const users = await getUsers();
  const user = await users.findOne({ email: "gary@shayoo.ie" });

  if (!user || !user.name) {
    res.writeHead(302, {
      Location: "/editUser",
    });
    res.end();
  }

  return {
    props: {
      maxDrinkingDays: user?.maxDrinkingDays || 0,
      drinkingDaysSoFar: user?.drinkingDaysSoFar || 0,
      name: user?.name || "",
    },
  };
}
