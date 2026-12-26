import { WorkList } from "@/components/customer/WorkList";
import { WorkTitle } from "@/components/customer/WorkTitle";

export default function CustomerRequestsPage() {
  return (
    <div className="mx-auto max-w-3xl">
      <WorkTitle open="ongoing" />
      <WorkList />
    </div>
  );
}
