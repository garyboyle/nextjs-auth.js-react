import React, { useState } from "react";
import { format } from "date-fns";
import { nextDrinkingDate } from "../lib/schedule";
import { createSaveQueue } from "../lib/saveQueue";

const MAX_LIMIT = 365;

async function saveCounters(counters) {
  const res = await fetch("/api/user/counters", {
    method: "PUT",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(counters),
  });
  if (!res.ok) throw new Error(`Save failed (${res.status})`);
}

export default function NextDrinkingDay({
  maxDrinkingDaysInitialValue,
  drinkingDaysSoFarStartInitialValue,
  name,
  year,
}) {
  const [maxDrinkingDays, setMaxDrinkingDays] = useState(
    maxDrinkingDaysInitialValue
  );
  const [drinkingDaysSoFar, setDrinkingDaysSoFar] = useState(
    drinkingDaysSoFarStartInitialValue
  );
  const [error, setError] = useState(null);

  // Changes show immediately, are saved in order, and roll back if a save fails.
  const [saveQueue] = useState(() =>
    createSaveQueue(
      saveCounters,
      {
        maxDrinkingDays: maxDrinkingDaysInitialValue,
        drinkingDaysSoFar: drinkingDaysSoFarStartInitialValue,
      },
      {
        onFailure: (confirmed) => {
          setMaxDrinkingDays(confirmed.maxDrinkingDays);
          setDrinkingDaysSoFar(confirmed.drinkingDaysSoFar);
          setError("Couldn't save your change, so it was undone. Try again.");
        },
      }
    )
  );

  function change(next) {
    setError(null);
    setMaxDrinkingDays(next.maxDrinkingDays);
    setDrinkingDaysSoFar(next.drinkingDaysSoFar);
    saveQueue.enqueue(next);
  }

  function handleMaxDrinkingDaysChange(delta) {
    change({ maxDrinkingDays: maxDrinkingDays + delta, drinkingDaysSoFar });
  }

  function handleDrinkingDaysSoFarChange(delta) {
    change({ maxDrinkingDays, drinkingDaysSoFar: drinkingDaysSoFar + delta });
  }

  const nextDate = nextDrinkingDate(year, drinkingDaysSoFar, maxDrinkingDays);

  return (
    <>
      <h1 className="text-center">
        <span className="small">Hi {name}, your next drinking day is </span>{" "}
        <br />
        {format(nextDate, "do MMM yyyy")} <br />
        🍺🍺🍺🍺🍺🍺🍺🍺
      </h1>

      {error && (
        <div className="alert alert-danger" role="alert">
          {error}
        </div>
      )}

      <p>
        <button
          className="btn btn-primary m-2"
          aria-label="Increase max drinking days"
          disabled={maxDrinkingDays >= MAX_LIMIT}
          onClick={() => handleMaxDrinkingDaysChange(1)}
        >
          +
        </button>
        <button
          className="btn btn-primary m-2"
          aria-label="Decrease max drinking days"
          disabled={maxDrinkingDays <= 1 || drinkingDaysSoFar >= maxDrinkingDays}
          onClick={() => handleMaxDrinkingDaysChange(-1)}
        >
          -
        </button>
        {maxDrinkingDays} max drinking days per year
      </p>
      <p>
        <button
          className="btn btn-primary m-2"
          aria-label="Add a drinking day"
          disabled={drinkingDaysSoFar >= maxDrinkingDays}
          onClick={() => handleDrinkingDaysSoFarChange(1)}
        >
          +
        </button>
        <button
          className="btn btn-primary m-2"
          aria-label="Remove a drinking day"
          disabled={drinkingDaysSoFar <= 0}
          onClick={() => handleDrinkingDaysSoFarChange(-1)}
        >
          -
        </button>
        {drinkingDaysSoFar} days drinking so far
      </p>
    </>
  );
}
