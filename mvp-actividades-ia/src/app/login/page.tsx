import { redirect } from "next/navigation";
import { getSession } from "../../lib/session";
import { LoginForm } from "../../components/LoginForm";

export default async function LoginPage() {
  if (await getSession()) redirect("/courses");
  return <main className="login-page"><LoginForm /></main>;
}
