import type { RequestHandler } from "msw";
import { domainHandlers } from "./handlers/index";

export const handlers: RequestHandler[] = [...domainHandlers];
