import * as Sentry from "@sentry/react-native";
import _axios, { AxiosError, AxiosRequestConfig } from "axios";

const token: {
  current: string | null;
} = {
  current: null,
};

let refreshTokenFunction: (() => Promise<string | null>) | null = null;
let logoutCallback: (() => Promise<void>) | null = null;
let isLoggingOut = false;
let isRegistrationFlow = false;

/**
 * Set registration flow flag to prevent auto-logout on 404 for /user endpoint
 * during registration when user doesn't exist yet.
 */
export const setRegistrationFlow = (isRegistering: boolean) => {
  isRegistrationFlow = isRegistering;
};

const axios = _axios.create({
  baseURL: `${process.env.EXPO_PUBLIC_BASE_URL}`,
  headers: {
    "Content-Type": "application/json",
  },
});

export const setToken = (_token: string | null) => {
  token.current = _token;

  if (_token) {
    axios.defaults.headers.common["Authorization"] = `Bearer ${_token}`;
  } else {
    delete axios.defaults.headers.common["Authorization"];
  }
};

export const setRefreshTokenFunction = (
  refreshFn: () => Promise<string | null>,
) => {
  refreshTokenFunction = refreshFn;
};

export const setLogoutCallback = (logoutFn: (() => Promise<void>) | null) => {
  logoutCallback = logoutFn;
};

axios.interceptors.request.use((config) => {
  if (
    token.current &&
    !config.url?.includes("/jira") &&
    !config.headers?.Authorization
  ) {
    config.headers = config.headers || {};
    config.headers.Authorization = `Bearer ${token.current}`;
  }

  return config;
});

axios.interceptors.response.use(
  (response) => response,
  async (error: AxiosError) => {
    const originalRequest = error.config as AxiosRequestConfig & {
      _retry?: boolean;
    };

    // Handle 404 for /user endpoint - user not found
    if (error.response?.status === 404 && originalRequest.url === "/user") {
      // During registration flow, don't logout - user doesn't exist yet
      if (isRegistrationFlow) {
        console.log(
          "User not found (404) - registration flow, skipping logout",
        );
        return Promise.reject(error);
      }

      // For existing users, trigger logout (account may have been deleted)
      console.log("User not found (404), triggering logout...");
      if (logoutCallback) {
        if (isLoggingOut) {
          return Promise.reject(error);
        }
        isLoggingOut = true;
        try {
          await logoutCallback();
        } catch (logoutError) {
          console.error("Error during automatic logout:", logoutError);
          Sentry.captureException(logoutError);
        } finally {
          isLoggingOut = false;
        }
      }
      return Promise.reject(error);
    }

    if (error.response?.status === 401 && !originalRequest._retry) {
      originalRequest._retry = true;

      try {
        if (refreshTokenFunction) {
          console.log("Token expired, attempting refresh...");
          const newToken = await refreshTokenFunction();

          if (newToken) {
            setToken(newToken);

            if (originalRequest.headers) {
              originalRequest.headers.Authorization = `Bearer ${newToken}`;
            }

            return axios(originalRequest);
          }
        }

        console.log("Token refresh failed or no refresh function available");
      } catch (refreshError) {
        console.error("Token refresh failed:", refreshError);
        Sentry.captureException(refreshError);

        setToken(null);
      }
    }

    if (error) {
      Sentry.captureException(error);
    }

    return Promise.reject(error);
  },
);

export default axios;
