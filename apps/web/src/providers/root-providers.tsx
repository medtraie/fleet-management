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

    const getSocketUrl = () => {
      if (typeof window !== 'undefined') {
        return window.location.origin;
      }
      return process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3000';
    };
    const socketUrl = getSocketUrl();
    const socketInstance = io(socketUrl, {
      auth: { token },
      transports: ['websocket'],
    });

    socketInstance.on('connect', () => {
      console.log('WebSocket de télémétrie connecté.');
    });

    socketInstance.on('disconnect', () => {
      console.log('WebSocket de télémétrie déconnecté.');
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
