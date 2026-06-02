import axios from "axios";

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;
export const API = `${BACKEND_URL}/api`;

export const api = {
  createSession: async () => {
    const { data } = await axios.post(`${API}/session`, { accord_accepted: true });
    return data;
  },
  getSession: async (id) => {
    const { data } = await axios.get(`${API}/session/${id}`);
    return data;
  },
  updateSession: async (id, payload) => {
    const { data } = await axios.patch(`${API}/session/${id}`, payload);
    return data;
  },
  assignMatch: async (id) => {
    const { data } = await axios.post(`${API}/session/${id}/assign-match`);
    return data;
  },
  getMatch: async (id) => {
    const { data } = await axios.get(`${API}/session/${id}/match`);
    return data;
  },
  synchronize: async (id) => {
    const { data } = await axios.post(`${API}/session/${id}/synchronize`);
    return data;
  },
  upgradeApex: async (id) => {
    const { data } = await axios.post(`${API}/session/${id}/upgrade-apex`);
    return data;
  },
};
