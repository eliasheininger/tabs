import { permanentRedirect } from "next/navigation";

// Old address of the Context page.
export default function ProfilePage() {
  permanentRedirect("/context");
}
