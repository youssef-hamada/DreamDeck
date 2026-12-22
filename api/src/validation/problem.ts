import type { FastifyReply } from "fastify";

/**
 * RFC 7807 Problem Details for HTTP APIs.
 * Content-Type: application/problem+json
 */
export interface ProblemDetails {
  type: string;
  title: string;
  status: number;
  detail: string;
  instance?: string;
}

export function sendProblem(
  reply: FastifyReply,
  status: number,
  title: string,
  detail: string,
  type = "about:blank",
  instance?: string,
) {
  const body: ProblemDetails = { type, title, status, detail };
  if (instance) body.instance = instance;
  return reply
    .status(status)
    .header("content-type", "application/problem+json")
    .send(body);
}
