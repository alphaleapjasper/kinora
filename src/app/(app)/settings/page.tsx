"use client";

import { Suspense } from "react";
import { ModelSettings } from "@/components/settings/ModelSettings";

export default function SettingsPage() {
  return (
    <Suspense fallback={null}>
      <ModelSettings />
    </Suspense>
  );
}
