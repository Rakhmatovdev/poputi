import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Send, X, MessageSquare, CheckCheck, User as UserIcon, Image as ImageIcon, MapPin } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useSocket } from '../../context/SocketContext';
import { useAuthStore } from '../../store/authStore';
import { triggerHaptic } from '../../hooks/useHaptic';
import { rideApi } from '../../api/rideApi';
import { useToast } from './useToast';
import type { Message, User } from '../../types';

function resolveMediaUrl(filePath?: string | null) {
  if (!filePath) return null;
  if (filePath.startsWith('http')) return filePath;
  const base = (import.meta.env.VITE_API_URL || 'http://localhost:5000/api').replace(/\/api\/?$/, '');
  return `${base}${filePath.startsWith('/') ? '' : '/'}${filePath}`;
}

interface ChatModalProps {
  isOpen: boolean;
  onClose: () => void;
  rideId: string;
  recipientUser?: Partial<User>;
}

function mergeMessages(current: Message[], incoming: Message[]) {
  const byId = new Map(current.map((message) => [message._id, message]));
  for (const message of incoming) {
    const previous = byId.get(message._id);
    byId.set(message._id, previous?.isRead && !message.isRead ? { ...message, isRead: true } : message);
  }
  return [...byId.values()].sort((a, b) => a.createdAt.localeCompare(b.createdAt) || a._id.localeCompare(b._id));
}

function getReceiverId({ receiver }: Message) {
  return typeof receiver === 'string' ? receiver : receiver?._id;
}

