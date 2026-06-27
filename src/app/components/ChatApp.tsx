import { useEffect, useState, useRef } from "react";
import { supabase, SERVER_URL } from "../supabase";
import { toast } from "sonner";
import { LogOut, Send, Search, User, MessageCircle } from "lucide-react";
import clsx from "clsx";

interface ChatUser {
  id: string;
  name: string;
  email: string;
  avatarUrl: string;
}

interface Message {
  id: string;
  senderId: string;
  receiverId: string;
  text: string;
  timestamp: number;
}

export function ChatApp() {
  const [currentUser, setCurrentUser] = useState<any>(null);
  const [users, setUsers] = useState<ChatUser[]>([]);
  const [selectedUser, setSelectedUser] = useState<ChatUser | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [newMessage, setNewMessage] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const messagesEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      setCurrentUser(session?.user || null);
    });
  }, []);

  useEffect(() => {
    if (!currentUser) return;

    const fetchUsers = async () => {
      try {
        const { data: { session } } = await supabase.auth.getSession();
        const res = await fetch(`${SERVER_URL}/api/users`, {
          headers: { Authorization: `Bearer ${session?.access_token}` },
        });
        const data = await res.json();
        if (res.ok) {
          // Filter out current user
          setUsers(data.users.filter((u: ChatUser) => u.id !== currentUser.id));
        }
      } catch (error) {
        console.error("Failed to fetch users", error);
      }
    };

    fetchUsers();
    // Refresh users list occasionally
    const interval = setInterval(fetchUsers, 10000);
    return () => clearInterval(interval);
  }, [currentUser]);

  useEffect(() => {
    if (!selectedUser || !currentUser) return;

    const fetchMessages = async () => {
      try {
        const { data: { session } } = await supabase.auth.getSession();
        const res = await fetch(`${SERVER_URL}/api/messages/${selectedUser.id}`, {
          headers: { Authorization: `Bearer ${session?.access_token}` },
        });
        const data = await res.json();
        if (res.ok) {
          setMessages(data.messages);
        }
      } catch (error) {
        console.error("Failed to fetch messages", error);
      }
    };

    fetchMessages();
    const interval = setInterval(fetchMessages, 3000); // Polling for new messages
    return () => clearInterval(interval);
  }, [selectedUser, currentUser]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newMessage.trim() || !selectedUser) return;

    const optimisticMessage: Message = {
      id: `temp-${Date.now()}`,
      senderId: currentUser.id,
      receiverId: selectedUser.id,
      text: newMessage,
      timestamp: Date.now(),
    };

    setMessages([...messages, optimisticMessage]);
    setNewMessage("");

    try {
      const { data: { session } } = await supabase.auth.getSession();
      await fetch(`${SERVER_URL}/api/messages`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${session?.access_token}`,
        },
        body: JSON.stringify({
          receiverId: selectedUser.id,
          text: optimisticMessage.text,
        }),
      });
    } catch (error) {
      toast.error("Failed to send message");
    }
  };

  const handleLogout = async () => {
    await supabase.auth.signOut();
  };

  const filteredUsers = users.filter((u) =>
    u.name.toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <div className="flex-1 flex h-screen bg-[#dadbd4]">
      {/* Sidebar */}
      <div className="w-[30%] min-w-[300px] border-r border-gray-300 bg-white flex flex-col h-full z-10">
        {/* Sidebar Header */}
        <div className="bg-[#f0f2f5] h-[60px] px-4 flex items-center justify-between border-b border-gray-300 flex-shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-gray-300 overflow-hidden flex items-center justify-center">
              <User className="text-gray-500 w-6 h-6" />
            </div>
            <span className="font-semibold text-gray-800">
              {currentUser?.user_metadata?.name || currentUser?.email}
            </span>
          </div>
          <button
            onClick={handleLogout}
            className="text-gray-600 hover:text-gray-800 p-2 rounded-full hover:bg-gray-200 transition"
            title="Log out"
          >
            <LogOut size={20} />
          </button>
        </div>

        {/* Search */}
        <div className="p-2 border-b border-gray-200 bg-white">
          <div className="bg-[#f0f2f5] rounded-lg flex items-center px-3 py-1.5">
            <Search size={18} className="text-gray-500 mr-2" />
            <input
              type="text"
              placeholder="Search or start new chat"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="bg-transparent border-none outline-none flex-1 text-sm text-gray-800 placeholder-gray-500"
            />
          </div>
        </div>

        {/* Contact List */}
        <div className="flex-1 overflow-y-auto bg-white">
          {filteredUsers.length === 0 ? (
            <div className="p-6 text-center text-gray-500 text-sm">
              No contacts found.
            </div>
          ) : (
            filteredUsers.map((u) => (
              <button
                key={u.id}
                onClick={() => setSelectedUser(u)}
                className={clsx(
                  "w-full flex items-center px-4 py-3 border-b border-gray-100 hover:bg-[#f5f6f6] transition text-left",
                  selectedUser?.id === u.id && "bg-[#f0f2f5]"
                )}
              >
                <img
                  src={u.avatarUrl}
                  alt={u.name}
                  className="w-12 h-12 rounded-full mr-4 bg-gray-200"
                />
                <div className="flex-1 overflow-hidden">
                  <h3 className="font-medium text-gray-900 truncate">{u.name}</h3>
                  <p className="text-sm text-gray-500 truncate">{u.email}</p>
                </div>
              </button>
            ))
          )}
        </div>
      </div>

      {/* Main Chat Area */}
      {selectedUser ? (
        <div className="flex-1 flex flex-col h-full bg-[#efeae2] relative">
          {/* Chat Background Pattern (Optional subtle texture) */}
          <div 
            className="absolute inset-0 opacity-10 pointer-events-none"
            style={{
              backgroundImage: 'url("https://www.transparenttextures.com/patterns/cubes.png")',
            }}
          />

          {/* Chat Header */}
          <div className="bg-[#f0f2f5] h-[60px] px-4 flex items-center border-b border-gray-300 z-10 flex-shrink-0">
            <img
              src={selectedUser.avatarUrl}
              alt={selectedUser.name}
              className="w-10 h-10 rounded-full mr-4 bg-gray-200"
            />
            <div>
              <h2 className="font-semibold text-gray-800">{selectedUser.name}</h2>
            </div>
          </div>

          {/* Messages */}
          <div className="flex-1 overflow-y-auto p-4 z-10 space-y-3 flex flex-col">
            {messages.map((msg) => {
              const isMine = msg.senderId === currentUser?.id;
              return (
                <div
                  key={msg.id}
                  className={clsx(
                    "max-w-[70%] rounded-lg px-4 py-2 text-sm shadow-sm relative group",
                    isMine
                      ? "bg-[#d9fdd3] text-gray-900 self-end rounded-tr-none"
                      : "bg-white text-gray-900 self-start rounded-tl-none"
                  )}
                >
                  <div className="break-words">{msg.text}</div>
                  <div className="text-[10px] text-gray-500 text-right mt-1 opacity-70">
                    {new Date(msg.timestamp).toLocaleTimeString([], {
                      hour: '2-digit',
                      minute: '2-digit'
                    })}
                  </div>
                </div>
              );
            })}
            <div ref={messagesEndRef} />
          </div>

          {/* Input Area */}
          <div className="bg-[#f0f2f5] px-4 py-3 flex items-center z-10 flex-shrink-0">
            <form onSubmit={handleSendMessage} className="flex-1 flex items-center gap-2">
              <input
                type="text"
                placeholder="Type a message"
                value={newMessage}
                onChange={(e) => setNewMessage(e.target.value)}
                className="flex-1 py-2.5 px-4 rounded-lg outline-none bg-white border border-transparent focus:border-gray-300 text-sm"
              />
              <button
                type="submit"
                disabled={!newMessage.trim()}
                className="p-2.5 rounded-full text-gray-500 hover:text-gray-700 disabled:opacity-50 transition"
              >
                <Send size={22} className="ml-1" />
              </button>
            </form>
          </div>
        </div>
      ) : (
        <div className="flex-1 flex flex-col items-center justify-center bg-[#f0f2f5] border-l border-gray-300">
          <div className="max-w-md text-center">
            <div className="w-24 h-24 bg-gray-200 rounded-full flex items-center justify-center mx-auto mb-6">
              <MessageCircle className="text-gray-400 w-12 h-12" />
            </div>
            <h2 className="text-3xl font-light text-gray-700 mb-4">WhatsApp Web Clone</h2>
            <p className="text-gray-500 text-sm">
              Send and receive messages without keeping your phone online.
              <br />
              Select a contact from the left menu to start chatting.
            </p>
          </div>
        </div>
      )}
    </div>
  );
}