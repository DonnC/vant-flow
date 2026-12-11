import { Server } from "@modelcontextprotocol/sdk/server/index.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { SSEServerTransport } from "@modelcontextprotocol/sdk/server/sse.js";
import express from "express";
import cors from "cors";
import {
    CallToolRequestSchema,
    ListToolsRequestSchema,
} from "@modelcontextprotocol/sdk/types.js";
import { VantSchemaBuilder } from "./utils/schema-builder.js";
import { VantMockGenerator } from "./utils/mock-generator.js";
import * as fs from "fs";
import * as path from "path";
import { BUILDER_CONTRACT_DOCS, EXAMPLE_SCHEMAS_DOCS, FIELD_TYPE_CATALOG, FRM_API_DOCS, RENDERER_CONTRACT_DOCS, SCHEMA_MODEL_DOCS, buildCapabilitiesSnapshot } from "./docs.js";
import { verifySchemaShape } from "./schema-checks.js";

const LOG_DIR = path.join(process.cwd(), "logs");
const LOG_FILE = path.join(LOG_DIR, "mcp.log");

if (!fs.existsSync(LOG_DIR)) {
    fs.mkdirSync(LOG_DIR, { recursive: true });
}

function logToFile(message: string, isError: boolean = false) {
    const timestamp = new Date().toISOString();
    const type = isError ? "[ERROR]" : "[INFO]";
    const logMessage = `${timestamp} ${type} ${message}\n`;
    fs.appendFileSync(LOG_FILE, logMessage);
    if (isError) {
        console.error(message);
    } else {
        console.log(message);
    }
}

const builder = new VantSchemaBuilder();
const mockGen = new VantMockGenerator();

function createVantServer() {
    const server = new Server(
        {
            name: "vant-flow-server",
            version: "1.0.0",
        },
        {
            capabilities: {
                tools: {},
            },
        }
    );

    registerHandlers(server);
    return server;
}

