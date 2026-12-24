# Pryzo AI

**Search smarter. Compare better. Buy cheaper.**

Pryzo AI is an AI-powered worldwide product discovery and price comparison platform. It is designed to help users discover products across online markets, collect product information, verify listings, analyze offers, and compare prices through a multi-agent workflow.

The project uses a configurable shopping destination of **Somalia**, with **USD** as its standard display currency.

> **Project status:** Under active development. Some capabilities, including authentication and production deployment, are not yet implemented.

---

## Overview

Finding the best product deal online can be difficult. Prices, product specifications, sellers, availability, and shipping information are spread across different websites.

Pryzo AI aims to simplify this process by coordinating specialized AI agents to research products, extract information, evaluate offers, and organize comparison results.

### Key Goals

- Discover matching products from worldwide online markets.
- Collect product information from relevant product pages.
- Analyze and verify product listings.
- Compare product prices in USD.
- Identify the cheapest matching offers.
- Keep product prices separate from shipping costs.
- Distinguish verified shipping information from estimates.
- Present organized comparison results.

## Features

| Feature | Description |
|---|---|
| Worldwide Product Discovery | Search for products across multiple online markets. |
| Multi-Agent Architecture | Organize product research into specialized agent responsibilities. |
| Product Ingestion | Extract product information from supported product pages. |
| Product Verification | Evaluate product listing information and verification results. |
| Price Analysis | Analyze collected product and price information. |
| Price Comparison | Organize matching offers by product price. |
| Shipping Analysis | Handle shipping information separately from product prices. |
| Search History | Keep recent search history in the current browser. |
| USD Currency | Use USD as the standard comparison currency. |

## How It Works

Pryzo AI is organized around a multi-stage product research workflow.

1. **Search** — Discover candidate product listings.
2. **Planning** — Coordinate the research workflow.
3. **Ingestion** — Retrieve and extract product information.
4. **Verification** — Review product listing information.
5. **Analysis** — Analyze product details and collected data.
6. **Ranking** — Organize matching offers by price.
7. **Reporting** — Prepare results for presentation.

### Multi-Agent Architecture

The source code contains seven agent modules:

| Agent | Responsibility |
|---|---|
| Search Agent | Product discovery and search operations. |
| Planner Agent | Research workflow planning and coordination. |
| Ingestion Agent | Product-page retrieval and information extraction. |
| Verification Agent | Product listing verification. |
| Analysis Agent | Product and offer analysis. |
| Ranking Agent | Price comparison and offer ranking. |
| Report Agent | Organizing information for result presentation. |

OpenRouter is intended to provide AI capabilities used by the agent workflow.

## Product Price vs. Delivered Cost

Pryzo AI treats product price and shipping cost as separate comparison dimensions.

### Product Price Ranking

Ranks matching product offers by their product prices.

### Delivered Cost Ranking

Designed to compare product price plus qualifying shipping costs when verified delivery information for Somalia is available.

Estimated or unknown shipping costs should not be presented as verified delivery costs.

This separation helps users understand what is known about the product price and what is known about delivery.

## Technology Stack

### Frontend
- Next.js 16
- React 19
- TypeScript
- Tailwind CSS 4
- Lucide React
- Base UI

### Backend and Data
- Next.js API Routes
- MongoDB
- Mongoose
- Zod

### AI and Search
- OpenRouter
- Serper API

### Workflow and Processing
- Inngest
- Playwright
- Cheerio
- robots-parser

### Development and Testing
- ESLint
- Prettier
- Vitest
- TypeScript

## Project Structure

```text
pryzo-ai/
├── public/
├── tests/
├── src/
│   ├── agents/
│   │   ├── analysis/
│   │   ├── ingestion/
│   │   ├── planner/
│   │   ├── ranking/
│   │   ├── report/
│   │   ├── search/
│   │   └── verification/
│   │
│   ├── app/
│   │   ├── api/
│   │   │   ├── db/
│   │   │   ├── health/
│   │   │   ├── ingestion/
│   │   │   ├── inngest/
│   │   │   └── search/
│   │   └── search/
│   │
│   ├── components/
│   │   ├── agents/
│   │   ├── comparison/
│   │   ├── dashboard/
│   │   ├── layout/
│   │   ├── products/
│   │   ├── ranking/
│   │   ├── search/
│   │   └── ui/
│   │
│   ├── inngest/
│   │   └── functions/
│   │
│   ├── lib/
│   │   ├── config/
│   │   ├── currency/
│   │   ├── db/
│   │   ├── extraction/
│   │   ├── providers/
│   │   ├── ranking/
│   │   ├── security/
│   │   └── utils/
│   │
│   ├── models/
│   ├── schemas/
│   └── types/
│
├── .env.example
├── .gitignore
├── next.config.ts
├── package.json
├── tsconfig.json
└── README.md
```

## Getting Started

### Prerequisites

Make sure you have the following installed:

- Node.js (LTS recommended)
- npm
- MongoDB database
- Serper API account
- OpenRouter API account

An Inngest development environment is also required for running the background workflow locally.

### 1. Clone the Repository

