# AI design runs in the user's own agent, through our MCP server

The app makes no AI calls of its own and asks for no API key. Instead, the user works in their own Claude or ChatGPT app (paid for by their own subscription), which connects to our MCP server and edits the **Design** through the same commands the UI uses; the open browser tab updates live. Consumer AI subscriptions cannot be used by third-party apps directly, and this route lets users use what they already pay for while we run no model costs. Agents running in the cloud cannot reach a local server, so the prototype needs a tunnel for Claude.ai and ChatGPT web.

## Considered Options

- **User pastes an API key into the app**: dropped for now; most target users have a subscription, not an API key.
- **Prompt with a URL the agent fetches, then POSTs the result back**: rejected; chat apps' web fetch tools can only read (GET) user-supplied URLs.
