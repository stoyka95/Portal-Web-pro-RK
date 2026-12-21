import { Container } from "@/components/web/container";
import { CardGridSkeleton } from "@/components/web/states";

export default function Loading() {
  return (
    <Container className="py-14">
      <div className="mb-8 h-10 w-1/3 animate-pulse rounded-sm bg-sand" />
      <CardGridSkeleton />
    </Container>
  );
}
