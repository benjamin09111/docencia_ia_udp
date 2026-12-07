"use client";

import { FormEvent, useState } from "react";
import { Button } from "./Button";

export function LoginForm() {
  const [error, setError] = useState("");
  const [isLoading, setIsLoading] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setIsLoading(true);
    setError("");
    const form = new FormData(event.currentTarget);
    const response = await fetch("/api/auth/login", { method: "POST", body: form });
    setIsLoading(false);
    if (!response.ok) return setError("Usuario o contraseña incorrectos.");
    window.location.assign("/courses");
  }

  return <section className="login-card">
    <span className="eyebrow">AULA · MVP</span>
    <h1>Actividades con contexto de curso</h1>
    <p>Sube tu programa, organiza el material y crea actividades desde un solo lugar.</p>
    <form onSubmit={handleSubmit} className="form-stack">
      <label>Usuario<input name="username" autoComplete="username" required /></label>
      <label>Contraseña<input name="password" type="password" autoComplete="current-password" required /></label>
      {error && <p className="form-error" role="alert">{error}</p>}
      <Button disabled={isLoading}>{isLoading ? "Ingresando…" : "Ingresar"}</Button>
    </form>
  </section>;
}