function registerHandlers(server: Server) {
    server.setRequestHandler(ListToolsRequestSchema, async () => {
        return {
            tools: [
                {
                    name: "create_form_from_prompt",
                    description: "[MAGIC] Generate a Vant Flow form from a natural language prompt.",
                    inputSchema: { type: "object", properties: { prompt: { type: "string", description: "Describe the form" } }, required: ["prompt"] },
                },
                {
                    name: "get_models",
                    description: "Get the frm API, schema model, renderer contract, and builder authoring docs.",
                    inputSchema: { type: "object", properties: {} },
                },
                {
                    name: "get_field_types",
                    description: "Get the complete Vant Flow field type catalog.",
                    inputSchema: { type: "object", properties: {} },
                },
                {
                    name: "get_capabilities",
                    description: "Get a compact JSON summary of Vant MCP capabilities, workflows, and contracts.",
                    inputSchema: { type: "object", properties: {} },
                },
                {
                    name: "get_renderer_contract",
                    description: "Get the renderer runtime contract and event surface.",
                    inputSchema: { type: "object", properties: {} },
                },
                {
                    name: "get_builder_contract",
                    description: "Get the builder authoring and preview contract.",
                    inputSchema: { type: "object", properties: {} },
                },
                {
                    name: "get_example_schemas",
                    description: "Get example-schema guidance that demonstrates advanced Vant patterns.",
                    inputSchema: { type: "object", properties: {} },
                },
                {
                    name: "analyze_schema",
                    description: "AI-friendly summary of a Vant schema, including detected issues.",
                    inputSchema: { type: "object", properties: { schema: { type: "object", description: "The DocumentDefinition to analyze" } }, required: ["schema"] },
                },
                {
                    name: "describe_schema",
                    description: "Generate a natural-language explanation of a Vant schema.",
                    inputSchema: { type: "object", properties: { schema: { type: "object", description: "The DocumentDefinition to describe" } }, required: ["schema"] },
                },
                {
                    name: "verify_schema",
                    description: "Check a Vant schema for structural and authoring issues.",
                    inputSchema: { type: "object", properties: { schema: { type: "object", description: "The DocumentDefinition to verify" } }, required: ["schema"] },
                },
                {
                    name: "scaffold_from_blueprint",
                    description: "Scaffold a complete Vant Flow form using a structured blueprint.",
                    inputSchema: { type: "object", properties: { blueprint: { type: "object", required: ["title"] } }, required: ["blueprint"] },
                },
                {
                    name: "add_step",
                    description: "Add a new step to a multi-step form.",
                    inputSchema: { type: "object", properties: { schema: { type: "object" }, title: { type: "string" }, description: { type: "string" } }, required: ["schema", "title"] },
                },
                {
                    name: "add_section",
                    description: "Add a section to a form or specific step.",
                    inputSchema: { type: "object", properties: { schema: { type: "object" }, label: { type: "string" }, stepId: { type: "string" }, props: { type: "object" } }, required: ["schema", "label"] },
                },
                {
                    name: "add_field",
                    description: "Add a field to a specific section.",
                    inputSchema: { type: "object", properties: { schema: { type: "object" }, sectionId: { type: "string" }, label: { type: "string" }, fieldtype: { type: "string" }, props: { type: "object" } }, required: ["schema", "sectionId", "label", "fieldtype"] },
                },
                {
                    name: "update_field",
                    description: "Update field properties.",
                    inputSchema: { type: "object", properties: { schema: { type: "object" }, fieldname: { type: "string" }, props: { type: "object" } }, required: ["schema", "fieldname", "props"] },
                },
                {
                    name: "update_client_script",
                    description: "Set or update the form's client-side JavaScript logic.",
                    inputSchema: { type: "object", properties: { schema: { type: "object" }, script: { type: "string" } }, required: ["schema", "script"] },
                },
                {
                    name: "configure_actions",
                    description: "Update the form's action configuration, including custom actions.",
                    inputSchema: { type: "object", properties: { schema: { type: "object" }, actions: { type: "object" } }, required: ["schema", "actions"] },
                },
                {
                    name: "set_intro",
                    description: "Set the form intro banner text and optional intro color.",
                    inputSchema: { type: "object", properties: { schema: { type: "object" }, intro_text: { type: "string" }, intro_color: { type: "string", enum: ["blue", "orange", "red", "gray"] } }, required: ["schema", "intro_text"] },
                },
                {
                    name: "generate_mock_data",
                    description: "Generate mock JSON data that more closely resembles renderer output.",
                    inputSchema: { type: "object", properties: { schema: { type: "object" } }, required: ["schema"] },
                },
            ],
        };
    });

    server.setRequestHandler(CallToolRequestSchema, async (request) => {
        const { name, arguments: args } = request.params;
        try {
            switch (name) {
                case "get_models":
                    return {
                        content: [{
                            type: "text",
                            text: [
                                "Vant Flow frm API",
                                FRM_API_DOCS.trim(),
                                "",
                                "Schema Model",
                                SCHEMA_MODEL_DOCS.trim(),
                                "",
                                "Renderer Contract",
                                RENDERER_CONTRACT_DOCS.trim(),
                                "",
                                "Builder Contract",
                                BUILDER_CONTRACT_DOCS.trim()
                            ].join("\n")
                        }]
                    };
                case "get_field_types":
                    return { content: [{ type: "text", text: FIELD_TYPE_CATALOG.trim() }] };
                case "get_capabilities":
                    return { content: [{ type: "text", text: JSON.stringify(buildCapabilitiesSnapshot(), null, 2) }] };
                case "get_renderer_contract":
                    return { content: [{ type: "text", text: RENDERER_CONTRACT_DOCS.trim() }] };
                case "get_builder_contract":
                    return { content: [{ type: "text", text: BUILDER_CONTRACT_DOCS.trim() }] };
                case "get_example_schemas":
                    return { content: [{ type: "text", text: EXAMPLE_SCHEMAS_DOCS.trim() }] };
                case "create_form_from_prompt": {
                    const schema = builder.buildFromPrompt((args as any).prompt);
                    return { content: [{ type: "text", text: JSON.stringify(schema, null, 2) }] };
                }
                case "analyze_schema": {
                    const schema = (args as any).schema;
                    const issues = verifySchemaShape(schema);
                    const summary = builder.generateSummary(schema);
                    const text = issues.length > 0
                        ? `${summary}\n\nPotential issues:\n- ${issues.join("\n- ")}`
                        : `${summary}\n\nNo obvious structural issues detected.`;
                    return { content: [{ type: "text", text }] };
                }
                case "describe_schema": {
                    const description = builder.generateSummary((args as any).schema);
                    return { content: [{ type: "text", text: description }] };
                }
                case "verify_schema": {
                    const schema = (args as any).schema;
                    const issues = verifySchemaShape(schema);
                    return {
                        content: [{
                            type: "text",
                            text: JSON.stringify({
                                valid: issues.length === 0,
                                issues,
                                summary: builder.generateSummary(schema),
                                issueCount: issues.length
                            }, null, 2)
                        }]
                    };
                }
                case "scaffold_from_blueprint": {
                    const schema = builder.buildFromBlueprint((args as any).blueprint);
                    return { content: [{ type: "text", text: JSON.stringify(schema, null, 2) }] };
                }
                case "add_step": {
                    const { schema, title, description } = args as any;
                    const updated = builder.addStep(schema, title, description);
                    return { content: [{ type: "text", text: JSON.stringify(updated, null, 2) }] };
                }
                case "add_section": {
                    const { schema, label, stepId, props } = args as any;
                    const updated = builder.addSection(schema, label, stepId, props);
                    return { content: [{ type: "text", text: JSON.stringify(updated, null, 2) }] };
                }
                case "add_field": {
                    const { schema, sectionId, label, fieldtype, props } = args as any;
                    const updated = builder.addField(schema, sectionId, label, fieldtype, props);
                    return { content: [{ type: "text", text: JSON.stringify(updated, null, 2) }] };
                }
                case "update_field": {
                    const { schema, fieldname, props } = args as any;
                    const updated = builder.updateField(schema, fieldname, props);
                    return { content: [{ type: "text", text: JSON.stringify(updated, null, 2) }] };
                }
                case "update_client_script": {
                    const { schema, script } = args as any;
                    schema.client_script = script;
                    return { content: [{ type: "text", text: JSON.stringify(schema, null, 2) }] };
                }
                case "configure_actions": {
                    const { schema, actions } = args as any;
                    schema.actions = { ...schema.actions, ...actions };
                    return { content: [{ type: "text", text: JSON.stringify(schema, null, 2) }] };
                }
                case "set_intro": {
                    const { schema, intro_text, intro_color } = args as any;
                    schema.intro_text = intro_text;
                    if (intro_color) {
                        schema.intro_color = intro_color;
                    }
                    return { content: [{ type: "text", text: JSON.stringify(schema, null, 2) }] };
                }
                case "generate_mock_data": {
                    const data = mockGen.generateData((args as any).schema);
                    return { content: [{ type: "text", text: JSON.stringify(data, null, 2) }] };
                }
                default:
                    throw new Error(`Unknown tool: ${name}`);
            }
        } catch (error: any) {
            return { content: [{ type: "text", text: `Error: ${error.message}` }], isError: true };
        }
    });
}

