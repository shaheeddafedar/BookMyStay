import { useState } from "react";
import { API_BASE_URL } from "../api/axiosClient";
import { authDataContext } from "./contexts";

function Authcontext({ children }) {
  const serverUrl = API_BASE_URL.replace(/\/api\/v1\/?$/, "");
  const [loading, setloading] = useState(false);

  const value = {
    serverUrl,
    apiBaseUrl: API_BASE_URL,
    loading,
    setloading,
  };

  return (
    <authDataContext.Provider value={value}>{children}</authDataContext.Provider>
  );
}

export default Authcontext;
