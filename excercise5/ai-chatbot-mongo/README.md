# MongoDB Multi-Tool AI Chatbot

## Setup Instructions
1. Install dependencies: `npm install`
2. Add `MONGODB_URI`, `OPENAI_API_KEY`, and `OMDB_API_KEY` to `.env.local`
3. Start the server: `npm run dev`
4. Open `http://localhost:3000` and click **Load Sample Data** to populate MongoDB.
5. Run tests: `npx vitest`

## Troubleshooting
- **MongoDB Connection Error:** Ensure MongoDB service is running (`mongod`) or your Atlas IP whitelist is configured.
- **OMDb "Invalid API Key":** Verify you clicked the activation link sent to your email by omdbapi.com.
- **Empty Database Results:** Click the **Load Sample Data** button on the top right to seed `movies`, `users`, and `reviews`.
