import React, { createContext, useContext, useEffect, useState } from 'react';
import { io } from 'socket.io-client';
import toast from 'react-hot-toast';
import { useAuth } from './AuthContext';

const SocketContext = createContext(null);

export function SocketProvider({ children }) {
  const { token, user } = useAuth();
  const [socket, setSocket] = useState(null);

  useEffect(() => {
    const url = import.meta.env.VITE_SOCKET_URL || 'http://localhost:5000';
    const s = io(url, {
      auth: token ? { token } : {},
      transports: ['websocket', 'polling'],
    });

    s.on('issue-created', (data) => {
      toast.success(`New complaint: ${data?.complaintId || 'created'}`);
    });
    s.on('status-updated', (data) => {
      if (data?.updatedById && user?.id && String(data.updatedById) === String(user.id)) return;
      toast(`Complaint ${data?.complaintId || ''} status: ${String(data?.status || 'updated').replace('_', ' ')}`);
    });
    s.on('comment-added', (data) => {
      const authorId = data?.comment?.updatedBy?._id || data?.comment?.updatedBy;
      if (authorId && user?.id && String(authorId) === String(user.id)) return;
      toast(`New comment on ${data?.complaintId || 'complaint'}`);
    });
    s.on('escalated', (data) => {
      toast(`Complaint ${data?.complaintId || ''} escalated (Level ${data?.escalationLevel || ''})`, { icon: '⚠️' });
    });

    setSocket(s);
    return () => {
      s.off();
      s.disconnect();
    };
  }, [token, user?.id]);

  return <SocketContext.Provider value={socket}>{children}</SocketContext.Provider>;
}

export const useSocket = () => useContext(SocketContext);
