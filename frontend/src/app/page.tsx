import { LandingPage } from "@/components/LandingPage";
import { MobileHome } from "@/components/MobileHome";

export default function Home() {
  return (
    <>
      <div className="md:hidden">
        <MobileHome />
      </div>
      <div className="hidden md:block">
        <LandingPage />
      </div>
    </>
  );
}
