import { createContext, useContext, useState, useEffect } from "react";

const AuthContext = createContext(null);

// Reads user and token from localStorage on app load
// Provides user state, token, login, and logout to all components
// Login saves to localStorage and updates state
// Logout clears localStorage and resets state
export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [token, setToken] = useState(null);
  const [loading, setLoading] = useState(true);

  const API = import.meta.env.VITE_API_URL || "http://localhost:5001";

  useEffect(() => {
    const storedUser = localStorage.getItem("user");
    const storedToken = localStorage.getItem("token");
    if (storedUser && storedToken) {
      const parsedUser = JSON.parse(storedUser);
      setUser(parsedUser);
      setToken(storedToken);

      // Fetch fresh profile data to keep username and avatar_url updated
      fetch(`${API}/profile/me`, {
        headers: { Authorization: `Bearer ${storedToken}` }
      })
        .then(res => {
          if (!res.ok) throw new Error();
          return res.json();
        })
        .then(data => {
          const updated = { 
            ...parsedUser, 
            avatar_url: data.avatar_url,
            username: data.username
          };
          localStorage.setItem("user", JSON.stringify(updated));
          setUser(updated);
        })
        .catch(() => {
          // Silent catch to avoid breaking offline usage
        });
    }
    setLoading(false);
  }, []);

  const login = (userData, jwtToken) => {
    localStorage.setItem("user", JSON.stringify(userData));
    localStorage.setItem("token", jwtToken);
    setUser(userData);
    setToken(jwtToken);
  };

  const logout = () => {
    localStorage.removeItem("user");
    localStorage.removeItem("token");
    setUser(null);
    setToken(null);
  };

  const updateUserData = (updatedData) => {
    const updated = { ...user, ...updatedData };
    localStorage.setItem("user", JSON.stringify(updated));
    setUser(updated);
  };

  return (
    <AuthContext.Provider value={{ user, token, login, logout, loading, updateUserData }}>
      {!loading && children}
    </AuthContext.Provider>
  );
};

// Hook to consume auth context in any component
export const useAuth = () => useContext(AuthContext);