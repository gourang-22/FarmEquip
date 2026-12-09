import { redirect } from "next/navigation";
import Link from "next/link";
import { Brand } from "./brand";
import { identity } from "@/lib/identity";
import { categories, type Role } from "@/lib/content";
import { logout } from "@/app/actions";
export async function Dashboard({
  role,
  category,
}: {
  role: Role;
  category?: string;
}) {
  const user = await identity();
  if (!user) redirect("/login?role=" + role);
  if (user.role !== role) redirect("/" + user.role + "/dashboard");
  const farmer = role === "farmer";
  const picked = categories.find((c) => c.slug === category);
  return (
    <>
      <header className="navwrap portalnav">
        <Brand />
        <nav>
          <Link href="/">Public website</Link>
          <form action={logout}>
            <button className="btn outline">Sign out</button>
          </form>
        </nav>
      </header>
      <main id="main" className="wrap section portal">
        <div className="kicker">
          <span />
          {farmer ? "Farmer" : "Equipment Owner"} portal{" "}
          {user.demo ? " · Demo session" : ""}
        </div>
        <h1>Welcome, {user.name}.</h1>
        <p>
          {user.demo
            ? "You’re exploring an isolated preview with sample content."
            : "Your account is ready."}
        </p>
        <article>
          <h2>
            {farmer ? "Your rental workspace" : "Your equipment workspace"}
          </h2>
          <p>
            {farmer
              ? "Nearby listings, availability and rental requests are planned for Phase 2."
              : "Explore the Owner Demo to manage listings, pricing and rental requests."}
          </p>
          {farmer && picked && <p>Selected category · {picked.name}</p>}
          <Link href="/#how" className="textbtn">
            Explore the guided walkthrough →
          </Link>
        </article>
      </main>
    </>
  );
}
