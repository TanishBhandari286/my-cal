const API_URL = process.env.NEXT_PUBLIC_API_URL || "";

export function googleLoginUrl(): string {
  return `${API_URL}/api/auth/google/login`;
}

export async function logout(): Promise<void> {
  await fetch(`${API_URL}/api/auth/logout`, {
    method: "POST",
    credentials: "include",
  });
  window.location.href = "/login";
}

export interface Me {
  email: string;
  name: string | null;
  picture: string | null;
  has_api_key: boolean;
  google_connected: boolean;
}

export async function getMe(): Promise<Me | null> {
  try {
    const res = await fetch(`${API_URL}/api/auth/me`, { credentials: "include" });
    if (!res.ok) return null;
    return res.json();
  } catch {
    return null;
  }
}
