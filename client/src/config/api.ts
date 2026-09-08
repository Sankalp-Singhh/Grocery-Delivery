import axios from "axios";

const api = axios.create({
    baseURL: import.meta.env.VITE_BASE_URL,
});

// Inject JWT token from local storage into every request
api.interceptors.request.use((config) => {
    const token = localStorage.getItem("auth_token");

    console.log("🔑 Auth token exists:", !!token);
    console.log("🌐 API Request:", `${config.baseURL}${config.url}`);

    if (token) {
        config.headers.Authorization = `Bearer ${token}`;
        console.log("✅ Authorization header added");
    } else {
        console.log("❌ No auth token found");
    }

    return config;
});

// Handle auth errors globally
api.interceptors.response.use(
    (response) => response,
    (error) => {
        console.error("❌ API Error:", {
            status: error.response?.status,
            data: error.response?.data,
            url: error.config?.url,
        });

        if (error.response?.status === 401) {
            localStorage.removeItem("auth_token");
            localStorage.removeItem("auth_user");

            if (
                !window.location.pathname.includes("/login") &&
                !window.location.pathname.includes("/register")
            ) {
                window.location.href = "/login";
            }
        }

        return Promise.reject(error);
    }
);

export default api;