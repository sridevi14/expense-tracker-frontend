import { useMutation } from "@tanstack/react-query";
import client from "./client";
import { useAuthStore } from "../store/authStore";

interface AuthResponse {
  data: {
    token: string;
    user: { id: string; email: string; name: string };
  };
}

export function useLogin() {
  const setAuth = useAuthStore((s) => s.setAuth);

  return useMutation({
    mutationFn: async (data: { email: string; password: string }) => {
      const res = await client.post<AuthResponse>("/auth/login", data);
      return res.data.data;
    },
    onSuccess: (data) => {
      setAuth(data.token, data.user);
    },
  });
}

export function useRegister() {
  const setAuth = useAuthStore((s) => s.setAuth);

  return useMutation({
    mutationFn: async (data: { email: string; password: string; name: string }) => {
      const res = await client.post<AuthResponse>("/auth/register", data);
      return res.data.data;
    },
    onSuccess: (data) => {
      setAuth(data.token, data.user);
    },
  });
}
