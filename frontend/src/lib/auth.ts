const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";

export async function login(username: string, password: string): Promise<void> {
  const res = await fetch(`${API_URL}/api/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ username, password }),
    credentials: "include",
  });

  if (res.status === 429) {
    throw new Error("Too many attempts — wait a minute");
  }

  if (!res.ok) {
    throw new Error("Invalid credentials");
  }
}

export async function logout(): Promise<void> {
  await fetch(`${API_URL}/api/auth/logout`, {
    method: "POST",
    credentials: "include",
  });
  window.location.href = "/login";
}

export async function getMe(): Promise<{ username: string; token_expires: string } | null> {
  try {
    const res = await fetch(`${API_URL}/api/auth/me`, { credentials: "include" });
    if (!res.ok) return null;
    return res.json();
  } catch {
    return null;
  }
}
