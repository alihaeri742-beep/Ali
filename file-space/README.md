# File Space

A Persian RTL, tablet-friendly private file library.

## Live app
After the repository's existing GitHub Pages workflow finishes publishing, open:
https://alihaeri742-beep.github.io/Ali/file-space/

## Backend status
The dedicated Supabase project is already created and connected in the app. Its private storage bucket, database tables, and row-level security policies are installed. The browser app uses only the public publishable key; no service-role or secret key is stored in this repository.

## Features
- Email/password account registration and sign-in
- Conversation-named folders
- Upload multiple files of different types
- Search folders, download files, and delete files
- Private storage with per-user access policies
- Responsive Persian RTL layout for tablets and phones

## First use
1. Open the live app.
2. Create an account using your email and a password.
3. Sign in, then create a folder named after the conversation.
4. Open the folder and upload your files.

## Important limitation
This version is a private storage interface for the signed-in account. ChatGPT does not yet have a direct connector to read or upload files in this storage automatically. To share a file with ChatGPT, download it from File Space and attach it to the conversation. A separate secure transfer integration is needed for direct assistant-to-site uploads.
