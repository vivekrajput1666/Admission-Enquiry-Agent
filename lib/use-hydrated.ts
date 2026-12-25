"use client";
import { useSyncExternalStore } from "react";

const subscribe = () => () => {};

/** False until React is running in the browser. Forms stay disabled until then. */
export const useHydrated = () => useSyncExternalStore(subscribe, () => true, () => false);
