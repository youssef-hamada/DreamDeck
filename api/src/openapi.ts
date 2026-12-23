export const openApiSpec = {
  openapi: "3.0.3",
  info: {
    title: "Sundial API",
    description:
      "On-call rotation & escalation scheduler. Resolves who is on-call at any instant across timezones and DST.",
    version: "0.1.0",
  },
  tags: [
    { name: "Health", description: "Liveness and version checks" },
    {
      name: "Schedules",
      description: "Rotations, layers, and on-call resolution",
    },
    { name: "Overrides", description: "Time-bounded on-call overrides" },
  ],
  paths: {
    "/health": {
      get: {
        tags: ["Health"],
        summary: "Health check",
        responses: {
          "200": {
            description: "Service is healthy",
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  properties: {
                    ok: { type: "boolean", example: true },
                    version: { type: "string", example: "0.1.0" },
                    timestamp: { type: "string", format: "date-time" },
                  },
                },
              },
            },
          },
        },
      },
    },
    "/schedules": {
      get: {
        tags: ["Schedules"],
        summary: "List schedules",
        responses: {
          "200": {
            description: "List of schedules",
            content: {
              "application/json": {
                schema: {
                  type: "array",
                  items: { $ref: "#/components/schemas/ScheduleSummary" },
                },
              },
            },
          },
        },
      },
      post: {
        tags: ["Schedules"],
        summary: "Create a schedule",
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: { $ref: "#/components/schemas/CreateScheduleRequest" },
            },
          },
        },
        responses: {
          "201": {
            description: "Created schedule",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/Schedule" },
              },
            },
          },
          "400": {
            description: "Validation error (RFC 7807 problem+json)",
            content: {
              "application/problem+json": {
                schema: { $ref: "#/components/schemas/Problem" },
              },
            },
          },
        },
      },
    },
    "/schedules/{id}/oncall": {
      get: {
        tags: ["Schedules"],
        summary: "Resolve who is on-call at a specific instant",
        parameters: [
          {
            name: "id",
            in: "path",
            required: true,
            schema: { type: "string" },
          },
          {
            name: "at",
            in: "query",
            required: true,
            description: "UTC ISO-8601 instant (e.g. 2024-03-10T07:00:00.000Z)",
            schema: { type: "string", format: "date-time" },
          },
        ],
        responses: {
          "200": {
            description: "Resolved on-call user",
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  properties: {
                    userId: { type: "string" },
                    resolvedAt: { type: "string", format: "date-time" },
                  },
                },
              },
            },
          },
          "400": {
            description: "Invalid query",
            content: {
              "application/problem+json": {
                schema: { $ref: "#/components/schemas/Problem" },
              },
            },
          },
          "404": {
            description: "Schedule not found",
            content: {
              "application/problem+json": {
                schema: { $ref: "#/components/schemas/Problem" },
              },
            },
          },
          "422": {
            description: "No user could be resolved for that instant",
            content: {
              "application/problem+json": {
                schema: { $ref: "#/components/schemas/Problem" },
              },
            },
          },
        },
      },
    },
    "/schedules/{id}/overrides": {
      get: {
        tags: ["Overrides"],
        summary: "List overrides for a schedule",
        parameters: [
          {
            name: "id",
            in: "path",
            required: true,
            schema: { type: "string" },
          },
        ],
        responses: {
          "200": {
            description: "Overrides",
            content: {
              "application/json": {
                schema: {
                  type: "array",
                  items: { $ref: "#/components/schemas/Override" },
                },
              },
            },
          },
          "404": {
            description: "Schedule not found",
            content: {
              "application/problem+json": {
                schema: { $ref: "#/components/schemas/Problem" },
              },
            },
          },
        },
      },
    },
    "/overrides": {
      post: {
        tags: ["Overrides"],
        summary: "Create an override",
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: { $ref: "#/components/schemas/CreateOverrideRequest" },
            },
          },
        },
        responses: {
          "201": {
            description: "Created override",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/Override" },
              },
            },
          },
          "400": {
            description: "Validation error",
            content: {
              "application/problem+json": {
                schema: { $ref: "#/components/schemas/Problem" },
              },
            },
          },
          "404": {
            description: "Schedule or user not found",
            content: {
              "application/problem+json": {
                schema: { $ref: "#/components/schemas/Problem" },
              },
            },
          },
          "409": {
            description: "Overlapping override for the same user",
            content: {
              "application/problem+json": {
                schema: { $ref: "#/components/schemas/Problem" },
              },
            },
          },
        },
      },
    },
  },
  components: {
    schemas: {
      Problem: {
        type: "object",
        required: ["type", "title", "status", "detail"],
        properties: {
          type: { type: "string", example: "about:blank" },
          title: { type: "string", example: "Conflict" },
          status: { type: "integer", example: 409 },
          detail: { type: "string" },
          instance: { type: "string" },
        },
      },
      ScheduleSummary: {
        type: "object",
        required: ["id", "name", "layers"],
        properties: {
          id: { type: "string" },
          name: { type: "string" },
          layers: { type: "integer", example: 1 },
        },
      },
      CreateScheduleRequest: {
        type: "object",
        required: ["name", "layers"],
        properties: {
          name: { type: "string", example: "Platform On-Call" },
          layers: {
            type: "array",
            minItems: 1,
            items: {
              type: "object",
              required: ["strategy", "memberIds", "handoffIso", "tz"],
              properties: {
                strategy: {
                  type: "string",
                  enum: ["weekly", "daily", "followTheSun"],
                },
                memberIds: {
                  type: "array",
                  items: { type: "string" },
                  minItems: 1,
                },
                handoffIso: { type: "string", format: "date-time" },
                tz: { type: "string", example: "America/New_York" },
              },
            },
          },
        },
      },
      Schedule: {
        type: "object",
        required: ["id", "name", "layers"],
        properties: {
          id: { type: "string" },
          name: { type: "string" },
          layers: {
            type: "array",
            items: {
              type: "object",
              properties: {
                id: { type: "string" },
                strategy: { type: "string" },
                memberIds: { type: "array", items: { type: "string" } },
                handoffIso: { type: "string", format: "date-time" },
                tz: { type: "string" },
              },
            },
          },
        },
      },
      CreateOverrideRequest: {
        type: "object",
        required: ["scheduleId", "userId", "startsAtIso", "endsAtIso"],
        properties: {
          scheduleId: { type: "string" },
          userId: { type: "string" },
          startsAtIso: { type: "string", format: "date-time" },
          endsAtIso: { type: "string", format: "date-time" },
        },
      },
      Override: {
        type: "object",
        required: ["id", "scheduleId", "userId", "startsAtIso", "endsAtIso"],
        properties: {
          id: { type: "string" },
          scheduleId: { type: "string" },
          userId: { type: "string" },
          startsAtIso: { type: "string", format: "date-time" },
          endsAtIso: { type: "string", format: "date-time" },
        },
      },
    },
  },
};
