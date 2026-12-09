import { useEffect, useState } from "react";

import { prepareDatabase } from "@/repositories";

/** Screens may only be shown once the database is ready. */
export function useAppStartViewModel() {
  const [state, setState] = useState<"starting" | "ready" | "failed">("starting");

  useEffect(() => {
    prepareDatabase()
      .then(() => setState("ready"))
      .catch((error) => {
        console.error("The database could not be opened.", error);
        setState("failed");
      });
  }, []);

  return state;
}
