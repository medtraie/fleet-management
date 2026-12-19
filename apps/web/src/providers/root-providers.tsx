'use client';

import React, { createContext, useContext, useEffect, useState } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { io, Socket } from 'socket.io-client';

// 1. Configuration globale de TanStack Query Cache
const createQueryClient = () =>
  new QueryClient({
    defaultOptions: {
      queries: {
        refetchOnWindowFocus: false,
        retry: 1,
        staleTime: 5 * 60 * 1000,
      },
    },
  });

// 2. Contexte WebSocket Socket.io pour la télémétrie temps réel
type SocketContextType = Socket | null;
const SocketContext = createContext<SocketContextType>(null);

export const useSocket = () => useContext(SocketContext);

export function RootProviders({ children }: { children: React.ReactNode }) {
  const [queryClient] = useState(createQueryClient);
  const [socket, setSocket] = useState<Socket | null>(null);
  const [token, setToken] = useState<string>('');

  // Watch localStorage for access_token so login -> dashboard connects Socket.IO immediately without page reload
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const syncToken = () => {
      const t = localStorage.getItem('access_token') || '';
      setToken((prev) => (prev !== t ? t : prev));
    };
    syncToken();
    const timer = setInterval(syncToken, 1500);
    window.addEventListener('storage', syncToken);
    return () => {
      clearInterval(timer);
      window.removeEventListener('storage', syncToken);
    };
  }, []);

  useEffect(() => {
    if (!token) {
      setSocket(null);
      return;
    }

    const getSocketUrl = () => {
      if (typeof window !== 'undefined') {
        if (window.location.protocol === 'https:') {
          return window.location.origin;
        }
        return `http://${window.location.hostname}:3001`;
      }
      return 'http://localhost:3001';
    };
    const socketUrl = getSocketUrl();
    const socketInstance = io(socketUrl, {
      auth: { token },
      transports: ['websocket', 'polling'],
      reconnection: true,
      reconnectionAttempts: 20,
      reconnectionDelay: 1500,
    });

    socketInstance.on('connect', () => {
      console.log('✅ WebSocket de télémétrie connecté :', socketUrl);
    });

    socketInstance.on('connect_error', (err) => {
      console.error('❌ Erreur connexion WebSocket:', err.message, '→ URL:', socketUrl);
    });

    socketInstance.on('disconnect', (reason) => {
      console.log('⚠️ WebSocket déconnecté :', reason);
    });

    setSocket(socketInstance);

    return () => {
      socketInstance.disconnect();
    };
  }, [token]);

  return (
    <QueryClientProvider client={queryClient}>
      <SocketContext.Provider value={socket}>
        {children}
      </SocketContext.Provider>
    </QueryClientProvider>
  );
}
