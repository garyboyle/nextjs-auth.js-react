import React from "react";
import { signIn, useSession } from "next-auth/react";
import NextDrinkingDay from "@components/nextDrinkingDay";
import NavBar from "@components/navBar";
import { getSession } from "../src/lib/auth";
import { findUserByEmail } from "../src/lib/db";

export default function Page({
  maxDrinkingDays,
  drinkingDaysSoFar,
  name,
  year,
}) {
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
              year={year}
            />
          </div>
        </>
      )}
    </>
  );
}

export async function getServerSideProps({ req, res }) {
  const session = await getSession(req, res);
  if (!session) return { props: { session: null } };

  const user = await findUserByEmail(session.user.email);

  // New users (or incomplete profiles) fill in their details first
  if (!user?.name || !user.maxDrinkingDays) {
    return { redirect: { destination: "/editUser", permanent: false } };
  }

  return {
    props: {
      session,
      maxDrinkingDays: user.maxDrinkingDays,
      drinkingDaysSoFar: user.drinkingDaysSoFar ?? 0,
      name: user.name,
      year: new Date().getFullYear(),
    },
  };
}
