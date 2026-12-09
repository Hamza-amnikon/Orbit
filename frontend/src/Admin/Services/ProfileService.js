import api from "./api";

export async function getProfile() {
  const response = await api.get("/Auth/profile", { timeout: 15000 });

  return response.data;
}
