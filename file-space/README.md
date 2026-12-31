# File Space

A Persian RTL, tablet-friendly private file exchange frontend.

## Current status
The frontend is implemented as a static app. It supports Supabase email/password sign-in, conversation folders, multi-file uploads, signed downloads, search, and deletion. The backend is not configured until a Supabase project is connected and the SQL setup is run.

## Setup
1. Create or choose a dedicated Supabase project.
2. In the Supabase SQL Editor, run all of supabase-setup.sql.
3. In Project Settings / Connect, copy the Project URL and the publishable key (or legacy anon key).
4. Open the app, press the gear icon, and paste those two values.
5. Create an account and sign in.

Never use a service_role key or any secret key in this browser app or public repository. The publishable key is intended for browser use because all data and Storage operations are protected by RLS policies.

## GitHub Pages
The app lives in the file-space/ subdirectory of the existing repository. To publish it, configure Pages to deploy from the repository root and use the path:
https://OWNER.github.io/REPOSITORY/file-space/
If the repository uses a custom domain or a different Pages source, adjust accordingly.

## Important limitation
This website is a private storage interface for the signed-in account. It does not automatically give ChatGPT direct access to the stored files. To share a file with ChatGPT, download it from this site and attach it in the conversation unless a separately authorized connector/transfer service is built later.
