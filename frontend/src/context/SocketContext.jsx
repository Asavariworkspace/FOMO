import { createContext, useContext, useEffect, useState, useRef } from 'react';
import { io } from 'socket.io-client';
import { useAuth } from './AuthContext';

const SocketContext = createContext(null);

export const SocketProvider = ({ children }) => {
  const { user, token } = useAuth();
  const [socket, setSocket] = useState(null);
  const [onlineUsers, setOnlineUsers] = useState(new Map());
  const [realtimeNotifications, setRealtimeNotifications] = useState([]);
  const socketRef = useRef(null);

  const API = import.meta.env.VITE_API_URL || "http://localhost:5001";

  useEffect(() => {
    if (user && token) {
      // Connect to the socket server
      const newSocket = io(API, {
        auth: { token }
      });

      socketRef.current = newSocket;

      newSocket.on('connect', () => {
        console.log('Connected to socket server');
      });

      newSocket.on('user_status_change', ({ userId, status }) => {
        setOnlineUsers(prev => {
          const updated = new Map(prev);
          if (status === 'online') {
            updated.set(userId, true);
          } else {
            updated.delete(userId);
          }
          return updated;
        });
      });

      newSocket.on('collaboration_request', (data) => {
        setRealtimeNotifications(prev => [
          { id: Date.now(), type: 'collab_request', ...data },
          ...prev
        ]);
      });

      setSocket(newSocket);

      return () => {
        newSocket.disconnect();
        socketRef.current = null;
        setSocket(null);
      };
    } else {
      if (socketRef.current) {
        socketRef.current.disconnect();
        socketRef.current = null;
        setSocket(null);
      }
    }
  }, [user, token, API]);

  const clearNotification = (id) => {
    setRealtimeNotifications(prev => prev.filter(n => n.id !== id));
  };

  return (
    <SocketContext.Provider value={{ socket, onlineUsers, realtimeNotifications, clearNotification }}>
      {children}
    </SocketContext.Provider>
  );
};

export const useSocket = () => useContext(SocketContext);
