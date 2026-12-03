# 🤖 AI Chatbot — Full-Stack Next.js Assistant

A modern, full-stack AI Chatbot application built with **Next.js 16**, **OpenRouter**, **Better Auth**, and **Neon PostgreSQL**. It features real-time streaming responses with rich Markdown rendering, persistent user-specific chat history, Google & Email authentication, and AI image capabilities.

![Next.js](https://shields.io)
![TypeScript](https://shields.io)
![Tailwind CSS](https://shields.io)
![Drizzle ORM](https://shields.io)
![Better Auth](https://shields.io)

---

## ✨ Key Features

- **⚡ Real-Time Streaming & Rich Markdown:** Powered by Vercel AI SDK and **Streamdown**, rendering formatted text, lists, tables, and syntax-highlighted code blocks smoothly as tokens stream in.
- **🔐 Secure Authentication:** Full authentication system powered by **Better Auth**, supporting both **Email/Password** and **Google OAuth** with automatic account linking.
- **💾 Persistent Chat History:** Conversations and messages are stored per user in **Neon Serverless PostgreSQL** using **Drizzle ORM**, accessible via a collapsible ChatGPT-style sidebar.
- **🎨 AI Image Generation & Search:** Built-in image generation and search powered by OpenRouter / Unsplash APIs.
- **📱 Responsive & Smart UX:** Collapsible sidebar navigation, smart auto-scroll with manual scroll-up override, and a quick scroll-to-bottom control.

---

## 🛠️ Tech Stack

| Category | Technology |
| :--- | :--- |
| **Framework** | Next.js 16 (App Router & Turbopack), React 19, TypeScript |
| **UI & Styling** | Tailwind CSS, shadcn/ui, Lucide Icons |
| **AI & Streaming** | OpenRouter (`@openrouter/ai-sdk-provider`), Vercel AI SDK, Streamdown |
| **Authentication** | Better Auth (Email/Password + Google OAuth) |
| **Database & ORM** | Neon Serverless PostgreSQL, Drizzle ORM |

---

## 📁 Project Structure

```text
├── app/
│   ├── api/
│   │   ├── auth/[...all]/route.ts   # Better Auth API handler
│   │   ├── chat/route.ts            # Streaming AI chat endpoint
│   │   └── images/route.ts          # Image generation/search endpoint
│   ├── chat/
│   │   ├── [id]/page.tsx            # Dynamic conversation view
│   │   └── page.tsx                 # Creates & redirects to a new chat
│   ├── dashboard/page.tsx           # User dashboard
│   ├── images/page.tsx              # Dedicated image generator/search page
│   ├── login/page.tsx               # Login page
│   ├── signup/page.tsx              # Registration page
│   └── layout.tsx                   # Root layout with Sidebar & Suspense
├── components/
│   ├── app-sidebar.tsx              # Navigation & user chat history sidebar
│   ├── chat-interface.tsx           # Streaming chat UI with Streamdown
│   └── ui/                          # shadcn/ui components
├── db/
│   ├── drizzle.ts                   # Neon PostgreSQL connection
│   └── schema.ts                    # Auth & Chat database tables
└── lib/
    └── auth.ts                      # Better Auth server configuration
```

---

## 🚀 Getting Started

### 1. Prerequisites
- **Node.js** 18.18+ or 20+
- A **PostgreSQL** database (e.g., [Neon](https://neon.tech))
- An **OpenRouter API Key** from [OpenRouter](https://openrouter.ai)
- *(Optional)* **Google OAuth Credentials** from [Google Cloud Console](https://google.com)

### 2. Clone the Repository
```bash
git clone https://github.com
cd ai-chatbot
```

### 3. Install Dependencies
```bash
npm install
```

### 4. Configure Environment Variables
Create a `.env` file in the root directory and add the following variables:

```env
# Database (Neon PostgreSQL)
DATABASE_URL="postgresql://user:password@host/dbname?sslmode=verify-full"

# OpenRouter AI
OPENROUTER_API_KEY="your_openrouter_api_key"

# Better Auth
BETTER_AUTH_SECRET="your_32_character_random_secret_key"
BETTER_AUTH_URL="http://localhost:3000"

# Google OAuth
GOOGLE_CLIENT_ID="your_google_client_id"
GOOGLE_CLIENT_SECRET="your_google_client_secret"
```

### 5. Push Database Schema
Sync your Drizzle schema with your PostgreSQL database:
```bash
npx drizzle-kit push
```

### 6. Run the Development Server
```bash
npm run dev
```
Open [http://localhost:3000](http://localhost:3000) in your browser to view the application.

---

## 👨‍💻 Author

**Ahmed Cabdinuur**  
- Email: ahmedcabdinuur.me@gmail.com

---

## 📄 License

This project is open-source and available under the [MIT License](LICENSE).
