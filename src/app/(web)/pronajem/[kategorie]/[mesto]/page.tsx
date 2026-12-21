import type { Metadata } from "next";
import { CityLanding, cityMetadata, cityParams, type CityProps } from "@/components/web/landing-route";

export async function generateStaticParams() {
  return cityParams("rent");
}

export async function generateMetadata({ params }: CityProps): Promise<Metadata> {
  return cityMetadata("rent", params);
}

export default function Page(props: CityProps) {
  return <CityLanding offerType="rent" {...props} />;
}
