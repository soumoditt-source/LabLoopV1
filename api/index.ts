/**
 * @file api/index.ts
 * @description Vercel Serverless entry point forwarding `/api/*` requests
 * to the shared Express application exported by `server.ts`.
 */

import app from "../server.ts";

export default app;
