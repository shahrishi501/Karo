export const client = process.env.NEXT_PUBLIC_GOOGLE_MCP_CLIENT_ID;
export type Grant = {
  access_token: string;
  expires_in: number;
  error?: string;
};
type Identity = {
  accounts: {
    oauth2: {
      initTokenClient: (options: {
        client_id: string;
        scope: string;
        include_granted_scopes: boolean;
        callback: (g: Grant) => void;
        error_callback: () => void;
      }) => { requestAccessToken: () => void };
    };
  };
};
export async function callGoogle<T>(
  grant: Grant | undefined,
  expire: () => void,
  name: string,
  args: Record<string, unknown>,
): Promise<T> {
  const response = await fetch("/api/google-mcp", {
    method: "POST",
    headers: {
      Authorization: "Bearer " + grant?.access_token,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ name, arguments: args }),
  });
  if (response.status === 401) expire();
  if (!response.ok)
    throw Error(
      (
        {
          401: "Reconnect to Google.",
          403: "Check MCP service enablement, agent client and permissions.",
          429: "Google MCP quota reached. Try later.",
          428: "Google requires a separate approval this panel cannot complete.",
          502: "Could not confirm the result. Check Google before retrying.",
        } as Record<number, string>
      )[response.status] ||
        "Google MCP could not complete this action. Check access and inputs.",
    );
  return response.json();
}

export function requestGoogle(
  scopes: string[],
  success: (grant: Grant) => void,
  error: () => void,
) {
  try {
    const google = (window as Window & { google?: Identity }).google;
    if (!google || !client) return error();
    google.accounts.oauth2
      .initTokenClient({
        client_id: client,
        scope: scopes
          .map((s) => "https://www.googleapis.com/auth/" + s)
          .join(" "),
        include_granted_scopes: false,
        error_callback: error,
        callback: (g) => (g.access_token ? success(g) : error()),
      })
      .requestAccessToken();
  } catch {
    error();
  }
}
