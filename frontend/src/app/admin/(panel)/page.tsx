import { redirect } from "next/navigation";

/** The users list is the start until there is an overview. */
export default function AdminPage() {
  redirect("/admin/users");
}
