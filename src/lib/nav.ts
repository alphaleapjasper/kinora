"use client";

let navigate: ((path: string) => void) | null = null;

export function registerNavigator(fn: (path: string) => void) {
  navigate = fn;
}

export function go(path: string) {
  if (navigate) navigate(path);
  else if (typeof window !== "undefined") window.location.assign(path);
}
