import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Send, X, MessageSquare, CheckCheck, User as UserIcon } from 'lucide-react';
import { useSocket } from '../../context/SocketContext';
import { useAuthStore } from '../../store/authStore';
import { triggerHaptic } from '../../hooks/useHaptic';
import type { Message, User } from '../../types';

interface ChatModalProps {
  isOpen: boolean;
  onClose: () => void;
  rideId: string;
  recipientUser?: Partial<User>;
}

export const ChatModal: React.FC<ChatModalProps> = ({
  isOpen,
  onClose,
  rideId,
  recipientUser,
}) => {
  const { socket, isConnected } = useSocket();
  const currentUser = useAuthStore((s) => s.user);
  const [messages, setMessages] = useState<Message[]>([]);
  const [inputMessage, setInputMessage] = useState('');
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const [isTyping, setIsTyping] = useState(false);
  const typingTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    if (!isOpen || !socket || !rideId) return;

    // Join ride socket room
    socket.emit('ride:join', { rideId });
    socket.emit('messages:get', { rideId, page: 1, limit: 50 });

    const handleMessagesList = (data: { messages: Message[]; rideId: string }) => {
      if (data.rideId === rideId) {
        setMessages(data.messages || []);
        scrollToBottom();

        // Mark unread messages as read
        const unreadIds = (data.messages || [])
          .filter((m) => !m.isRead && m.receiver?._id === currentUser?._id)
          .map((m) => m._id);

        if (unreadIds.length > 0) {
          socket.emit('message:read', { rideId, messageIds: unreadIds });
        }
      }
    };

    const handleNewMessage = (data: { message: Message; rideId: string }) => {
      if (data.rideId === rideId) {
        setMessages((prev) => {
          if (prev.some((m) => m._id === data.message._id)) return prev;
          return [...prev, data.message];
        });
        scrollToBottom();

        if (data.message.receiver?._id === currentUser?._id) {
          socket.emit('message:read', { rideId, messageIds: [data.message._id] });
        }
      }
    };

    const handleTypingUpdate = (data: { userId: string; isTyping: boolean }) => {
      if (data.userId !== currentUser?._id) {
        setIsTyping(data.isTyping);
        if (data.isTyping) {
          if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);
          typingTimeoutRef.current = setTimeout(() => setIsTyping(false), 3000);
        }
      }
    };

    socket.on('messages:list', handleMessagesList);
    socket.on('message:new', handleNewMessage);
    socket.on('typing:update', handleTypingUpdate);

    return () => {
      socket.off('messages:list', handleMessagesList);
      socket.off('message:new', handleNewMessage);
      socket.off('typing:update', handleTypingUpdate);
    };
  }, [isOpen, socket, rideId, currentUser?._id]);

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  const handleSendMessage = (e: React.FormEvent) => {
    e.preventDefault();
    if (!inputMessage.trim() || !socket || !rideId) return;

    const receiverId = recipientUser?._id;
    if (!receiverId) return;

    socket.emit('message:send', {
      rideId,
      text: inputMessage.trim(),
      receiverId,
    });

    socket.emit('typing:stop', { rideId });
    setInputMessage('');
  };

  if (!isOpen) return null;

  const recipientName = recipientUser
    ? `${recipientUser.firstName || ''} ${recipientUser.lastName || ''}`.trim() || 'Foydalanuvchi'
    : 'Suhbatdosh';

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/60 backdrop-blur-sm p-0 sm:p-4">
        <motion.div
          initial={{ opacity: 0, y: 100 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: 100 }}
          transition={{ type: 'spring', damping: 25, stiffness: 250 }}
          className="w-full max-w-lg h-[85vh] sm:h-[600px] bg-[var(--surface-1)] border border-[var(--border)] rounded-t-3xl sm:rounded-2xl shadow-2xl flex flex-col overflow-hidden"
        >
          {/* Header */}
          <div className="p-4 border-b border-[var(--border)] bg-[var(--surface-2)] flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="relative">
                {recipientUser?.avatar ? (
                  <img
                    src={recipientUser.avatar}
                    alt={recipientName}
                    className="w-10 h-10 rounded-full object-cover border border-[var(--border)]"
                  />
                ) : (
                  <div className="w-10 h-10 rounded-full bg-[var(--accent)]/20 text-[var(--accent)] flex items-center justify-center font-bold">
                    <UserIcon size={20} />
                  </div>
                )}
                <span
                  className={`absolute bottom-0 right-0 w-3 h-3 rounded-full border-2 border-[var(--surface-1)] ${
                    isConnected ? 'bg-emerald-500' : 'bg-slate-400'
                  }`}
                />
              </div>

              <div>
                <h3 className="font-bold text-sm text-[var(--text-primary)]">{recipientName}</h3>
                <p className="text-[11px] text-[var(--text-secondary)]">
                  {isConnected ? 'Onlayn suhbat' : 'Ulanmoqda...'}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={onClose}
              className="p-2 rounded-xl text-[var(--text-secondary)] hover:bg-[var(--border)] transition-colors min-h-[44px] min-w-[44px] flex items-center justify-center"
            >
              <X size={20} />
            </button>
          </div>

          {/* Messages Body */}
          <div className="flex-1 overflow-y-auto p-4 space-y-3 bg-gradient-to-b from-transparent to-[var(--surface-2)]/30">
            {messages.length === 0 ? (
              <div className="h-full flex flex-col items-center justify-center text-center text-[var(--text-secondary)] space-y-2 py-8">
                <MessageSquare size={36} className="text-[var(--text-secondary)]/40 animate-bounce" />
                <p className="text-sm font-medium">Suhbatni boshlang</p>
                <p className="text-xs opacity-75">Safar va manzil tafsilotlarini kelishib oling.</p>
              </div>
            ) : (
              messages.map((msg) => {
                const isMe = msg.sender?._id === currentUser?._id;
                return (
                  <div
                    key={msg._id}
                    className={`flex flex-col ${isMe ? 'items-end' : 'items-start'}`}
                  >
                    <div
                      className={`max-w-[80%] px-4 py-2.5 rounded-2xl text-sm shadow-sm ${
                        isMe
                          ? 'bg-[var(--accent)] text-[var(--text-primary)] rounded-br-none font-medium'
                          : 'bg-[var(--surface-2)] border border-[var(--border)] text-[var(--text-primary)] rounded-bl-none'
                      }`}
                    >
                      <p className="whitespace-pre-wrap break-words">{msg.text}</p>
                      <div
                        className={`flex items-center gap-1 mt-1 text-[10px] ${
                          isMe ? 'opacity-80 justify-end' : 'text-[var(--text-secondary)]'
                        }`}
                      >
                        <span>
                          {new Date(msg.createdAt).toLocaleTimeString([], {
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                        </span>
                        {isMe && (
                          <CheckCheck
                            size={13}
                            className={msg.isRead ? 'text-emerald-300' : 'opacity-60'}
                          />
                        )}
                      </div>
                    </div>
                  </div>
                );
              })
            )}
            {isTyping && (
              <div className="flex items-start gap-2">
                <div className="w-8 h-8 rounded-full bg-[var(--accent)]/20 flex items-center justify-center text-[10px] font-bold text-[var(--accent)] shrink-0">
                  {recipientUser?.firstName?.[0] || '?'}
                </div>
                <div className="px-4 py-2.5 rounded-2xl rounded-bl-none bg-[var(--surface-2)] border border-[var(--border)]">
                  <div className="flex gap-1 items-center h-4">
                    {[0, 0.2, 0.4].map((delay) => (
                      <span
                        key={delay}
                        className="w-1.5 h-1.5 rounded-full bg-[var(--text-secondary)] animate-bounce"
                        style={{ animationDelay: `${delay}s` }}
                      />
                    ))}
                  </div>
                </div>
              </div>
            )}
            <div ref={messagesEndRef} />
          </div>

          {/* Quick Reply Chips */}
          <div className="px-3 py-1.5 bg-[var(--surface-1)] border-t border-[var(--border)]/50 flex gap-2 overflow-x-auto scrollbar-hide">
            {["Yo'ldaman 🚘", "Darvoza oldidaman 🏡", "5 daqiqada chiqaman ⏱️", "Manzildaman 📍", "Telefon qiling 📞", "Rahmat! 👍"].map((text) => (
              <button
                key={text}
                type="button"
                onClick={() => {
                  triggerHaptic(15);
                  if (socket && recipientUser?._id && isConnected) {
                    socket.emit('message:send', { rideId, text, receiverId: recipientUser._id });
                  } else {
                    setInputMessage(text);
                  }
                }}
                className="flex-shrink-0 text-xs px-2.5 py-1 rounded-full bg-[var(--surface-2)] border border-[var(--border)] hover:border-[var(--accent)]/40 hover:bg-[var(--accent)]/10 transition-all font-semibold text-[var(--text-primary)]"
              >
                {text}
              </button>
            ))}
          </div>

          {/* Input Form */}
          <form
            onSubmit={handleSendMessage}
            className="p-3 border-t border-[var(--border)] bg-[var(--surface-1)] flex items-center gap-2"
          >
            <input
              type="text"
              value={inputMessage}
              onChange={(e) => {
                setInputMessage(e.target.value);
                if (socket && isConnected) {
                  socket.emit('typing:start', { rideId });
                  if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);
                  typingTimeoutRef.current = setTimeout(() => {
                    socket.emit('typing:stop', { rideId });
                  }, 2000);
                }
              }}
              placeholder="Xabar yozing..."
              className="flex-1 input-base text-sm py-2.5 rounded-xl border border-[var(--border)] bg-[var(--surface-2)] focus:outline-none focus:border-[var(--accent)]"
            />
            <button
              type="submit"
              disabled={!inputMessage.trim() || !isConnected}
              className="p-3 rounded-xl bg-[var(--accent)] text-[var(--text-primary)] hover:opacity-90 transition-opacity disabled:opacity-50 min-h-[48px] min-w-[48px] flex items-center justify-center shrink-0"
            >
              <Send size={18} />
            </button>
          </form>
        </motion.div>
      </div>
    </AnimatePresence>
  );
};

export default ChatModal;
