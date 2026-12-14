import PreviewWorkspace from "./PreviewWorkspace";

export default async function SurveyPreviewPage({ searchParams }: { searchParams: Promise<{ version?: string }> }) {
  const { version } = await searchParams;
  return <PreviewWorkspace version={version || "3.3"} />;
}
