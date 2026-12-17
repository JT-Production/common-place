import type { Metadata } from "next";
import { NewOpportunityForm } from "@/features/workspace/new-opportunity-form";

export const metadata: Metadata = { title: "New opportunity" };

export default function NewOpportunityPage() {
  return <NewOpportunityForm />;
}
