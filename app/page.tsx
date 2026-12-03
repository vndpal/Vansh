import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import FamilyApp from "@/components/FamilyApp";
import { isValidSession, SESSION_COOKIE } from "@/lib/session";
import { loadPeople } from "@/lib/store";
import type { Person } from "@/lib/types";

export default async function Home() {
  const cookieStore = await cookies();
  if (!(await isValidSession(cookieStore.get(SESSION_COOKIE)?.value))) redirect("/login");

  let people: Person[];
  try {
    people = await loadPeople();
  } catch (error) {
    return (
      <main className="mx-auto my-12 max-w-md rounded-2xl border border-[#E4DCCF] bg-[#FFFDF9] p-6 shadow-sm">
        <h1 className="font-display mb-2 text-lg font-semibold text-[#1F1A17]">Could not load the family tree</h1>
        <p className="text-sm text-[#6B5E52]">{error instanceof Error ? error.message : "Unknown error."}</p>
      </main>
    );
  }
  return <FamilyApp initialPeople={people} />;
}