```bash
git clone https://github.com/YOUR_USERNAME/pryzo-ai.git
cd pryzo-ai
```

Replace `YOUR_USERNAME` with the actual GitHub username after publishing the repository.

### 2. Install Dependencies

```bash
npm install
```

### 3. Configure Environment Variables

Create a local environment file:

```powershell
Copy-Item .env.example .env.local
```

Open `.env.local` and configure the following variables:

```env
NEXT_PUBLIC_APP_URL=http://localhost:3000

MONGODB_URI=your_mongodb_connection_string
MONGODB_DB=your_database_name

SERPER_API_KEY=your_serper_api_key
OPENROUTER_API_KEY=your_openrouter_api_key

INNGEST_EVENT_KEY=your_inngest_event_key
INNGEST_SIGNING_KEY=your_inngest_signing_key
```

**Important:** Never commit `.env.local` or expose API keys, database credentials, or other secrets.

### 4. Run the Development Server

```bash
npm run dev
```

Open:

```text
http://localhost:3000
```

### 5. Run Inngest Locally

In a separate terminal, run:

```bash
npm run inngest
```

This starts the configured local Inngest development CLI.

## Available Scripts

| Command | Description |
|---|---|
| `npm run dev` | Start the Next.js development server. |
| `npm run build` | Build the production application. |
| `npm run start` | Start the production server. |
| `npm run lint` | Run ESLint. |
| `npm run typecheck` | Run TypeScript checks. |
| `npm run format` | Format project files with Prettier. |
| `npm run format:check` | Check formatting. |
| `npm run test` | Run the Vitest test suite. |
| `npm run inngest` | Start the local Inngest development CLI. |

## API Routes

The current source tree includes the following API route groups:

| Route | Purpose |
|---|---|
| `/api/health` | Application health endpoint. |
| `/api/db/health` | Database health endpoint. |
| `/api/ingestion/preview` | Ingestion preview workflow. |
| `/api/search/preview` | Search preview workflow. |
| `/api/search/start` | Start a product search task. |
| `/api/search/tasks` | Search task endpoints. |
| `/api/search/tasks/[taskId]` | Individual search task operations. |
| `/api/search/tasks/[taskId]/ingestion` | Task ingestion information. |
| `/api/search/tasks/[taskId]/ranking` | Task ranking results. |
| `/api/search/tasks/[taskId]/verification` | Task verification information. |
| `/api/inngest` | Inngest event and function endpoint. |

Refer to the source code for the exact request parameters, response schemas, and supported operations.

## Default Configuration

The current application configuration uses:

| Setting | Default |
|---|---|
| Application name | Pryzo AI |
| Market | Worldwide |
| Delivery destination | Somalia (`SO`) |
| Currency | USD |
| Product condition | New |
| Default results | 10 |
| Maximum results | 10 |
| Maximum search markets | 6 |
| Maximum ingestion URLs | 30 |

## Current Development Status

Pryzo AI is actively being developed.

| Component | Status |
|---|---|
| Next.js application foundation | Implemented |
| Multi-agent source structure | Implemented |
| Search integration foundation | Implemented |
| Product ingestion foundation | Implemented |
| Verification and analysis modules | Under development |
| Ranking workflow | Under development |
| Shipping analysis | Under development |
| Authentication | Not yet implemented |
| Production deployment | Not yet configured |

The presence of source modules does not necessarily mean every workflow is production-ready. Features are being tested and improved as development progresses.

## Security

Security is an important part of the project.

- Keep API keys in environment variables.
- Never commit `.env.local`.
- Validate incoming API data.
- Protect database credentials.
- Respect website crawling policies and robots.txt.
- Apply appropriate request and URL validation.
- Implement authentication and task ownership controls before exposing private user data in production.

**Authentication is not yet implemented.** The application should not be considered production-ready for private multi-user usage until appropriate authentication and authorization controls are added.

## Roadmap

Planned development areas include:

- [ ] Complete and test the multi-agent workflow.
- [ ] Improve worldwide product discovery.
- [ ] Improve product data extraction.
- [ ] Strengthen product verification.
- [ ] Complete AI-powered product analysis.
- [ ] Improve product price ranking.
- [ ] Complete verified Somalia shipping analysis.
- [ ] Improve currency conversion and price normalization.
- [ ] Implement user authentication.
- [ ] Add persistent user search history.
- [ ] Add production deployment configuration.
- [ ] Improve automated testing and monitoring.

## Contributing

Contributions are welcome under the MIT License.

If you would like to contribute:

1. Fork the repository.
2. Create a feature branch.
3. Make your changes.
4. Run the relevant checks and tests.
5. Submit a pull request describing your changes.

Please keep changes focused, document important behavior, and avoid committing secrets.

## License

This project is intended to be released under the **MIT License**.

See the [LICENSE](LICENSE) file for the complete license terms.

## Author

**Ahmed Abdinuur Ahmed**

Project: **Pryzo AI**

Tagline: *Search smarter. Compare better. Buy cheaper.*

---

**Pryzo AI — Making worldwide product discovery and price comparison smarter.**
