// API Configuration — uses environment variable in production, falls back to localhost for dev
const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || '';

export default API_BASE_URL;
