import { redirect } from "next/navigation";

export default function PeopleIndex() {
  redirect("/discover?tab=people");
}
