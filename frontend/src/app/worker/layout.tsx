import { Suspense } from "react";
import { ChatProvider } from "@/components/chat/ChatProvider";
import { NotificationProvider } from "@/components/notifications/NotificationProvider";
import { WorkerProvider } from "@/components/worker/WorkerProvider";
import { WorkerShell } from "@/components/worker/WorkerShell";

export default function WorkerLayout({ children }: LayoutProps<"/worker">) {
  return (
    // The ids in some paths are only known at runtime, so those screens stream in.
    <Suspense>
      <ChatProvider>
        <NotificationProvider worker>
          <WorkerProvider>
            <WorkerShell>{children}</WorkerShell>
          </WorkerProvider>
        </NotificationProvider>
      </ChatProvider>
    </Suspense>
  );
}
