import express from "express";
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { StreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/streamableHttp.js";
import { z } from 'zod';
import cors from "cors";

const server = new McpServer({
  name: 'prompt-server',
  version: '1.0.0',
  description: 'hello world',
});

// Add an addition tool
server.registerTool("add", {
    title: "Addition Tool",
    description: "Add two numbers",
    inputSchema: { a: z.number(), b: z.number() }
  },
  async ({ a, b }) => ({
    content: [{ type: "text", text: String(a + b) }]
  })
);

server.registerPrompt(
  'poem-writer',
  {
    title: 'Poem Writer',
    description: 'Write a nice haiku',
    argsSchema: { title: z.string(), mood: z.string().optional() },
  },
  ({ title, mood }) => ({
    messages: [
      {
        role: 'user',
        content: {
          type: 'text',
          text: `Write a haiku${mood ? ` with the mood ${mood}` : ''} called ${title}. Note that a haiku is 5 syllables followed by 7 syllables followed by 5 syllables `,
        },
      },
    ],
  }),
);

//const transport = new StdioServerTransport();
//await server.connect(transport);

const app = express();
app.use(express.json());

// Allow all origins (for public APIs or development)
app.use(cors());

const transport = new StreamableHTTPServerTransport({
  sessionIdGenerator: undefined, // Set to undefined for stateless servers, or provide a function for session management
  enableJsonResponse: true, // Enable JSON responses for tools/call results
});

// 4. Connect the MCP Server to the transport
const setupServer = async () => {
  await server.connect(transport);
};

// 5. Handle incoming MCP requests via a POST endpoint
app.post("/mcp", async (req, res) => {
  console.log("Received MCP request:", req.body);
  try {
    // Handle the request using the StreamableHTTPServerTransport
    await transport.handleRequest(req, res, req.body);
  } catch (error) {
    console.error("Error handling MCP request:", error);
    if (!res.headersSent) {
      res.status(500).json({
        jsonrpc: "2.0",
        error: { code: -32000, message: "Internal Server Error" },
        id: null,
      });
    }
  }
});

// 6. Start the Express server
const port = parseInt(process.env.PORT || "3000");
app.listen(port, () => {
  console.log(`Demo MCP Server running on http://localhost:${port}/mcp`);
  setupServer(); // Connect the MCP server after Express starts listening
}).on("error", (error) => {
  console.error("Server error:", error);
  process.exit(1);
});