let activeAppServer: any = null;

async function main() {
    const transportMode = (process.env.TRANSPORT || "stdio").trim();
    logToFile(`Starting MCP server with TRANSPORT="${transportMode}"`);

    process.on("uncaughtException", (err) => {
        logToFile(`CRITICAL: Uncaught Exception: ${err.message}`, true);
        if (err.stack) logToFile(err.stack, true);
    });
    process.on("unhandledRejection", (reason, promise) => {
        logToFile(`CRITICAL: Unhandled Rejection at: ${promise} reason: ${reason}`, true);
    });
    process.on("exit", (code) => {
        logToFile(`PROCESS EXITING with code: ${code}`);
    });

    if (transportMode === "stdio") {
        const server = createVantServer();
        const transport = new StdioServerTransport();
        await server.connect(transport);
        console.error("Vant Flow MCP server running on stdio");
    } else if (transportMode === "sse") {
        const app = express();
        app.use(cors());

        const serverTransports = new Map<string, SSEServerTransport>();

        app.get("/sse", async (req, res) => {
            logToFile("New SSE connection established");
            try {
                const server = createVantServer();
                const transport = new SSEServerTransport("/messages", res);
                await server.connect(transport);

                if (transport.sessionId) {
                    logToFile(`Session initialized: ${transport.sessionId}`);
                    serverTransports.set(transport.sessionId, transport);

                    req.on("close", () => {
                        logToFile(`Connection closed for session: ${transport.sessionId}`);
                        serverTransports.delete(transport.sessionId);
                    });
                } else {
                    logToFile("Warning: Transport connected but no sessionId generated", true);
                }
            } catch (err: any) {
                logToFile(`SSE Connection Error: ${err.message}`, true);
                res.status(500).send(`SSE Error: ${err.message}`);
            }
        });

        app.post("/messages", async (req, res) => {
            const sessionId = req.query.sessionId as string;
            const transport = serverTransports.get(sessionId);
            if (transport) {
                await transport.handlePostMessage(req, res);
            } else {
                res.status(400).send("No active SSE transport for session");
            }
        });

        const PORT = process.env.PORT || 3001;
        activeAppServer = app.listen(PORT, () => {
            console.error(`Vant Flow MCP server running on SSE at http://localhost:${PORT}/sse`);
        });

        setInterval(() => {
            const sessions = serverTransports.size;
            if (sessions > 0) {
                logToFile(`MCP Heartbeat: ${sessions} active sessions`);
            }
        }, 30000);

        return new Promise(() => {
            console.error("Server listener thread active. Use Ctrl+C to terminate.");
        });
    }
}

main().catch((err) => {
    logToFile(`Fatal startup error: ${err?.message || err}`, true);
    if (activeAppServer?.close) {
        activeAppServer.close();
    }
    process.exit(1);
});
