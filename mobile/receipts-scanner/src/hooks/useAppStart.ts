import { useEffect, useState } from "react";

import { prepareDatabase } from "@/repositories";

import { restoreSession } from "./account";

/** Screens may only be shown once the database is ready and the saved session is read. */
export function useAppStart() {
  const [state, setState] = useState<"starting" | "ready" | "failed">("starting");

  useEffect(() => {
    prepareDatabase()
      .then(restoreSession)
      .then(() => setState("ready"))
      .catch((error) => {
        console.error("The database could not be opened.", error);
        setState("failed");
      });
  }, []);

  return state;
}
