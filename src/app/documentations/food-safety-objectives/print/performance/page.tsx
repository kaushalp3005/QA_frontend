"use client";
import PerformancePrint from "@/components/documentations/food-safety-objectives/PerformancePrint";
import { FSO_SCHEME } from "@/components/documentations/food-safety-objectives/schemes";

/** Food Safety Objectives — printable PERFORMANCE CHECK sheet (?id=N[&quarter=1-4]). */
export default function Page() {
  return <PerformancePrint scheme={FSO_SCHEME} />;
}
