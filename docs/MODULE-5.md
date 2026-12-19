# Module 5 — CampusLoop AI Food Assistant

## Features

- Authenticated `/ai` page with a responsive chat interface.
- Uses the student's stored food preferences and budget as context.
- Optional OpenAI Responses API mode with backend function calling.
- Rule-based demo mode when no OpenAI key is configured.
- Function tools: `search_campus_catalog` and (only with a connected Swiggy account plus selected saved address) `search_swiggy_restaurants`.
- Live Swiggy results are sourced from `search_restaurants`; only results returned with `availabilityStatus === "OPEN"` appear in the live recommendation cards.
- Demo catalog recommendations are always labelled as demo; they are not live availability or verified campus demand.
- Conversation is held in the browser page session only and is not saved to MongoDB.
- 20 request/minute per authenticated request IP at the route, up to 12 messages/request and 1,200 characters/message.
- Discovery-only; no cart, payment, or order placement actions.

## New files

- `backend/src/services/aiAssistant.ts`
- `backend/src/routes/ai.ts`
- `src/lib/aiApi.ts`
- `src/pages/AiAssistantPage.tsx`

## Modified files

- `backend/src/app.ts`
- `backend/.env.example`
- `src/app/App.tsx`
- `src/styles/globals.css`
- `README.md`
- `backend/README.md`

## Environment

```env
OPENAI_API_KEY=
OPENAI_MODEL=gpt-6.3-astra
```
