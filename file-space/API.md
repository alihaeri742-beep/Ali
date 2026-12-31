# FILE SPACE API bridge

## Endpoint

`https://hcnfuegwixkidqeoeegs.supabase.co/functions/v1/chatgpt-file-bridge`

Protocol: MCP over JSON-RPC 2.0, Streamable HTTP-compatible request handling.

Authentication: send the integration key in the `x-file-space-key` HTTP header. Never put this key in frontend source code, a public repository, or a shared URL.

## Connect

1. Open FILE SPACE and sign in.
2. Open Settings → ChatGPT Connection → Create connection key.
3. Copy the key immediately. It is shown only once; store it in the secret/header field of the MCP connector.
4. In a ChatGPT client/account that supports custom remote MCP connectors, add the endpoint above and set the HTTP header:
   - Name: `x-file-space-key`
   - Value: your generated FILE SPACE integration key
5. Keep the key private. If it is exposed, use “Revoke previous keys” in FILE SPACE and create a new one.

## Available tools

- `list_folders`: list the current key owner's folders.
- `create_folder`: create a folder.
- `list_files`: list files, optionally by folder ID.
- `upload_file`: upload base64 file content (maximum 10 MB).
- `download_file`: retrieve base64 file content (maximum 10 MB).
- `delete_file`: delete a file owned by the key owner.

All folder and file operations are restricted to the account that owns the integration key. The bridge uses server-side credentials; no Supabase service-role key is sent to ChatGPT or stored in the website.

## Notes

- A deployed endpoint does not automatically connect itself to ChatGPT. The user must add it through a supported custom-connector interface.
- For large files, use the FILE SPACE website rather than the MCP bridge.
- Treat downloaded file contents as untrusted input and inspect them before opening or executing.
