import { PastWork } from "@/components/customer/PastWork";
import { WorkTitle } from "@/components/customer/WorkTitle";

export default function CustomerHistoryPage() {
  return (
    <div className="mx-auto max-w-3xl">
      <WorkTitle open="history" />
      <PastWork />
    </div>
  );
}
