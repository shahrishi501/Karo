# Karo Google demo

1. In [Google Cloud](https://console.cloud.google.com/), create or select a project. Enable Google Calendar API, Google Sheets API and Gmail API. Also enable the Calendar, Sheets and Gmail MCP services following [Google’s setup guide](https://developers.google.com/workspace/guides/configure-mcp-servers). Leave billing disabled for the hackathon.
2. Under Google Auth Platform, configure app branding and contact emails. Choose External, stay in Testing and add each demo account as a test user. Use test data.
3. In Data Access add the following scopes with the prefix `https://www.googleapis.com/auth/` to match the panel.
   - calendar.calendarlist.readonly
   - calendar.events
   - spreadsheets
   - gmail.readonly
   - gmail.drafts
4. In Clients create a Web application OAuth client with Use this client for an AI-powered agent selected. Add `http://localhost` and `http://localhost:3000` as authorized JavaScript origins. The popup token flow uses no redirect URI. Add the exact origin for any other port.
5. Set `NEXT_PUBLIC_GOOGLE_MCP_CLIENT_ID=your-id.apps.googleusercontent.com` in .env.local. Never put a secret in a public variable. Restart npm run dev and open http://localhost:3000.
6. Sign in to Karo, open a saved Space and expand Google Calendar, Sheets & Gmail. Select one service and allow its popup. Load calendars, show events and create a future event, edit the first tab of a test spreadsheet or create and update a Gmail draft. Verify in the Google app.

Access lives in the open panel only. End session drops local access. Revoke consent separately in Google Account settings. Karo requests draft access and does not expose a send tool. Switching services clears unsaved form data. No background sync or saved links. For remote judging use a recording or have judges run locally with their own client configuration.

## MCP quotas

Select the project that owns the agent OAuth client. Under APIs & Services, open each MCP service and choose Quotas & System Limits. Filter by daily requests and open the usage chart. Standard Tier includes 5,000 daily requests per project per product. A tool call can consume multiple requests.

- [Calendar](https://console.cloud.google.com/apis/api/calendarmcp.googleapis.com/quotas)
- [Sheets](https://console.cloud.google.com/apis/api/sheetsmcp.googleapis.com/quotas)
- [Gmail](https://console.cloud.google.com/apis/api/gmailmcp.googleapis.com/quotas)

This panel uses MCP tools/call only. It does not create spreadsheet files or complete server-driven approval prompts. Verify any uncertain write in Google before retrying.
