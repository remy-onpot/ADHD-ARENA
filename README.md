# ADHD Learning Arena

A multi-agent AI study tool designed specifically for ADHD learners. Engage with specialized AI agents, capture knowledge in real-time, and learn through interactive, engaging discussions.

![ADHD Learning Arena](https://img.shields.io/badge/ADHD-Learning%20Arena-indigo?style=for-the-badge)
![Next.js](https://img.shields.io/badge/Next.js-16-black?style=for-the-badge&logo=next.js)
![TypeScript](https://img.shields.io/badge/TypeScript-5.9-blue?style=for-the-badge&logo=typescript)
![Tailwind CSS](https://img.shields.io/badge/Tailwind-4.2-cyan?style=for-the-badge&logo=tailwind-css)
![Supabase](https://img.shields.io/badge/Supabase-Realtime-green?style=for-the-badge&logo=supabase)

## Features

### Multi-Agent AI Courtroom
- **Explainer**: Breaks down complex topics into digestible pieces
- **Skeptic**: Challenges assumptions and asks critical questions
- **Chaos**: Generates creative, out-of-the-box ideas and connections
- **RealWorld**: Grounds concepts in practical applications
- **Judge**: Synthesizes information and provides balanced assessments

### Real-Time Knowledge Capture
- Live chat with AI agents using `@mentions`
- Automatic knowledge node generation
- Confidence scoring (red/yellow/green)
- Markdown-supported notes

### Interactive Tools
- **Doodle Pad**: HTML5 Canvas for visual note-taking
- **Split-Screen Layout**: Chat on the left, notes on the right
- **Responsive Design**: Works on desktop and mobile

### Technical Features
- Real-time updates via Supabase subscriptions
- Server-side AI processing with OpenAI/NVIDIA NIM
- Type-safe with TypeScript
- Modern UI with Tailwind CSS

## Tech Stack

- **Frontend**: Next.js 16, React 19.2, TypeScript 5.9, Tailwind CSS 4.2
- **Backend**: Next.js API Routes (Edge/Node)
- **Database**: Supabase (PostgreSQL + Realtime)
- **AI**: OpenAI SDK (compatible with NVIDIA NIM)
- **Icons**: Lucide React

## Quick Start

### 1. Clone and Install

```bash
git clone https://github.com/yourusername/adhd-learning-arena.git
cd adhd-learning-arena
npm install
```

### 2. Set Up Environment Variables

Copy `.env.local.example` to `.env.local` and fill in your credentials:

```bash
cp .env.local.example .env.local
```

Edit `.env.local`:

```env
# Supabase Configuration
NEXT_PUBLIC_SUPABASE_URL=https://your-project.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your-anon-key

# OpenAI / NVIDIA NIM Configuration
OPENAI_API_KEY=your-api-key
OPENAI_BASE_URL=https://api.openai.com/v1  # Or your NVIDIA NIM endpoint
```

### 3. Set Up Supabase Database

1. Go to your Supabase project dashboard
2. Open the SQL Editor
3. Copy the contents of `supabase/schema.sql`
4. Run the SQL to create tables and enable Realtime

### 4. Run the Development Server

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

## Project Structure

```
adhd-learning-arena/
├── src/
│   ├── app/
│   │   ├── api/
│   │   │   └── chat/
│   │   │       └── route.ts          # AI chat API route
│   │   ├── arena/
│   │   │   └── page.tsx              # Main arena page
│   │   ├── globals.css               # Global styles
│   │   ├── layout.tsx                # Root layout
│   │   └── page.tsx                  # Home (redirects to arena)
│   ├── components/
│   │   ├── Courtroom/
│   │   │   ├── ChatFeed.tsx          # Real-time chat display
│   │   │   └── MentionInput.tsx      # @ mention input
│   │   ├── Tutor/
│   │   │   └── NotesView.tsx         # Knowledge nodes view
│   │   └── Capture/
│   │       └── DoodlePad.tsx         # Canvas drawing component
│   └── utils/
│       └── supabase/
│           ├── client.ts             # Browser Supabase client
│           ├── server.ts             # Server Supabase client
│           └── database.types.ts     # TypeScript types
├── supabase/
│   └── schema.sql                    # Database schema
├── .env.local.example                # Environment variables template
├── next.config.js                    # Next.js configuration
├── eslint.config.mjs                 # ESLint flat configuration
├── postcss.config.mjs                # Tailwind CSS PostCSS configuration
├── tsconfig.json                     # TypeScript configuration
└── package.json                      # Dependencies
```

## Usage Guide

### Chatting with AI Agents

1. Type a message in the input box at the bottom
2. Use `@` to mention specific agents:
   - `@Explainer` - Get clear explanations
   - `@Skeptic` - Challenge your understanding
   - `@Chaos` - Get creative perspectives
   - `@RealWorld` - See practical applications
   - `@Judge` - Get a balanced summary

3. Press Enter to send
4. Watch as agents respond in real-time!

### Managing Knowledge Nodes

- Knowledge nodes are automatically generated from AI discussions
- View them in the right panel under "Notes"
- Filter by confidence level (red/yellow/green)
- Search topics using the search bar

### Using the Doodle Pad

1. Switch to the "Doodle" tab in the right panel
2. Select a tool (pencil or eraser)
3. Choose a color and brush size
4. Draw freely on the canvas
5. Download your doodles as PNG images

## Configuration

### Using NVIDIA NIM Instead of OpenAI

To use NVIDIA NIM for AI inference:

1. Update your `.env.local`:

```env
OPENAI_BASE_URL=https://integrate.api.nvidia.com/v1
OPENAI_API_KEY=your-nvidia-nim-api-key
OPENAI_MODEL=meta/llama3-70b-instruct
```

2. The OpenAI SDK will automatically use the NVIDIA NIM endpoint

### Customizing Agent Prompts

Edit the `AGENT_PROMPTS` object in `src/app/api/chat/route.ts` to customize each agent's personality and behavior.

## Deployment

### Deploy to Vercel

1. Push your code to GitHub
2. Import your repository on [Vercel](https://vercel.com)
3. Add your environment variables in the Vercel dashboard
4. Deploy!

### Environment Variables for Production

Make sure to set these in your production environment:

- `NEXT_PUBLIC_SUPABASE_URL`
- `NEXT_PUBLIC_SUPABASE_ANON_KEY`
- `OPENAI_API_KEY`
- `OPENAI_BASE_URL` (if using NVIDIA NIM)

## Contributing

Contributions are welcome! Please feel free to submit a Pull Request.

1. Fork the repository
2. Create your feature branch (`git checkout -b feature/AmazingFeature`)
3. Commit your changes (`git commit -m 'Add some AmazingFeature'`)
4. Push to the branch (`git push origin feature/AmazingFeature`)
5. Open a Pull Request

## License

This project is licensed under the MIT License - see the [LICENSE](LICENSE) file for details.

## Acknowledgments

- Built with [Next.js](https://nextjs.org/)
- Powered by [Supabase](https://supabase.com/)
- AI by [OpenAI](https://openai.com/) / [NVIDIA NIM](https://www.nvidia.com/en-us/ai/)
- Icons by [Lucide](https://lucide.dev/)

## Support

If you find this project helpful, please consider giving it a ⭐ on GitHub!

For questions or support, please open an issue on GitHub.

---

**Happy Learning! 🧠✨**
