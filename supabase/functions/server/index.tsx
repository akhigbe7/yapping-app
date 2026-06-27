import { Hono } from "npm:hono";
import { cors } from "npm:hono/cors";
import { logger } from "npm:hono/logger";
import * as kv from "./kv_store.tsx";
import { createClient } from "jsr:@supabase/supabase-js@2.49.8";

const app = new Hono();

// Enable logger
app.use('*', logger(console.log));

// Enable CORS for all routes and methods
app.use(
  "/*",
  cors({
    origin: "*",
    allowHeaders: ["Content-Type", "Authorization"],
    allowMethods: ["GET", "POST", "PUT", "DELETE", "OPTIONS"],
    exposeHeaders: ["Content-Length"],
    maxAge: 600,
  }),
);

// Health check endpoint
app.get("/make-server-78942eef/health", (c) => {
  return c.json({ status: "ok" });
});

app.post("/make-server-78942eef/signup", async (c) => {
  try {
    const { email, password, name } = await c.req.json();
    if (!email || !password || !name) {
      return c.json({ error: "Missing required fields" }, 400);
    }

    const supabase = createClient(
      Deno.env.get('SUPABASE_URL') || '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') || ''
    );

    const { data, error } = await supabase.auth.admin.createUser({
      email,
      password,
      user_metadata: { name },
      // Automatically confirm the user's email since an email server hasn't been configured.
      email_confirm: true
    });

    if (error) {
      console.error("Signup error:", error);
      return c.json({ error: error.message }, 400);
    }

    const user = data.user;
    
    // Save user info to KV store for easy querying
    await kv.set(`user_${user.id}`, {
      id: user.id,
      email: user.email,
      name: name,
      avatarUrl: `https://api.dicebear.com/7.x/avataaars/svg?seed=${user.id}`,
    });

    return c.json({ success: true, user: data.user });
  } catch (error: any) {
    console.error("Internal signup error:", error);
    return c.json({ error: error.message }, 500);
  }
});

// Middleware to check Auth for following routes
app.use("/make-server-78942eef/api/*", async (c, next) => {
  const authHeader = c.req.header("Authorization");
  if (!authHeader) {
    return c.json({ error: "Unauthorized" }, 401);
  }
  const accessToken = authHeader.split(" ")[1];
  
  const supabase = createClient(
    Deno.env.get('SUPABASE_URL') || '',
    Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') || ''
  );
  
  const { data: { user }, error } = await supabase.auth.getUser(accessToken);
  if (!user || error) {
    console.error("Auth error:", error);
    return c.json({ error: "Unauthorized" }, 401);
  }
  
  c.set("user", user);
  await next();
});

app.get("/make-server-78942eef/api/users", async (c) => {
  try {
    const users = await kv.getByPrefix("user_");
    return c.json({ users });
  } catch (error: any) {
    console.error("Error fetching users:", error);
    return c.json({ error: error.message }, 500);
  }
});

app.post("/make-server-78942eef/api/messages", async (c) => {
  try {
    const user = c.get("user");
    const { receiverId, text } = await c.req.json();
    
    if (!receiverId || !text) {
      return c.json({ error: "Missing required fields" }, 400);
    }
    
    const sortedIds = [user.id, receiverId].sort();
    const chatId = `${sortedIds[0]}_${sortedIds[1]}`;
    const timestamp = Date.now();
    const randomId = Math.random().toString(36).substring(7);
    
    const message = {
      id: `msg_${timestamp}_${randomId}`,
      senderId: user.id,
      receiverId,
      text,
      timestamp,
      chatId
    };
    
    await kv.set(`message_${chatId}_${timestamp}_${randomId}`, message);
    
    return c.json({ success: true, message });
  } catch (error: any) {
    console.error("Error sending message:", error);
    return c.json({ error: error.message }, 500);
  }
});

app.get("/make-server-78942eef/api/messages/:receiverId", async (c) => {
  try {
    const user = c.get("user");
    const receiverId = c.req.param("receiverId");
    
    const sortedIds = [user.id, receiverId].sort();
    const chatId = `${sortedIds[0]}_${sortedIds[1]}`;
    
    const messages = await kv.getByPrefix(`message_${chatId}_`);
    
    // Sort by timestamp
    messages.sort((a, b) => a.timestamp - b.timestamp);
    
    return c.json({ messages });
  } catch (error: any) {
    console.error("Error fetching messages:", error);
    return c.json({ error: error.message }, 500);
  }
});

Deno.serve(app.fetch);