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

  useEffect(() => {
    const token = typeof window !== 'undefined' ? localStorage.getItem('access_token') : null;
    if (!token) return;

    // WebSocket DOIT se connecter directement au backend (port 3001)
    // car Next.js ne proxy pas les connexions WebSocket via rewrites()
    const getSocketUrl = () => {
      if (typeof window !== 'undefined') {
        const protocol = window.location.protocol; // http: ou https:
        const hostname = window.location.hostname;  // 212.56.41.133
        // Le backend NestJS écoute sur le port 3001 directement
        return `${protocol}//${hostname}:3001`;
      }
      return 'http://localhost:3001';
    };
    const socketUrl = getSocketUrl();
    const socketInstance = io(socketUrl, {
      auth: { token },
      transports: ['websocket', 'polling'],
      reconnection: true,
      reconnectionAttempts: 10,
      reconnectionDelay: 2000,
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
  }, []);

  return (
    <QueryClientProvider client={queryClient}>
      <SocketContext.Provider value={socket}>
        {children}
      </SocketContext.Provider>
    </QueryClientProvider>
  );
}
