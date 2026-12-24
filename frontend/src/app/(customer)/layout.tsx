import { Suspense, type ReactNode } from "react";
import { CustomerFrame } from "@/components/customer/CustomerFrame";

export default function CustomerLayout({ children }: { children: ReactNode }) {
  return (
    // The ids in some paths are only known at runtime, so those screens stream in.
    <Suspense>
      <CustomerFrame>{children}</CustomerFrame>
    </Suspense>
  );
}
