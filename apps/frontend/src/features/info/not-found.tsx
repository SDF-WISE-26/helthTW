import { Link } from "@tanstack/react-router";
import { PageHeader } from "@/components/patterns/page-header";
import { Button } from "@/components/ui/button";

export function InfoNotFound() {
  return (
    <>
      <PageHeader title="Nicht gefunden" description="Diese Seite gibt es nicht." />
      <Button asChild className="self-start">
        <Link to="/info">Zum Infomaterial</Link>
      </Button>
    </>
  );
}