export const ChatModal: React.FC<ChatModalProps> = ({
  isOpen,
  onClose,
  rideId,
  recipientUser,
}) => {
  const { t } = useTranslation();
  const { showToast } = useToast();
  const { socket, isConnected } = useSocket();
  const currentUserId = useAuthStore((s) => s.user?._id);
  const [messages, setMessages] = useState<Message[]>([]);
  const [inputMessage, setInputMessage] = useState('');
  const [uploadingImage, setUploadingImage] = useState(false);
  const [sendingLocation, setSendingLocation] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const [isChatReady, setIsChatReady] = useState(false);
  const [isTyping, setIsTyping] = useState(false);
  const outgoingTypingTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  useEffect(() => {
    if (!isOpen || !socket || !rideId || !currentUserId) return;
    let joined = false;
    let incomingTypingTimer: ReturnType<typeof setTimeout> | undefined;

    const resetConnection = () => {
      joined = false;
      setIsChatReady(false);
      setIsTyping(false);
      clearTimeout(incomingTypingTimer);
      clearTimeout(outgoingTypingTimer.current);
    };
    const joinRide = () => {
      resetConnection();
      socket.emit('ride:join', { rideId });
    };
    const handleJoined = (data: { rideId: string }) => {
      if (data.rideId !== rideId || joined) return;
      joined = true;
      setIsChatReady(true);
      socket.emit('messages:get', { rideId, page: 1, limit: 50 });
    };

    const handleMessagesList = (data: { messages: Message[]; rideId: string }) => {
      if (data.rideId === rideId) {
        setMessages((previous) => mergeMessages(previous, data.messages));

        // Mark unread messages as read
        const unreadIds = data.messages
          .filter((m) => !m.isRead && getReceiverId(m) === currentUserId)
          .map((m) => m._id);

        if (unreadIds.length > 0) {
          socket.emit('message:read', { rideId, messageIds: unreadIds });
        }
      }
    };

    const handleNewMessage = (data: { message: Message; rideId: string }) => {
      if (data.rideId === rideId) {
        setMessages((previous) => mergeMessages(previous, [data.message]));

        if (getReceiverId(data.message) === currentUserId) {
          socket.emit('message:read', { rideId, messageIds: [data.message._id] });
        }
      }
    };

    const handleReadAck = (data: { messageIds: string[]; rideId: string }) => {
      if (data.rideId !== rideId) return;
      const read = new Set(data.messageIds);
      setMessages((previous) => previous.map((message) => (
        !message.isRead && read.has(message._id) ? { ...message, isRead: true } : message
      )));
    };

    const handleTypingUpdate = (data: { userId: string; rideId: string; isTyping: boolean }) => {
      if (data.rideId === rideId && data.userId !== currentUserId) {
        clearTimeout(incomingTypingTimer);
        setIsTyping(data.isTyping);
        if (data.isTyping) {
          incomingTypingTimer = setTimeout(() => setIsTyping(false), 3000);
        }
      }
    };

    socket.on('connect', joinRide);
    socket.on('disconnect', resetConnection);
    socket.on('ride:joined', handleJoined);
    socket.on('messages:list', handleMessagesList);
    socket.on('message:new', handleNewMessage);
    socket.on('message:read:ack', handleReadAck);
    socket.on('typing:update', handleTypingUpdate);
    if (socket.connected) joinRide();
    else resetConnection();

    return () => {
      socket.off('connect', joinRide);
      socket.off('disconnect', resetConnection);
      socket.off('ride:joined', handleJoined);
      socket.off('messages:list', handleMessagesList);
      socket.off('message:new', handleNewMessage);
      socket.off('message:read:ack', handleReadAck);
      socket.off('typing:update', handleTypingUpdate);
      clearTimeout(incomingTypingTimer);
      clearTimeout(outgoingTypingTimer.current);
    };
  }, [isOpen, socket, rideId, currentUserId]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length]);

  const handleSendMessage = (e: React.FormEvent) => {
    e.preventDefault();
    if (!inputMessage.trim() || !socket?.connected || !isChatReady || !rideId) return;

    const receiverId = recipientUser?._id;
    if (!receiverId) return;

    socket.emit('message:send', {
      rideId,
      text: inputMessage.trim(),
      receiverId,
    });

    clearTimeout(outgoingTypingTimer.current);
    socket.emit('typing:stop', { rideId });
    setInputMessage('');
  };

  const handleImagePick = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !socket?.connected || !isChatReady || !recipientUser?._id) return;
    setUploadingImage(true);
    try {
      const imageUrl = await rideApi.uploadChatImage(rideId, file);
      socket.emit('message:send', {
        rideId,
        receiverId: recipientUser._id,
        type: 'image',
        imageUrl,
        text: 'Rasm',
      });
    } catch {
      showToast('Rasm yuklanmadi', 'error');
    } finally {
      setUploadingImage(false);
    }
  };

  const handleSendLocation = () => {
    if (!navigator.geolocation || !socket?.connected || !isChatReady || !recipientUser?._id) {
      showToast('Joylashuvni aniqlab bo‘lmadi', 'error');
      return;
    }
    setSendingLocation(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        socket.emit('message:send', {
          rideId,
          receiverId: recipientUser._id,
          type: 'location',
          location: { lat: pos.coords.latitude, lng: pos.coords.longitude, label: 'Mening joylashuvim' },
          text: 'Joylashuv yuborildi',
        });
        setSendingLocation(false);
      },
      () => {
        setSendingLocation(false);
        showToast('GPS ruxsati berilmagan', 'error');
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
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
                <p role="status" className="text-[11px] text-[var(--text-secondary)]">
                  {t(isConnected && isChatReady ? 'chat.connected' : 'chat.connecting')}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label={t('common.cancel')}
              className="p-2 rounded-xl text-[var(--text-secondary)] hover:bg-[var(--border)] transition-colors min-h-[44px] min-w-[44px] flex items-center justify-center"
            >
              <X size={20} />
            </button>
          </div>

          {/* Messages Body */}
          <div className="flex-1 overflow-y-auto p-4 space-y-3 bg-gradient-to-b from-transparent to-[var(--surface-2)]/30">
            {messages.length === 0 ? (
              <div className="h-full flex flex-col items-center justify-center text-center text-[var(--text-secondary)] space-y-2 py-8">
                <MessageSquare size={36} className="text-[var(--text-secondary)]/45 animate-float" />
                <p className="text-sm font-medium">Suhbatni boshlang</p>
                <p className="text-xs opacity-75">Safar va manzil tafsilotlarini kelishib oling.</p>
              </div>
            ) : (
              messages.map((msg) => {
                const isMe = msg.sender?._id === currentUserId;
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
                      {msg.type === 'image' && msg.imageUrl ? (
                        <a
                          href={resolveMediaUrl(msg.imageUrl) || '#'}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="block mb-1"
                        >
                          <img
                            src={resolveMediaUrl(msg.imageUrl) || ''}
                            alt="Chat rasmi"
                            className="max-h-48 rounded-xl object-cover border border-black/10"
                          />
                        </a>
                      ) : msg.type === 'location' && msg.location ? (
                        <a
                          href={`https://yandex.com/maps/?pt=${msg.location.lng},${msg.location.lat}&z=16&l=map`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="flex items-center gap-2 underline font-semibold"
                        >
                          <MapPin size={15} className="shrink-0" />
                          <span>{msg.location.label || 'Xaritada ochish'}</span>
                        </a>
                      ) : (
                        <p className="whitespace-pre-wrap break-words">{msg.text}</p>
                      )}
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
                            role="img"
                            aria-label={t(msg.isRead ? 'chat.read' : 'chat.sent')}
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
                  if (socket?.connected && recipientUser?._id && isChatReady) {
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
              ref={fileInputRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={handleImagePick}
            />
            <button
              type="button"
              disabled={uploadingImage || !isConnected || !isChatReady}
              onClick={() => fileInputRef.current?.click()}
              title="Rasm yuborish"
              aria-label="Rasm yuborish"
              className="p-2.5 rounded-xl bg-[var(--surface-2)] border border-[var(--border)] text-[var(--text-secondary)] hover:text-[var(--accent)] transition-colors disabled:opacity-50 min-h-[44px] min-w-[44px] flex items-center justify-center shrink-0"
            >
              <ImageIcon size={18} />
            </button>
            <button
              type="button"
              disabled={sendingLocation || !isConnected || !isChatReady}
              onClick={handleSendLocation}
              title="Joylashuv yuborish"
              aria-label="Joylashuv yuborish"
              className="p-2.5 rounded-xl bg-[var(--surface-2)] border border-[var(--border)] text-[var(--text-secondary)] hover:text-[var(--accent)] transition-colors disabled:opacity-50 min-h-[44px] min-w-[44px] flex items-center justify-center shrink-0"
            >
              <MapPin size={18} />
            </button>
            <input
              type="text"
              value={inputMessage}
              maxLength={2000}
              onChange={(e) => {
                setInputMessage(e.target.value);
                if (socket?.connected && isChatReady) {
                  socket.emit('typing:start', { rideId });
                  clearTimeout(outgoingTypingTimer.current);
                  outgoingTypingTimer.current = setTimeout(() => {
                    if (socket.connected) socket.emit('typing:stop', { rideId });
                  }, 2000);
                }
              }}
              aria-label={t('chat.placeholder')}
              placeholder={t('chat.placeholder')}
              className="min-w-0 flex-1 input-base text-sm py-2.5 rounded-xl border border-[var(--border)] bg-[var(--surface-2)] focus:outline-none focus:border-[var(--accent)]"
            />
            <button
              type="submit"
              aria-label={t('chat.send')}
              disabled={!inputMessage.trim() || !isConnected || !isChatReady}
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
