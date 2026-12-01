"use client";
import PerformancePrint from "@/components/documentations/food-safety-objectives/PerformancePrint";
import { FSCE_SCHEME } from "@/components/documentations/food-safety-culture/fsce";

/** Food Safety Culture Evaluation — the printed evaluation sheet (?id=N[&quarter=1-4]). */
export default function Page() {
  return <PerformancePrint scheme={FSCE_SCHEME} />;
}
