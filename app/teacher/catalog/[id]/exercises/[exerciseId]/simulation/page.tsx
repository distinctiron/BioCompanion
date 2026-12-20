import { SimulationBuilderPage } from "@/ui/SimulationBuilderPage";

/** SimulationBuilder for a Simulation Exercise. */
export default async function BuildSimulationPage({ params }: { params: Promise<{ id: string; exerciseId: string }> }) {
  const { id, exerciseId } = await params;
  return <SimulationBuilderPage subjectId={id} exerciseId={exerciseId} />;
}
